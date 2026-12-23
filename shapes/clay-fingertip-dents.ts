// Shapes for separate fingertip dents in soft clay: a pressed clay pad and the dimples with rolled lips and
// fingerprint ridges. Use them with space: 'ground'.
import { defineShape } from '../core/define.ts';

/**
 * The soft pad of clay the fingertips press into: a lumpy rounded slab in c0 and c1 with a rolled outer edge, fine
 * pores and a brief wet sheen in c2.
 */
export const clayBed = defineShape({
  name: 'clay-bed',
  about: 'A soft rounded pad of pressed clay with a rolled edge, fine grain and a wet sheen.',
  params: { wet: 1, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 st = uv + PLAY * 9.0;
  float lumps = vnoise(st * 3.1) - 0.5;
  float grit = vnoise(st * 17.0);
  vec2 q = uv * vec2(1.0, 1.07);
  float d = length(q) - 0.8 + 0.105 * lumps + 0.05 * (vnoise(st * 7.5) - 0.5);
  float basin = length(q * vec2(0.78, 1.0)) - 0.5;
  float sun = clamp(0.5 + 0.5 * dot(normalize(q + vec2(1e-4, 1e-4)), vec2(-0.55, 0.83)), 0.0, 1.0);
  vec3 body = mix(c0, c1, smoothstep(0.1, 0.85, length(q) + 0.12 * lumps));
  body = mix(body, c2, 0.27 * smoothstep(0.55, 0.95, grit));
  body *= 0.86 + 0.24 * grit;
  body = mix(body, c1, smoothstep(-0.08, 0.12, basin) * 0.22);
  // Rolled outer edge: lit upper-left, shaded lower-right.
  vec3 side = mix(c1 * 0.58, mix(c0, c2, 0.14), sun);
  float roll = smoothstep(-0.14, -0.01, d);
  vec3 paint = mix(body, side, roll * 0.75);
  // Brief wet sheen across the pressed clay.
  float sheen = halo(abs(length(q - vec2(-0.2, 0.16)) - 0.55), 0.13);
  paint = mix(paint, c2, sheen * 0.42 * p_wet * (1.0 - roll));
  float pores = step(0.88, vnoise(st * 43.0)) * (1.0 - roll);
  paint *= 1.0 - 0.34 * pores * p_grain;
  return vec4(inked(paint, d * 1.6), fillw(d, 0.2));
}`,
});

/**
 * Up to five separate oval fingertip dents in clay, each ringed by a rolled lip and leaning on its own tilt. Every
 * dent presses in with `depth`, then fills back in on its own window set by `fill` and `stagger`: the hollow shrinks
 * to a point and the lip and fingerprint ridges close over it, so nothing is left behind in flat themes. The hollow
 * is c1, the lip c0 and the ridges c2.
 */
export const clayDents = defineShape({
  name: 'clay-fingertip-dents',
  about: 'Separate oval fingertip dents in clay, each ringed by a rolled lip and fingerprint ridges, filling back in one after another.',
  params: { count: 5, depth: 1, lip: 1, ridges: 4, fill: 0, stagger: 0.6, splay: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 1.0, 5.0);
  float span = max(n - 1.0, 1.0);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float t = fi / span;
    float arc = 2.0 * t - 1.0;
    float j1 = hash21(vec2(fi * 1.7 + 1.0, PLAY * 31.0)) - 0.5;
    float j2 = hash21(vec2(fi * 2.3 + 5.0, PLAY * 47.0)) - 0.5;
    float sx = mix(-0.55, 0.55, t) * (0.55 + 0.45 * p_splay);
    vec2 c = vec2(sx + j1 * 0.04, -0.08 + 0.28 * (1.0 - arc * arc) + j2 * 0.045);
    float tilt = arc * 0.6;
    float wgt = 0.9 + 0.16 * (1.0 - arc * arc) + 0.07 * j2;
    vec2 rr = vec2(0.15, 0.205) * wgt;
    vec2 dv = rot2(-tilt) * (uv - c);
    vec2 unitp = dv / rr;
    float e = length(unitp);
    // Each dent fills in its own window, staggered along the fingers; the order flips with the play seed.
    float ord = mix(t, 1.0 - t, step(0.5, fract(PLAY * 2.7)));
    ord = clamp(ord + 0.45 * (j1 + j2), 0.0, 1.0);
    float win = 1.0 - 0.55 * p_stagger;
    float f = clamp((p_fill - p_stagger * 0.55 * ord) / win, 0.0, 1.0);
    f = f * f * (3.0 - 2.0 * f);
    float sh = 1.0 - 0.96 * pow(f, 2.4);
    float e2 = e / sh;
    float d = (e2 - 1.0) * 0.15 * wgt;
    float dep = clamp(p_depth, 0.0, 1.6);
    float sun = clamp(0.5 + 0.55 * dot(unitp + vec2(1e-4, 1e-4), vec2(-0.5, 0.8)), 0.0, 1.0);
    // The hollow: a shaded bowl whose floor darkens with depth and whose wall catches the lit lip colour.
    float hollowA = fillw(d, 0.07);
    vec3 pit = mix(c1 * (0.34 + 0.18 * dep), c1, 0.25 + 0.55 * sun);
    pit = mix(pit, c1 * 0.26, (1.0 - smoothstep(0.0, 0.6, e2)) * 0.55);
    pit = mix(pit, c0, smoothstep(0.72, 0.98, e2) * 0.42 * min(dep, 1.2));
    // Fingerprint ridges: broken concentric rings that thicken as the hollow closes.
    float rOn = clamp(p_ridges, 0.0, 6.0);
    float rings = e2 * (0.8 + rOn * 0.72) + 0.16 * (vnoise(dv * 16.0 + fi * 5.7 + PLAY * 9.0) - 0.5);
    float cyc = abs(fract(rings) - 0.5);
    float ridge = (1.0 - smoothstep(0.1, 0.25, cyc)) * (1.0 - smoothstep(0.66, 0.86, e2)) * smoothstep(0.1, 0.26, e2);
    ridge *= smoothstep(0.0, 0.5, rOn);
    pit = mix(pit, c2, ridge * 0.62);
    // The rolled lip squeezed up round the hollow.
    float lipW = 0.042 * p_lip * (1.0 - 0.35 * f) + 0.01;
    float lipA = stroke(d - 0.62 * lipW, 0.62 * lipW);
    vec3 lipCol = mix(c1 * 0.92, c0, smoothstep(0.18, 0.62, sun));
    lipCol = mix(lipCol, c2, smoothstep(0.72, 0.96, sun) * 0.62 * clamp(p_lip * 0.8 + 0.2, 0.0, 1.0));
    lipCol *= 1.0 - 0.2 * (1.0 - sun);
    float a = max(hollowA, lipA) * on;
    vec3 rgb = mix(pit, lipCol, lipA / max(max(hollowA, lipA), 1e-4));
    float na = acc.a + a * (1.0 - acc.a);
    acc.rgb = na > 1e-4 ? (acc.rgb * acc.a + rgb * a * (1.0 - acc.a)) / na : acc.rgb;
    acc.a = na;
  }
  return vec4(acc.rgb, acc.a);
}`,
});
