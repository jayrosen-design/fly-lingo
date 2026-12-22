// Chromium for the checks. Uses the installed Playwright, or a global one when tools/node_modules is absent.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import path from 'node:path';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire(import.meta.url)(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
export const launch = () => (pw.chromium || pw.default.chromium).launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
