// Shape for earth.hourglass-mirage: a desert mirage pool of false water that spreads over the sand where a flipped
// hourglass spills its glowing grains. c0 is the false-water body, c1 the deeper refracted shade, c2 the bright
// shimmering reflection bands, the wavering cast silhouette of the hourglass and the sun glints.
import { defineShape } from '../core/define.ts';

export const miragePool = defineShape({
  name: 'hourglass-mirage-pool',
  about:
    'A desert mirage pool of false water on the sand with wavy reflection bands, an inverted cast hourglass silhouette, sun glints and a shimmering shore. c0 false-water body, c1 deeper shade, c2 reflection bands and glints.',
  params: {
    /** Number of wavy heat reflection bands across the pool (1..8). */
    ripples: 4,
    /** Strength of the wavy shore, bands and cast silhouette wobble (0..2). */
    shimmer: 1,
    /** Phase offset picked once per play (radians). */
    seed: 0,
    /** Brightness of the horizon glare and glints (0..2). */
    glare: 1,
    /** Visibility of the inverted hourglass cast silhouette (0..1). */
    cast: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float t = T;
  float ph = p_seed * 6.2831853 + PLAY * 6.2831853;
  float wob = clamp(p_shimmer, 0.0, 2.0);

  // Elongate the pool across the sand so it reads as a spreading mirage sheet, not a ball, with margin for the glow.
  vec2 lp = uv * vec2(0.90, 1.30);
  float r = length(lp);
  float ang = atan(lp.y, lp.x);

  // Wobbling false-water shore follows the heat shimmer on the sand.
  float shoreR = 0.72 + (sin(ang * 3.0 + ph) * 0.032 + sin(ang * 5.0 - ph * 1.7) * 0.022
    + sin(ang * 8.0 + t * 1.4 + ph) * 0.010) * (0.55 + 0.45 * wob);
  float dPool = r - shoreR;

  // False water body: deeper near the viewer, brighter toward the far horizon side.
  float far = smoothstep(-0.66, 0.66, lp.y);
  vec3 water = mix(c1, c0, 0.20 + 0.70 * far);

  // Wavy heat reflection bands sliding across the pool.
  float bands = clamp(floor(p_ripples + 0.5), 1.0, 8.0);
  float warp = lp.y * 2.6 + (0.28 * sin(lp.x * 3.4 + ph + t * 1.1) + 0.12 * sin(lp.x * 6.1 - t * 1.7 + ph * 0.6)) * wob;
  float wave = 0.5 + 0.5 * cos(warp * bands * 3.14159 + t * 1.6);
  float crest = smoothstep(0.60, 0.90, wave);
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float crestM = mix(crest, step(0.72, wave), hard);
  float broken = smoothstep(0.15, 0.65, vnoise(vec2(lp.x * 4.2 - t * 0.35 + ph, lp.y * 7.0 + ph)));
  water = mix(water, c2, crestM * (0.30 + 0.52 * broken));

  // Inverted hourglass cast silhouette on the near side of the pool, wavering and sliced by the bands.
  vec2 hq;
  hq.x = lp.x / 0.55;
  hq.y = -(lp.y + 0.39) / 0.67;
  float sway = (0.09 * sin(hq.y * 3.2 - t * 2.1 + ph) + 0.05 * sin(hq.y * 6.4 + t * 1.4 + ph * 0.7)) * wob;
  hq.x -= sway;
  float xh = abs(hq.x);
  float ay = abs(hq.y);
  float rad;
  if (hq.y < 0.0) {
    rad = 0.07 + 0.4 * smoothstep(0.0, 0.42, ay);
    rad = mix(rad, 0.7, smoothstep(0.58, 0.68, ay));
  } else {
    rad = 0.07 + 0.27 * smoothstep(0.0, 0.34, ay);
    rad = mix(rad, 0.22, smoothstep(0.48, 0.62, ay));
  }
  float dCast = max(xh - rad, ay - 0.78);
  float castM = fillw(dCast, 0.3) * clamp(p_cast, 0.0, 1.0);
  float slice = 0.55 + 0.45 * sin(hq.y * 18.0 + t * 3.2 + ph);
  float sliceM = mix(slice, step(0.5, slice), hard);
  water = mix(water, mix(c2, c0, 0.25 + 0.45 * sliceM), castM * (0.55 + 0.3 * sliceM));

  // Bright horizon glare band of reflected sky.
  float gy = (lp.y - 0.22) * 3.4;
  float glare = exp(-gy * gy) * (0.62 + 0.38 * sin(lp.x * 4.6 + ph - t * 0.8)) * clamp(p_glare, 0.0, 2.0);
  float inside = smoothstep(0.98, 0.72, r / max(shoreR, 0.1));
  water = mix(water, c2, clamp(glare * 0.55, 0.0, 0.8) * inside);

  // Sun glints twinkling across the false water.
  vec2 cell = floor((lp + 0.5) * 9.0);
  float h = hash21(cell + floor(ph * 13.0));
  float tw = 0.5 + 0.5 * sin(t * 5.2 + h * 6.2831853);
  float glint = step(0.80, h) * smoothstep(0.35, 0.88, tw) * clamp(p_glare, 0.0, 1.5);
  water = mix(water, mix(c2, c0, 0.4), glint * inside);

  // Shimmering shore fringe where the false water meets the hot sand.
  float shore = smoothstep(0.74, 0.99, r / max(shoreR, 0.1));
  float fringe = 0.5 + 0.5 * sin(ang * 12.0 - t * 2.6 + ph + r * 14.0);
  water = mix(water, c2, shore * (0.30 + 0.48 * fringe * wob));

  float inkScale = max(1.0, 0.16 / max(shoreR, 0.05));
  vec3 rgb = inked(water, dPool * inkScale);
  float bodyA = fill(dPool);
  float glowA = EDGE * 0.36 * clamp(p_glare, 0.0, 2.0) * halo(max(dPool, 0.0), 0.14) * (0.6 + 0.4 * wob);
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.35), rgb, clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/** Flat-host front silhouette of the hourglass glass: two uneven bulbs, a wide flared foot and a narrow knob. */
export const hourglassGlass2d = defineShape({
  name: 'hourglass-glass-2d',
  about:
    'Front silhouette of the hourglass glass for flat hosts: two uneven bulbs, a wide flared foot and a narrow knob, with a bright highlight streak. c0 glass, c1 shaded side, c2 highlight.',
  params: {
    /** Strength of the bright highlight streak and waist band (0..1.5). */
    sheen: 1,
  },
  glsl: `float gradBox(vec2 p, vec2 h) {
  vec2 d = abs(p) - h;
  return max(d.x, d.y);
}
float gradEll(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 0.95;
  float dFoot = gradBox(q - vec2(0.0, -0.745), vec2(0.70, 0.060));
  float dLower = gradEll(q, vec2(0.0, -0.33), vec2(0.46, 0.235));
  float dMid = gradBox(q - vec2(0.0, -0.02), vec2(0.2, 0.11));
  float dUpper = gradEll(q, vec2(0.0, 0.33), vec2(0.34, 0.20));
  float dKnob = gradBox(q - vec2(0.0, 0.74), vec2(0.22, 0.060));
  float d = min(min(dFoot, dLower), min(min(dMid, dUpper), dKnob));
  float dUv = d / 0.95;

  // Glass body shaded from the lit left side toward the deeper right and underside.
  float shade = smoothstep(-0.04, 0.42, q.x) * 0.55 + smoothstep(-0.18, -0.80, q.y) * 0.28;
  vec3 col = mix(c0, c1, clamp(shade, 0.0, 0.85));
  float hi = 1.0 - smoothstep(0.02, 0.115, abs(q.x + 0.19 - 0.09 * q.y));
  hi *= smoothstep(-0.94, -0.62, q.y) * (1.0 - smoothstep(0.7, 0.85, q.y));
  float sheen = clamp(p_sheen, 0.0, 1.5);
  col = mix(col, c2, clamp(hi * sheen * 0.78, 0.0, 0.85));
  float waist = 1.0 - smoothstep(0.025, 0.07, abs(q.y));
  col = mix(col, c2, waist * 0.32 * sheen);

  float a = fill(dUv);
  vec3 rgb = inked(col, dUv);
  float glowA = EDGE * 0.2 * halo(max(dUv, 0.0), 0.16);
  float outA = max(a, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.3), rgb, clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(outRgb, outA);
}`,
});

/** Flat-host front silhouette of the wooden cradle: wide foot plate, narrow head plate and two side posts. */
export const hourglassFrame2d = defineShape({
  name: 'hourglass-frame-2d',
  about:
    'Front silhouette of the wooden hourglass cradle for flat hosts: a wide foot plate, a narrower head plate and two side posts around an open centre. c0 wood, c1 shaded face, c2 bright rim.',
  params: {
    /** Strength of the bright rim highlight along the frame edges (0..1.5). */
    sheen: 1,
  },
  glsl: `float cradleBox(vec2 p, vec2 h) {
  vec2 d = abs(p) - h;
  return max(d.x, d.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 0.95;
  float dFoot = cradleBox(q - vec2(0.0, -0.74), vec2(0.74, 0.085));
  float dHead = cradleBox(q - vec2(0.0, 0.735), vec2(0.60, 0.075));
  float postW = max(0.06, PIXEL * 0.62);
  float dPostL = cradleBox(q - vec2(-0.52, 0.0), vec2(postW, 0.70));
  float dPostR = cradleBox(q - vec2(0.52, 0.0), vec2(postW, 0.70));
  float d = min(min(dFoot, dHead), min(dPostL, dPostR));
  float dUv = d / 0.95;

  float sheen = clamp(p_sheen, 0.0, 1.5);
  vec3 col = mix(c1, c0, clamp(0.3 + 0.6 * smoothstep(-0.82, 0.78, q.y), 0.0, 1.0));
  float rim = (1.0 - smoothstep(0.0, 0.075, abs(d))) * smoothstep(-0.35, 0.2, q.y);
  col = mix(col, c2, clamp(rim * 0.62 * sheen, 0.0, 0.85));

  float a = fill(dUv);
  vec3 rgb = inked(col, dUv);
  float glowA = EDGE * 0.14 * halo(max(dUv, 0.0), 0.12);
  float outA = max(a, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.3), rgb, clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(outRgb, outA);
}`,
});
