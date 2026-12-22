// The measuring takes a second or so, so it runs off the main thread and the fly keeps moving.
import { measure } from './calibration.js';

onmessage = e => postMessage(measure(e.data));
