// A fly that walks under real physics. MuJoCo steps the published flybody model
// (67 bodies, 108 degrees of freedom, 78 motors); this file only says where each
// foot should go, or hands that over to a controller (cord.js). Works in Node and
// in a browser worker. Units are the model's own, cm, g and s, until read()
// turns them into µN and nN·m.

export const LEGS = ['T1_left', 'T1_right', 'T2_left', 'T2_right', 'T3_left', 'T3_right'];
const TRIPOD = [0, 0.5, 0.5, 0, 0, 0.5]; // front and hind of one side step with the middle of the other
const JOINTS = ['coxa_abduct', 'coxa_twist', 'coxa', 'femur_twist', 'femur', 'tibia', 'tarsus'];
const PHASES = 40;
const OBJ = { body: 1, joint: 3, site: 6, actuator: 19, sensor: 20 }; // mjtObj

export const DEFAULTS = {
  dt: 0.0004, // s; walks the same as 0.1 ms (see README), at a quarter of the cost
  control: 0.002, // s between new motor targets, flybody's own rate
  duty: 0.6, // share of a step cycle a foot is on the ground
  lift: 0.025, // cm a foot rises in swing
  press: 0.004, // cm a standing foot aims below the floor
  ease: 0.4, // cm a second the stride may change
  grip: true, // adhesion on in stance
  slope: 0, // degrees: 0 a table, 90 straight up a wall, 180 a ceiling
  ahead: 0.08, // cm forward that a press reaches
  push: 0.02, // cm below the floor that it aims for
  reach: 0.25, // s it takes to get there
  cord: null, // a controller that sets the motors in place of the gait below
};

