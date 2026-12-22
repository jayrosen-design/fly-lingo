// The forward and backward pass of body/cord.js for train-cord.py: B walks at once, T steps long. The script compiles it.
#include <math.h>
#include <string.h>
#define B 16
typedef struct { int n, edges, senses, motors, channels, outs; const int *from, *pre; const float *w; const int *to, *of; const int *mto, *mof; } Net; // edges grouped by the receiving neuron

static inline void fire(int n, const float *x, float *r) { for (int i = 0; i < n * B; i++) { float v = x[i] > 0 ? x[i] : 0; r[i] = tanhf(v); } }

// X: [T+1][n][B] states, X[0] given. R: rates. S: summed synaptic input before the gain. U: [T][channels][B]. Y: [T][outs][B].
void forward(const Net *g, int T, const float *excite, const float *gain, const float *leak, const float *by, const float *mby, const float *rest, const float *U, float *X, float *R, float *S, float *Y) {
  int n = g->n; long L = (long)n * B; fire(n, X, R);
  for (int t = 0; t < T; t++) {
    const float *x = X + t * L, *r = R + t * L, *u = U + (long)t * g->channels * B; float *s = S + t * L, *z = X + (t + 1) * L, *y = Y + (long)t * g->outs * B;
    for (int i = 0; i < n; i++) { float a[B] = {0}; for (int e = g->from[i]; e < g->from[i + 1]; e++) { const float w = g->w[e], *p = r + (long)g->pre[e] * B; for (int b = 0; b < B; b++) a[b] += w * p[b]; } memcpy(s + (long)i * B, a, sizeof a); }
    for (int i = 0; i < n; i++) for (int b = 0; b < B; b++) z[i * B + b] = excite[i] + gain[i] * s[i * B + b] - x[i * B + b];
    for (int e = 0; e < g->senses; e++) { float *p = z + (long)g->to[e] * B; const float *q = u + g->of[e] * B, w = by[e]; for (int b = 0; b < B; b++) p[b] += w * q[b]; }
    for (int i = 0; i < n; i++) for (int b = 0; b < B; b++) z[i * B + b] = x[i * B + b] + leak[i] * z[i * B + b];
    fire(n, z, R + (t + 1) * L);
    for (int o = 0; o < g->outs; o++) for (int b = 0; b < B; b++) y[o * B + b] = rest[o];
    for (int e = 0; e < g->motors; e++) { const float *q = R + (t + 1) * L + (long)g->mof[e] * B, w = mby[e]; float *p = y + g->mto[e] * B; for (int b = 0; b < B; b++) p[b] += w * q[b]; }
  }
}
// D: [T][outs][B] slope of the loss with respect to Y. Adds the slopes of the parameters to the g... arrays. A, C: [n][B] scratch.
void backward(const Net *g, int T, const float *excite, const float *gain, const float *leak, const float *by, const float *mby, const float *U, const float *X, const float *R, const float *S, const float *D, float *A, float *C, float *gexcite, float *ggain, float *gleak, float *gby, float *gmby, float *grest) {
  int n = g->n; long L = (long)n * B; memset(A, 0, L * sizeof(float)); // A: slope with respect to X[t + 1]
  for (int t = T - 1; t >= 0; t--) {
    const float *x = X + t * L, *z = X + (t + 1) * L, *r = R + t * L, *rz = R + (t + 1) * L, *s = S + t * L, *u = U + (long)t * g->channels * B, *d = D + (long)t * g->outs * B;
    for (int o = 0; o < g->outs; o++) for (int b = 0; b < B; b++) grest[o] += d[o * B + b];
    for (int e = 0; e < g->motors; e++) { long m = (long)g->mof[e] * B; const float *q = d + g->mto[e] * B, w = mby[e]; float a = 0; for (int b = 0; b < B; b++) { a += q[b] * rz[m + b]; A[m + b] += z[m + b] > 0 ? w * q[b] * (1 - rz[m + b] * rz[m + b]) : 0; } gmby[e] += a; }
    memset(C, 0, L * sizeof(float)); // C: slope with respect to R[t]
    for (int i = 0; i < n; i++) { float ge = 0, gg = 0, gl = 0, q[B]; const float *a = A + (long)i * B;
      for (int b = 0; b < B; b++) { q[b] = leak[i] * a[b]; ge += q[b]; gg += q[b] * s[i * B + b]; gl += a[b] * (z[i * B + b] - x[i * B + b]); q[b] *= gain[i]; }
      gexcite[i] += ge; ggain[i] += gg; gleak[i] += gl / leak[i];
      for (int e = g->from[i]; e < g->from[i + 1]; e++) { const float w = g->w[e]; float *p = C + (long)g->pre[e] * B; for (int b = 0; b < B; b++) p[b] += w * q[b]; } }
    for (int e = 0; e < g->senses; e++) { const float *a = A + (long)g->to[e] * B, *q = u + g->of[e] * B; float k = 0; for (int b = 0; b < B; b++) k += a[b] * q[b]; gby[e] += k * leak[g->to[e]]; }
    for (int i = 0; i < n; i++) for (int b = 0; b < B; b++) { long k = (long)i * B + b; A[k] = (1 - leak[i]) * A[k] + (x[k] > 0 ? C[k] * (1 - r[k] * r[k]) : 0); }
  }
}
