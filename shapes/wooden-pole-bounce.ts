// Shapes for impact.wooden-pole-bounce: the turning wooden pole itself, its ground shadow, the low dust
// skirt kicked out along the floor at each strike, and the billowing dust bank used as the volume fallback.
import { defineShape } from '../core/define.ts';

/**
 * A long turned wooden pole seen turning in space: cylindrical shading, long wavy grain, two tight knots,
 * and cut ends whose elliptical end-grain faces open as the pole turns toward the viewer.
 * `angle` is the projected tilt, `span` the projected half-length over the quad, `girth` the radius over the quad,
 * `depth` how much the cut ends face the viewer. c0 = lit wood, c1 = grain and shade, c2 = pale highlight and cut wood.
 */
export const woodenPole = defineShape({
  name: 'wooden-pole',
  about: 'A long turned wooden pole turning in space with grain, knots and ringed cut ends.',
  params: { angle: 0, span: 0.88, girth: 0.06, depth: 0.2, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_angle) * uv;
  float s = fract(p_seed + PLAY * 0.618);
  float sp = max(p_span, 0.02);
  float gw = max(p_girth, 0.012);

  // Rounded rectangular silhouette of the pole body.
  float rad = min(gw * 0.42, sp * 0.4);
  vec2 b = abs(q) - vec2(sp, gw) + rad;
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - rad;

  // Cylindrical roll shading from the upper flank down to the shaded underside.
  float flank = clamp(q.y / gw, -1.0, 1.0);
  float cyl = sqrt(max(0.0, 1.0 - flank * flank));
  float shade = clamp(0.26 + 0.62 * cyl + 0.30 * flank, 0.0, 1.0);
  float cel = 0.30 * step(0.28, shade) + 0.34 * step(0.54, shade) + 0.36 * step(0.76, shade);
  float tone = mix(smoothstep(0.06, 0.92, shade), cel, 1.0 - EDGE);
  vec3 wood = mix(c1 * 0.66, c0, clamp(tone * 1.34, 0.0, 1.0));

  // Long wavy grain fibres and pale streaks running the length of the pole.
  float along = q.x / sp;
  float gy = q.y / gw;
  float wave = 0.38 * sin(along * 5.2 + s * 6.1) + 0.22 * sin(along * 11.3 - s * 4.4);
  float streak = vnoise(vec2(along * 4.4 + s * 9.0, gy * 1.8 + wave));
  float fibre = vnoise(vec2(along * 10.6 - s * 7.0, gy * 4.4 + wave * 1.5));
  wood = mix(wood, c1 * 0.56, 0.68 * smoothstep(0.45, 0.78, streak));
  wood = mix(wood, c0, 0.3 * smoothstep(0.58, 0.9, fibre) * (0.3 + 0.7 * tone));
  // A fine split running partway along the grain near one end.
  float split = fillw(abs(q.y + gw * 0.16 * wave) - gw * 0.055, 0.08)
              * fillw(abs(q.x - sp * (0.1 + 0.3 * s)) - sp * 0.24, 0.18);
  wood = mix(wood, c1 * 0.42, 0.6 * split);

  // Two knots pinched into the grain, each wrapped in a dark ring.
  vec2 k1 = (q - vec2(sp * (0.20 + 0.46 * s), gw * 0.14)) / vec2(gw * 2.1, gw * 0.6);
  float kd = length(k1);
  wood = mix(wood, c1 * 0.5, 0.78 * fillw(kd - 0.86, 0.22));
  wood = mix(wood, c0, 0.3 * fillw(abs(kd - 0.42) - 0.14, 0.16));
  vec2 k2 = (q - vec2(-sp * (0.18 + 0.36 * s), -gw * 0.18)) / vec2(gw * 1.7, gw * 0.5);
  wood = mix(wood, c1 * 0.56, 0.64 * fillw(length(k2) - 0.85, 0.2));

  // A painted binding band near one end, darkened at its two raised edges.
  float bandX = sp * (0.46 + 0.16 * s);
  float bandW = gw * 0.9;
  float band = fillw(abs(q.x - bandX) - bandW, 0.22);
  vec3 bandCol = mix(c2, c1 * 0.7, 0.35 * smoothstep(0.42, 0.8, streak));
  bandCol = mix(bandCol, c1 * 0.55, 0.5 * fillw(abs(abs(q.x - bandX) - bandW) - gw * 0.14, 0.1));
  wood = mix(wood, bandCol, band);

  // Cut ends: elliptical end-grain faces that open with the depth angle, ringed growth lines inside.
  float capHalf = gw * max(0.26, p_depth);
  for (int i = 0; i < 2; i++) {
    float sg = i == 0 ? -1.0 : 1.0;
    vec2 e = vec2((q.x - sg * (sp - capHalf)) / capHalf, q.y / gw);
    float er = length(e);
    float mask = fillw(er - 0.94, 0.4);
    float rings = 0.5 + 0.5 * sin(er * 16.0 + s * 5.0 + vnoise(e * 2.4 + s * 6.0) * 2.4);
    vec3 cut = mix(c0, c2, 0.42 + 0.42 * rings);
    cut = mix(cut, c1 * 0.55, 0.5 * smoothstep(0.5, 0.92, rings));
    cut = mix(cut, c1, 0.62 * smoothstep(0.74, 0.98, er));
    wood = mix(wood, cut, mask);
  }

  // Keep the ink rim proportional to the slender pole instead of the whole quad.
  float inkD = d * max(1.0, 0.14 / gw);
  return vec4(inked(wood, inkD), fillw(d, 0.25));
}`,
});

/** A soft, slightly ragged ground shadow under the pole. c0 is the shadow role. */
export const poleShadow = defineShape({
  name: 'pole-shadow',
  about: 'A soft elongated ground shadow patch beneath a pole resting above the floor.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float n = vnoise(vec2(uv.x * 3.3 + SEED * 17.0, uv.y * 2.1 + 3.4)) - 0.5;
  float d = length(uv) - (0.84 + n * 0.11);
  float mottle = 0.78 + 0.22 * smoothstep(0.45, 0.9, vnoise(uv * 2.7 + 1.3));
  float a = fillw(d, 0.44) * mix(1.0, mottle, clamp(EDGE * 1.2, 0.0, 1.0));
  return vec4(c0, a);
}`,
});