export function createWalker(mj, xml, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const source = xml
    .replace(/timestep="[^"]*"/, `timestep="${o.dt}"`)
    .replace('<worldbody>', `<worldbody><geom name="floor" type="plane" size="50 50 .1" pos="0 0 -0.132"/>`);
  const m = mj.MjModel.from_xml_string(source);
  const d = new mj.MjData(m);
  const id = (kind, name) => {
    const i = mj.mj_name2id(m, OBJ[kind], name);
    if (i < 0) throw new Error(`no ${kind} called ${name}`);
    return i;
  };
  const legs = LEGS.map((leg, k) => ({
    name: leg,
    offset: TRIPOD[k],
    side: leg.endsWith('left') ? 1 : -1,
    site: id('site', `claw_${leg}`),
    grip: id('actuator', `adhere_claw_${leg}`),
    touch: m.sensor_adr[id('sensor', `touch_claw_${leg}`)],
    motors: JOINTS.map(j => id('actuator', `${j}_${leg}`)),
    dofs: JOINTS.map(j => id('joint', `${j}_${leg}`)).map(j => ({ q: m.jnt_qposadr[j], v: m.jnt_dofadr[j], lo: m.jnt_range[2 * j], hi: m.jnt_range[2 * j + 1] })),
  }));
  const thorax = id('body', 'thorax');
  const foot = leg => Array.from(d.site_xpos.subarray(3 * leg.site, 3 * leg.site + 3));
  const step = n => { for (let i = 0; i < n; i += 1) mj.mj_step(m, d); };

  // stand still first, then take the feet where they came to rest as the middle of each step
  step(Math.round(0.15 / o.dt));
  const settled = Array.from(d.qpos);
  for (let i = 0; i < 7; i += 1) d.qpos[i] = i === 3 ? 1 : 0;
  mj.mj_kinematics(m, d);
  legs.forEach(leg => { leg.home = foot(leg); });
  const rest = Array.from(d.qpos);

  // joint angles that put a foot at a point, body held still: damped least squares
  function reach(targets, tries) {
    for (let it = 0; it < tries; it += 1) {
      const now = legs.map(foot);
      const J = legs.map(() => []);
      for (let j = 0; j < JOINTS.length; j += 1) {
        legs.forEach(leg => { d.qpos[leg.dofs[j].q] += 1e-4; });
        mj.mj_kinematics(m, d);
        legs.forEach((leg, k) => { J[k].push(foot(leg).map((x, a) => (x - now[k][a]) / 1e-4)); d.qpos[leg.dofs[j].q] -= 1e-4; });
      }
      legs.forEach((leg, k) => {
        const e = targets[k].map((x, a) => x - now[k][a]);
        const A = [0, 1, 2].map(r => [0, 1, 2].map(c => J[k].reduce((s, col) => s + col[r] * col[c], r === c ? 1e-6 : 0)));
        const y = solve3(A, e);
        leg.dofs.forEach((dof, j) => {
          const q = d.qpos[dof.q] + J[k][j].reduce((s, g, a) => s + g * y[a], 0);
          d.qpos[dof.q] = Math.min(dof.hi, Math.max(dof.lo, q));
        });
      });
      mj.mj_kinematics(m, d);
    }
    return legs.map((leg, k) => ({ q: leg.dofs.map(dof => d.qpos[dof.q]), miss: Math.hypot(...foot(leg).map((x, a) => x - targets[k][a])) }));
  }

  // foot path for one stride length: back along the floor, then up and forward
  function path(stride) {
    const table = legs.map(() => []);
    let miss = 0;
    rest.forEach((q, i) => { d.qpos[i] = q; });
    for (let p = 0; p < PHASES; p += 1) {
      const f = p / PHASES;
      const stance = f < o.duty;
      const s = stance ? f / o.duty : (f - o.duty) / (1 - o.duty);
      const x = stride * (stance ? 0.5 - s : s * s * (3 - 2 * s) - 0.5);
      const z = stance ? -o.press : o.lift * Math.sin(Math.PI * s);
      const got = reach(legs.map(leg => [leg.home[0] + x, leg.home[1], leg.home[2] + z]), p ? 6 : 30);
      got.forEach((g, k) => { table[k].push(g.q); miss = Math.max(miss, g.miss); });
    }
    return { table, miss };
  }

  const strides = [-0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2]; // cm; joint angles between them are interpolated
  const paths = strides.map(path);

  // foot path of a press: a front foot lifts, reaches ahead, comes down and pushes; the way back is the same path in reverse
  const press = legs.map(() => []);
  rest.forEach((q, i) => { d.qpos[i] = q; });
  for (let p = 0; p <= PHASES; p += 1) {
    const s = p / PHASES;
    const e = s * s * (3 - 2 * s);
    const z = (o.lift + 0.01) * Math.sin(Math.PI * Math.min(1, s / 0.9)) - o.push * Math.max(0, (s - 0.9) / 0.1);
    const got = reach(legs.map((leg, k) => (k < 2 ? [leg.home[0] + o.ahead * Math.min(1, e / 0.93), leg.home[1], leg.home[2] + z] : leg.home)), p ? 8 : 30);
    got.forEach((g, k) => { if (k < 2) press[k].push(g.q); });
  }
  mj.mj_resetData(m, d);
  settled.forEach((q, i) => { d.qpos[i] = q; });
  const g = o.slope * Math.PI / 180;
  m.opt.gravity[0] = -981 * Math.sin(g);
  m.opt.gravity[2] = -981 * Math.cos(g);
  mj.mj_forward(m, d);

  // cm forward each step; cm more on the right and less on the left, to turn left; steps a second; and 1 to press with the left or right front foot
  const drive = { stride: 0, turn: 0, hz: 8, press: [0, 0] };
  let phase = 0;
  let owed = 0; // s asked for and not yet simulated
  let since = o.control; // s since the motors last got a target
  let stride = 0; // these two ease towards the drive, so a start does not tear the feet loose
  let turn = 0;
  const pressed = [0, 0]; // how far each front foot is on its way to a press, 0 to 1
  const start = d.time;

  // what the motors should do at a point of the step cycle: seven joint angles and the grip, leg after leg
  function gait(at, walking, forward, sideways, pressing = [0, 0]) {
    const goal = [];
    legs.forEach((leg, k) => {
      if (pressing[k] > 0) {
        const q = pressing[k] * PHASES;
        const n = Math.min(PHASES - 1, Math.floor(q));
        for (let j = 0; j < JOINTS.length; j += 1) goal.push(press[k][n][j] * (1 - q + n) + press[k][n + 1][j] * (q - n));
        goal.push(0);
        return;
      }
      const f = walking ? (at + leg.offset) % 1 : 0; // standing: every foot down
      const stance = f < o.duty;
      const at05 = (Math.min(0.2, Math.max(-0.1, forward - leg.side * sideways)) + 0.1) / 0.05;
      const a = Math.min(strides.length - 2, Math.floor(at05));
      const b = at05 - a;
      const p = f * PHASES;
      const i = Math.floor(p) % PHASES;
      const u = p - Math.floor(p);
      const angle = (n, j) => paths[n].table[k][i][j] * (1 - u) + paths[n].table[k][(i + 1) % PHASES][j] * u;
      for (let j = 0; j < JOINTS.length; j += 1) goal.push(angle(a, j) * (1 - b) + angle(a + 1, j) * b);
      goal.push(o.grip && (stance || !walking) ? 1 : 0);
    });
    return goal;
  }

  // what the legs feel: seven joint angles, seven joint speeds and the load on the foot, leg after leg
  const feel = () => legs.flatMap(leg => [...leg.dofs.map(dof => d.qpos[dof.q]), ...leg.dofs.map(dof => d.qvel[dof.v]), d.sensordata[leg.touch]]);

  function command(seconds) {
    const ease = (from, to) => from + Math.min(o.ease * seconds, Math.max(-o.ease * seconds, to - from));
    stride = ease(stride, drive.stride);
    turn = ease(turn, drive.turn);
    const walking = Math.abs(stride) + Math.abs(turn) > 0.001;
    if (walking) phase = (phase + drive.hz * seconds) % 1;
    pressed.forEach((p, k) => { pressed[k] = Math.min(1, Math.max(0, p + (drive.press[k] ? 1 : -1) * seconds / o.reach)); });
    const goal = o.cord ? o.cord.step(feel(), stride, turn, walking, drive.press) : gait(phase, walking, stride, turn, pressed);
    legs.forEach((leg, k) => {
      leg.motors.forEach((motor, j) => { d.ctrl[motor] = goal[8 * k + j]; });
      d.ctrl[leg.grip] = goal[8 * k + 7] > 0.5 ? 1 : 0;
    });
  }

  return {
    drive, gait, feel,
    miss: Math.max(...paths.map(p => p.miss)) * 10, // mm the worst foot falls short of its path
    get time() { return d.time - start; },
    advance(seconds) {
      for (owed += seconds; owed > o.dt - 1e-9; owed -= o.dt) {
        if (since > o.control - 1e-9) { command(o.control); since -= o.control; }
        mj.mj_step(m, d);
        since += o.dt;
      }
    },
    read() {
      const q = d.qpos.subarray(3, 7);
      const R = d.xmat.subarray(9 * thorax, 9 * thorax + 9);
      return {
        x: d.qpos[0] * 10, y: d.qpos[1] * 10, z: d.qpos[2] * 10, // mm
        yaw: Math.atan2(2 * (q[0] * q[3] + q[1] * q[2]), 1 - 2 * (q[2] * q[2] + q[3] * q[3])),
        up: 1 - 2 * (q[1] * q[1] + q[2] * q[2]),
        feet: legs.map(leg => {
          const load = d.sensordata[leg.touch] * 10; // dyn to µN
          const from = foot(leg).map((x, a) => x - d.qpos[a]);
          const move = leg.home.map((h, a) => (R[a] * from[0] + R[3 + a] * from[1] + R[6 + a] * from[2] - h) * 10); // mm forward, left and up from its resting place
          return { move, load, adhesion: load > 0 ? d.actuator_force[leg.grip] * 10 : 0, torque: leg.dofs.map(dof => d.qfrc_actuator[dof.v] * 100) }; // dyn·cm to nN·m
        }),
      };
    },
    free() { d.delete(); m.delete(); },
  };
}

function solve3(A, b) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i += 1) {
    for (let r = i + 1; r < 3; r += 1) { const f = M[r][i] / M[i][i]; for (let c = i; c < 4; c += 1) M[r][c] -= f * M[i][c]; }
  }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i -= 1) x[i] = (M[i][3] - M[i].slice(i + 1, 3).reduce((s, v, k) => s + v * x[i + 1 + k], 0)) / M[i][i];
  return x;
}
