// The exhaust jet drawing for portal.starflight, in the material role order of its 3D fire volume
// (core highlight first), so the volume and its 2D fallback share one colour law.
import { defineShape } from '../core/define.ts';

/** Half-width of the jet at `yb` units below the nozzle: it widens by `flare`, ripples, and closes round at its end. */
const JET = `float plHalf(float yb, float len, float w0, float flare, float flick) {
  float tl = clamp(yb / max(len, 1e-3), 0.0, 1.0);
  float w = w0 * (1.0 + flare * 1.6 * pow(tl, 0.8));
  w *= 1.0 + 0.07 * flick * sin(6.2831853 * (yb * 0.8 - U * 3.0) + PLAY * 6.0);
  return w * sqrt(max(1.0 - tl * tl * tl, 0.0));
}
// The pour: 0 as the play begins, 1 for good after 0.6 s, fast out and slow in.
float plPour() {
  float k = clamp(T / 0.6, 0.0, 1.0);
  return 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
}`;

/** The exhaust jet: a white-hot axis in the main colour, shading to the deeper colour at its rim and tail. */
export const plumeJetDepth = defineShape({
  name: 'plume-jet',
  about: 'A rocket exhaust jet hanging down from the top of its quad: it pours out, widens, ripples and closes round.',
  params: { len: 5, w0: 0.55, flare: 0.6, flick: 1, hot: 1, top: 0.6 },
  thin: 'w0',
  glsl: `${JET}
vec4 shape(vec2 uv) {
  float D = max(SIZE.x, SIZE.y);
  float yb = (1.0 - uv.y) * SIZE.y - p_top;
  float x = uv.x * SIZE.x;
  float reach = p_len * plPour();
  float tl = clamp(yb / max(reach, 1e-3), 0.0, 1.0);
  float cx = 0.05 * p_flick * tl * sin(6.2831853 * (yb * 0.5 - U) + PLAY * 6.0);
  float hw = plHalf(yb, reach, p_w0, p_flare, p_flick);
  float d = max(abs(x - cx) - hw, max(yb - reach, -yb));
  float s = clamp(p_w0 * 1.4 / D, 0.05, 1.0);
  float duv = d / D;
  float r = clamp(abs(x - cx) / max(hw, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, 0.45 * p_hot * (1.0 - smoothstep(0.0, 0.7, r)));
  col = mix(col, c2, 0.6 * smoothstep(0.55, 1.0, r) + 0.7 * smoothstep(0.35, 1.0, tl));
  float a = max(fillw(duv, s), EDGE * 0.5 * halo(max(duv, 0.0), 0.5 * s + 0.02));
  a *= (1.0 - EDGE * 0.6 * smoothstep(0.5, 1.0, tl)) * step(0.08, reach);
  return vec4(inked(col, duv), a);
}`,
});

