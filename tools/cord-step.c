// The loops over neurons and connections in Cord.step (body/cord.js), compiled for speed. The numbers are the same to the last bit:
// sums are made in double and stored in float, as JavaScript does. body/cord.wasm is this file:
//   clang --target=wasm32 -O3 -ffp-contract=off -fno-builtin -nostdlib -Wl,--no-entry -Wl,--strip-all -o ../body/cord.wasm cord-step.c
typedef unsigned short u16;

// tanh of v > 0, from exp(2v) - 1 = 2^k (exp(r) - 1) + 2^k - 1, where r is at most ln(2) / 2 in size
static double tanhPositive(double v) {
  if (v > 20) return 1;
  const double y = 2 * v, k = __builtin_floor(y * 1.4426950408889634 + 0.5), r = (y - k * 6.93147180369123816490e-01) - k * 1.90821492927058770002e-10;
  double p = 1. / 6227020800;
  p = p * r + 1. / 479001600; p = p * r + 1. / 39916800; p = p * r + 1. / 3628800; p = p * r + 1. / 362880; p = p * r + 1. / 40320; p = p * r + 1. / 5040;
  p = p * r + 1. / 720; p = p * r + 1. / 120; p = p * r + 1. / 24; p = p * r + 1. / 6; p = p * r + 0.5; p = p * r + 1; p *= r;
  union { long long i; double d; } two = { ((long long)k + 1023) << 52 };
  const double t = two.d * p + (two.d - 1);
  return t / (t + 2);
}

__attribute__((export_name("step"))) void step(int neurons, int attached, const unsigned *from, const u16 *to, const u16 *synapses, const signed char *sign, const float *gain, const float *leak, const float *excite, const u16 *senseTo, const float *senseBy, const unsigned char *senseOf, const float *senses, float *input, float *x, float *rate) {
  for (int i = 0; i < neurons; i++) input[i] = 0;
  for (int j = 0; j < neurons; j++) { // each firing neuron reaches every neuron it synapses on
    const double r = (double)rate[j] * sign[j];
    if (r != 0) for (unsigned e = from[j]; e < from[j + 1]; e++) input[to[e]] = (float)(input[to[e]] + r * synapses[e]);
  }
  for (int i = 0; i < neurons; i++) input[i] *= gain[i];
  for (int e = 0; e < attached; e++) input[senseTo[e]] = (float)(input[senseTo[e]] + (double)senseBy[e] * senses[senseOf[e]]);
  for (int i = 0; i < neurons; i++) {
    x[i] = (float)(x[i] + (double)leak[i] * ((double)excite[i] + input[i] - x[i]));
    rate[i] = x[i] > 0 ? (float)tanhPositive(x[i]) : 0;
  }
}
