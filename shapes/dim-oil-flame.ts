// A small, dim oil-lamp flame: a rounded belly seated on the wick, a wavering point, and a pale inner heart.
// Loops seamlessly over U (one period per call), coloured only from c0 (pale heart), c1 (body) and c2 (dim shade).
import { defineShape } from '../core/define.ts';

export const dimOilFlame = defineShape({
  name: 'dim-oil-flame',
  about:
    'A small dim oil flame with a rounded belly, a wavering tip and licking notches. ' +
    'c0 is the pale inner heart, c1 the body and c2 the dim outer shade along the rim and tip.',
  params: {
    /** Flame height inside the quad as a share of its half-height; animate toward 0 to sink it onto the wick. */
    height: 1,
    /** Half-width of the belly in uv units, as a share of the quad half-width. */
    width: 0.62,
    /** Sideways sway of the tip in uv units. */
    sway: 0.13,
    /** Liveliness of the licking notches and gusts, 0..2. */
    flicker: 1,
    /** Per-play phase offset, 0..1. */
    phase: 0,
    /** Strength of the soft outer glow on glowing themes, 0..2. */
    bloom: 0.6,
  },
  glsl: `// Seamless rising turbulence: two scrolling taps crossfaded over the loop, periodic in U and fixed per PLAY.
float oilNoise(vec2 q, float t, float ph) {
  float t1 = fract(t);
  float t2 = fract(t + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * t1);
  vec2 j = vec2(fract(ph * 1.37 + PLAY * 0.73) * 19.0, 4.3);
  float n1 = fbm(vec2(q.x * 2.3, q.y * 2.2 - t1 * 2.7) + j);
  float n2 = fbm(vec2(q.x * 2.3, q.y * 2.2 - t2 * 2.7) + j + vec2(7.9, 13.1));
  return mix(n1, n2, 1.0 - w1) - 0.47;
}

vec4 shape(vec2 uv) {
  float hScale = clamp(p_height, 0.0, 1.25);
  if (hScale < 0.02) return vec4(0.0);
  float base = -0.84;
  float span = max(0.08, 1.62 * hScale);
  float hn = clamp((uv.y - base) / span, 0.0, 1.2);
  float cyc = U + p_phase;
  float ph = cyc * 6.2831853;
  float flk = clamp(p_flicker, 0.0, 2.0);
  float n = oilNoise(vec2(uv.x / max(p_width, 0.25), hn), cyc, p_phase);
  // Tip sway: two periodic gusts running up the flame, with turbulence leaning the tip further.
  float swayAmt = p_sway * flk * (0.55 + 0.45 * sin(2.0 * ph + 0.9));
  float xc = swayAmt * hn * hn * (0.72 * sin(ph - 3.1 * hn) + 0.28 * sin(2.0 * ph - 5.2 * hn + 1.4))
    + n * (0.09 + 0.15 * flk) * hn * hn;
  // Teardrop body: rounded belly low, tapering to a wavering point.
  float taper = pow(max(sin(3.14159265 * clamp(hn, 0.0, 1.0)), 0.0), 0.68) * (1.0 - 0.16 * hn);
  float w = p_width * taper * smoothstep(-0.02, 0.09, hn);
  w *= 1.0 + n * (0.4 + 0.36 * flk) * smoothstep(0.22, 0.82, hn);
  float dx = abs(uv.x - xc) - w;
  float d = max(dx, max(base - uv.y, uv.y - (base + 1.62 * hScale)));
  // Heat: pale heart low in the belly, cooling through the body to the dim rim and tip.
  float side = abs(uv.x - xc) / max(w, 0.03);
  float heat = (1.0 - hn) * 1.18 - side * 0.56 + n * 0.42 - 0.34;
  float s = 0.05 + 0.2 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.02 - s, 0.3 + s, heat));
  rgb = mix(rgb, c0, smoothstep(0.58 - s, 0.86 + s, heat));
  float a = max(fillw(d, 0.5), EDGE * p_bloom * halo(max(d, 0.0), 0.16) * (0.3 + 0.7 * smoothstep(-0.25, 0.3, heat)));
  return vec4(inked(rgb, d), a);
}`,
});