/**
 * A low scalloped dust skirt kicked out flat along the ground from a strike: a ragged ring of dust lobes with
 * torn gaps, brighter at its lifted crown and darker at the near edge. `spread` widens the fan and `breakup` opens
 * gaps between the lobes. c0 = lit crown, c1 = body, c2 = shaded underside.
 */
export const groundDust = defineShape({
  name: 'ground-dust',
  about: 'A low scalloped dust skirt kicked out flat along the ground from a strike.',
  params: { spread: 0.4, breakup: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float sp = 0.6 + 0.4 * p_spread;
  vec2 q = vec2(uv.x, uv.y * 1.85);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float s = fract(SEED);
  float n = fbm(q * 3.1 + vec2(s * 13.0, 3.7));
  float lobes = 0.62 + 0.22 * sin(ang * 4.0 + s * 11.0) + 0.12 * sin(ang * 7.0 - s * 5.0);
  float reach = sp * lobes + (n - 0.5) * 0.26;
  float d = r - reach;
  d = max(d, length(uv) - 0.96);
  float gap = smoothstep(0.22 + 0.34 * p_breakup, 0.44 + 0.34 * p_breakup, vnoise(q * 5.2 + vec2(1.9, s * 23.0)));
  float cov = mix(0.35 + 0.65 * gap, step(0.42, gap), 1.0 - EDGE);
  float tone = clamp(0.5 + 0.42 * (0.5 - uv.y / 0.7) + 0.3 * (n - 0.5), 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.2, 0.62, tone));
  rgb = mix(rgb, c0, smoothstep(0.55, 0.92, tone));
  return vec4(inked(rgb, d), fillw(d, 0.55) * cov);
}`,
});

/**
 * A billowing bank of kicked-up dust: a wide low rolling base with rounded mounds on its shoulders, lit from a
 * chosen side and torn into ragged wisps as `age` rises. Used as the volume fallback and as the dust cloud itself.
 * c0 = lit crest, c1 = body, c2 = shaded underside.
 */
export const dustBillow = defineShape({
  name: 'dust-billow',
  about: 'A billowing low bank of dust with rolling mounds that tears into wisps as it ages.',
  params: { age: 0.15, light: 2, billow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.05 - 0.08 * a);
  float s = fract(SEED);
  float n = fbm(q * 2.7 + vec2(s * 11.0, -a * 0.9));
  float wob = (n - 0.5) * (0.17 + 0.10 * p_billow);
  float d = length((q - vec2(0.0, -0.14)) * vec2(0.76, 1.8)) - (0.46 + wob * 0.35);
  d = min(d, length(q - vec2(-0.36, -0.04)) - (0.34 + wob));
  d = min(d, length(q - vec2(0.34, -0.02)) - (0.32 - wob * 0.8));
  d = min(d, length(q - vec2(-0.12, 0.26)) - (0.28 + wob * 0.6));
  d = min(d, length(q - vec2(0.17, 0.23)) - (0.25 - wob * 0.5));
  d = max(d, length(uv) - 0.96);
  float tear = smoothstep(0.26, 0.95, a) * smoothstep(0.4, 0.72, vnoise(q * 4.1 + vec2(2.7, -a * 2.4)));
  d += tear * 0.58;
  vec2 lamp = vec2(cos(p_light), sin(p_light));
  float bulge = (vnoise(q * 3.1 + vec2(4.1, -a * 1.3)) - 0.5) * 0.54 * p_billow;
  float lit = clamp(0.48 + 0.44 * dot(q * vec2(0.9, 1.15), lamp) + bulge + (n - 0.5) * 0.34, 0.0, 1.0);
  float cel = 0.34 * step(0.36, lit) + 0.36 * step(0.63, lit);
  float lvl = mix(smoothstep(0.1, 0.9, lit), cel, 1.0 - EDGE);
  vec3 rgb = mix(c2, c1, clamp(lvl * 1.55, 0.0, 1.0));
  rgb = mix(rgb, c0, smoothstep(0.55, 0.93, lvl));
  return vec4(inked(rgb, d), fillw(d, 0.9));
}`,
});
