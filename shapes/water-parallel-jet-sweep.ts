// Shapes for water.parallel-jet-sweep: the row of expanding floor ripples and foam caps under parallel sweeping jets.
import { defineShape } from '../core/define.ts';

/**
 * A row of matching floor ripples and foam caps that travel with the landing points of a parallel jet bank.
 * `step` is the jet spacing and `sweep` the shared landing offset along the row (both in local floor units);
 * `aspect` is the quad's width over height so rings stay round in the world; `size` is the ripple reach in units.
 */
export const jetSweepRipples = defineShape({
  name: 'jet-sweep-ripples',
  about: 'A row of landing ripple rings and foam caps beneath parallel jets sweeping sideways: c0 outer ring, c1 inner crest, c2 foam.',
  params: { jets: 5, step: 0.675, sweep: 0, aspect: 3.1, size: 0.62, active: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float act = clamp(p_active, 0.0, 1.0);
  if (act <= 0.002 || p_jets < 0.5) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float R = max(p_size, 0.02);
  float aRing = 0.0;
  float aCrest = 0.0;
  float aFoam = 0.0;
  float wEdge = 0.0;
  float dEdge = 1.0;
  vec3 colRing = c1;
  vec3 colCrest = c0;
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_jets - 0.5) {
      float cx = (float(i) - 0.5 * (p_jets - 1.0)) * p_step + p_sweep;
      float r = length(q - vec2(cx, 0.0));
      float base = T * 1.75 + float(i) * 0.193 + SEED * 0.41 + 0.18;
      float ph0 = fract(base);
      float ph1 = fract(base + 0.5);
      float e0 = smoothstep(0.0, 0.10, ph0) * (1.0 - smoothstep(0.58, 0.96, ph0));
      float e1 = smoothstep(0.0, 0.10, ph1) * (1.0 - smoothstep(0.58, 0.96, ph1));
      float r0 = R * (0.16 + 0.84 * ph0);
      float r1 = R * (0.16 + 0.84 * ph1);
      float w0 = 0.052 * e0 * act * (0.6 + 0.4 * R);
      float w1 = 0.036 * e1 * act * (0.6 + 0.4 * R);
      float d0 = r - r0;
      float d1 = r - r1;
      float s0 = 0.0;
      float s1 = 0.0;
      float b0 = abs(d0) - w0;
      float b1 = abs(d1) - w1;
      if (EDGE < 0.2) {
        float minW = max(PIXEL * 0.75, px * 0.7);
        s0 = stroke(d0, max(w0, minW)) * step(minW * 0.85, w0);
        s1 = stroke(d1, max(w1, minW)) * step(minW * 0.85, w1);
      } else {
        s0 = max(fillw(b0, 0.12), EDGE * 0.32 * halo(max(b0, 0.0), w0 * 1.7 + 0.015)) * e0 * act;
        s1 = max(fillw(b1, 0.12), EDGE * 0.3 * halo(max(b1, 0.0), w1 * 1.7 + 0.015)) * e1 * act;
      }
      if (s0 > aRing) {
        aRing = s0;
        dEdge = b0;
        wEdge = max(wEdge, w0);
        colRing = mix(c1, c0, smoothstep(0.2, 0.75, ph0));
      }
      if (s1 > aCrest) {
        aCrest = s1;
        dEdge = b1;
        wEdge = max(wEdge, w1);
        colCrest = mix(c2, c1, smoothstep(0.2, 0.75, ph1));
      }
      float foamR = R * (0.15 + 0.045 * sin(T * 7.0 + float(i) * 1.7)) * act;
      float df = r - foamR;
      float ff = 0.0;
      if (EDGE < 0.2) {
        ff = fill(df) * step(px * 0.6, foamR);
      } else {
        ff = max(fillw(df, 0.2), EDGE * 0.3 * halo(max(df, 0.0), foamR * 0.8 + 0.015)) * act;
      }
      aFoam = max(aFoam, ff);
    }
  }
  float aOut = max(max(aRing, aCrest), aFoam);
  if (aOut <= 0.002) return vec4(0.0);
  vec3 col = colRing;
  if (aCrest > aRing) col = colCrest;
  col = mix(col, c2, clamp(aFoam, 0.0, 1.0));
  if (EDGE < 0.2) {
    float inkScale = max(1.8, 0.15 / max(wEdge, 0.03));
    return vec4(inked(col, dEdge * inkScale), aOut);
  }
  return vec4(col, clamp(aOut, 0.0, 1.0));
}`,
});
