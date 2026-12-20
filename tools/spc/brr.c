/* BRR encoder for the 16-bit sound bank (the SNES sample format: 16 samples to 9 bytes).
   usage: brr <in.s16> <out.brr> <loop block, or -1>
   in.s16: mono signed 16-bit little-endian, length a multiple of 16. The first block and the loop-start block are
   forced to filter 0, so a sample decodes the same on every pass of its loop.
   Decoding is as in the S-DSP (see instruments/spc.js, which holds the matching decoder).
   Build: gcc -O2 -o /tmp/spc/brr tools/spc/brr.c */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>

static int clamp16(int s) { return s > 32767 ? 32767 : s < -32768 ? -32768 : s; }
/* one decoded sample from a nibble, given the two outputs before it */
static int dec(int nib, int shift, int filter, int p1, int p2h) {
  int s = (nib << shift) >> 1;
  if (filter == 1) { s += p1 >> 1; s += (-p1) >> 5; }
  else if (filter == 2) { s += p1; s -= p2h; s += p2h >> 4; s += (p1 * -3) >> 6; }
  else if (filter == 3) { s += p1; s -= p2h; s += (p1 * -13) >> 7; s += (p2h * 3) >> 4; }
  s = clamp16(s);
  return (int16_t)(s * 2);
}

int main(int argc, char **argv) {
  if (argc < 4) { fprintf(stderr, "usage: brr in.s16 out.brr loopblock\n"); return 2; }
  FILE *f = fopen(argv[1], "rb"); if (!f) return 1;
  fseek(f, 0, SEEK_END); long bytes = ftell(f); fseek(f, 0, SEEK_SET);
  long n = bytes / 2, blocks = n / 16; int loop = atoi(argv[3]);
  int16_t *x = malloc(bytes); if (fread(x, 2, n, f) != (size_t)n) return 1; fclose(f);
  uint8_t *out = malloc(blocks * 9);
  int p1 = 0, p2 = 0;                       /* decoder state: previous outputs (as stored, doubled) */
  for (long b = 0; b < blocks; b++) {
    double best = 1e300; int bf = 0, bs = 0, bn[16], bp1 = 0, bp2 = 0;
    int fmax = (b == 0 || b == loop) ? 0 : 3;
    for (int fl = 0; fl <= fmax; fl++) for (int sh = 0; sh <= 12; sh++) {
      int q1 = p1, q2 = p2, nb[16]; double err = 0;
      for (int i = 0; i < 16; i++) {
        int target = x[b * 16 + i];
        /* try the nibble nearest the target and its neighbours */
        int pred = dec(0, sh, fl, q1, q2 >> 1);
        int guess = (int)(((double)(target - pred)) / (double)(1 << sh)); 
        int bestn = 0; double be = 1e300; int bo = 0;
        for (int c = guess - 2; c <= guess + 2; c++) {
          int nn = c < -8 ? -8 : c > 7 ? 7 : c;
          int o = dec(nn, sh, fl, q1, q2 >> 1); double e = (double)(o - target) * (o - target);
          if (e < be) { be = e; bestn = nn; bo = o; }
        }
        nb[i] = bestn; err += be; q2 = q1; q1 = bo;
        if (err >= best) break;
      }
      if (err < best) { best = err; bf = fl; bs = sh; memcpy(bn, nb, sizeof nb); bp1 = q1; bp2 = q2; }
    }
    p1 = bp1; p2 = bp2;
    uint8_t *o = out + b * 9;
    o[0] = (uint8_t)((bs << 4) | (bf << 2) | ((loop >= 0) ? 2 : 0) | (b == blocks - 1 ? 1 : 0));
    for (int i = 0; i < 8; i++) o[1 + i] = (uint8_t)(((bn[2 * i] & 15) << 4) | (bn[2 * i + 1] & 15));
  }
  f = fopen(argv[2], "wb"); fwrite(out, 9, blocks, f); fclose(f);
  return 0;
}
