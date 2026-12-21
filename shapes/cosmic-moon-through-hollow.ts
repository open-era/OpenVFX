// Shapes for cosmic.moon-through-hollow: a close foreground trunk with a hollow opening, the night sky seen through
// it, the rising Moon, its halo, and the distant pines the Moon clears. All look only at uv, SIZE (in units), U/PLAY
// and the layer's three roles; none writes a colour of its own.
import { defineShape } from '../core/define.ts';

/** The close tree trunk with an irregular hollow opening. Opaque everywhere outside the hole, alpha 0 inside it. */
export const moonHollowTrunk = defineShape({
  name: 'moon-hollow-trunk',
  about:
    'A massive foreground tree trunk with an irregular hollow opening. c0 the bark, c1 its raised ridges, c2 the ' +
    'moonlit inner rim. cx, cy and rx, ry place the hole in the quad; wobble shapes its outline; phase turns the grain.',
  params: { cx: 0, cy: 0.07, rx: 0.41, ry: 0.53, wobble: 1, phase: 0, rim: 0.06, depth: 0.46, edge: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_cx, p_cy);
  vec2 n = q / vec2(max(p_rx, 0.001), max(p_ry, 0.001));
  float ang = atan(n.y, n.x);
  float wob = 1.0 + p_wobble * (0.10 * sin(3.0 * ang + p_phase) + 0.055 * sin(5.0 * ang - 1.7 * p_phase + 0.7)
    + 0.035 * sin(2.0 * ang + 1.1));
  float rr = length(n) / max(wob, 0.2);
  float hole = (rr - 1.0) * min(p_rx, p_ry);
  float d = -hole;
  // Bark: long vertical furrows that bend around the hollow, and growth rings circling it.
  float furrow = vnoise(vec2(n.x * 5.0 + 0.55 * sin(n.y * 2.6 + p_phase), n.y * 1.1 + p_phase * 0.7));
  float weave = fbm(vec2(n.x * 2.2 + p_phase * 0.3, n.y * 0.75) * 1.4);
  float ring = 0.5 + 0.5 * sin((rr * 7.5 + weave * 2.4 + p_phase * 0.2) * 6.2831853);
  float ridge = smoothstep(0.34, 0.82, furrow * 0.65 + ring * 0.35);
  // The bark lies in shadow; its raised ridges catch the moonlight in the second colour.
  vec3 body = c0 * p_depth * (0.78 + 0.5 * furrow);
  vec3 grain = c1 * (0.82 + 0.18 * furrow);
  vec3 bark = mix(body, grain, 0.78 * ridge);
  // The inner edge of the hollow catches the moonlight.
  float rimMask = (1.0 - smoothstep(0.0, max(p_rim, 0.001), hole)) * step(0.0, hole);
  vec3 col = mix(bark, c2, 0.66 * rimMask + 0.22 * rimMask * ridge);
  // Keep clear of the quad's own border so nothing is cut off there.
  float outer = max(abs(uv.x), abs(uv.y)) - p_edge;
  float a = min(fillw(d, 0.14), fillw(outer, 0.14));
  return vec4(inked(col, d), a);
}`,
});

/** The night sky seen inside the hollow: a gradient, soft clouds and a twinkling field of stars. */
export const moonHollowSky = defineShape({
  name: 'moon-hollow-sky',
  about:
    'The night sky inside the hollow: c0 the deep upper sky, c1 the warm horizon glow, c2 the middle sky. edge is the ' +
    'flat oval rim; starDensity 0..1 picks the star field; twinkle fades the stars in and out; clouds thickens the bands.',
  params: { edge: 0.96, starDensity: 0, twinkle: 1, clouds: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softMode = step(0.2, EDGE);
  float softA = 1.0 - smoothstep(0.82, 1.0, r);
  float flatA = fillw(r - p_edge, 0.12);
  float a = mix(flatA, softA, softMode);
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1, c2, smoothstep(0.3, 0.52, t));
  col = mix(col, c0, smoothstep(0.58, 0.82, t));
  col *= mix(1.0, 0.76, smoothstep(0.55, 0.86, t));
  float cloud = fbm(vec2(uv.x * 1.8 + 1.3, uv.y * 3.2 + 0.7));
  col = mix(col, c1, p_clouds * smoothstep(0.5, 0.78, cloud) * (1.0 - smoothstep(0.4, 0.85, t)));
  // Stars: one candidate per grid cell, each with its own size and twinkle phase.
  vec2 g = uv * 7.0;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(cell);
  float h2 = hash21(cell + vec2(17.0, 41.0));
  float h3 = hash21(cell + vec2(5.0, 29.0));
  vec2 starPos = (vec2(h, h2) - 0.5) * 0.72;
  float dist = length(f - starPos);
  float rad = 0.02 + 0.018 * h3;
  float softS = 1.0 - smoothstep(0.0, rad * 2.2, dist);
  float flatS = fillw(dist - max(rad, PIXEL * 0.9), 0.12);
  float starShape = mix(flatS, softS, softMode);
  float show = step(h, p_starDensity) * smoothstep(-0.55, -0.15, uv.y);
  float tw = 0.62 + 0.38 * sin((U * 4.0 + h3) * 6.2831853);
  float twinkle = mix(1.0, tw, p_twinkle);
  vec3 starCol = mix(c1, c2, h2);
  col = mix(col, starCol, clamp(show * starShape * twinkle * 1.05, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** The halo round the Moon: a soft radial glow in soft themes, a solid graded disc in flat ones. */
export const moonHollowHalo = defineShape({
  name: 'moon-hollow-halo',
  about:
    'The glow round the Moon: c0 its outer accent, c1 the middle primary, c2 the hot inner core. radius and power set ' +
    'the falloff; inner is how much of the core colour shows near the centre.',
  params: { radius: 0.96, power: 1.9, inner: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / max(p_radius, 0.05);
  float softMode = step(0.2, EDGE);
  float softA = pow(clamp(1.0 - r, 0.0, 1.0), p_power);
  float flatA = fillw((r - 0.86) * p_radius, 0.12);
  float a = mix(flatA, softA, softMode);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.7, r));
  col = mix(col, c2, p_inner * (1.0 - smoothstep(0.0, 0.55, r)));
  return vec4(col, a);
}`,
});

/** The Moon disc: shaded maria, a few craters and a bright limb, turning from its warm low body toward a pale high one. */
export const moonHollowMoon = defineShape({
  name: 'moon-hollow-moon',
  about:
    'A full Moon disc with seas, craters and a lit limb: c0 the body, c1 its pale high colour and glints, c2 the seas. ' +
    'radius its size in the quad; pale 0..1 turns it from warm to pale; relief deepens the craters; maria darkens the seas.',
  params: { radius: 0.78, relief: 1, turn: 0, pale: 0, maria: 0.85 },
  glsl: `float crater(float t) {
  float rim = smoothstep(0.72, 0.95, t) * (1.0 - smoothstep(0.95, 1.22, t));
  float bowl = 1.0 - smoothstep(0.45, 0.95, t);
  return rim * 0.9 - bowl * 0.45;
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv / max(p_radius, 0.05);
  float r = length(q);
  float d = length(uv) - p_radius;
  float grain = fbm(q * 2.5 + vec2(3.1, 1.7));
  float seas = smoothstep(0.42, 0.64, grain + 0.06 * q.y);
  float marks = crater(length(q - vec2(-0.46, 0.30)) / 0.21)
    + crater(length(q - vec2(0.34, 0.47)) / 0.12)
    + crater(length(q - vec2(0.52, -0.25)) / 0.17)
    + crater(length(q - vec2(-0.18, -0.52)) / 0.13)
    + crater(length(q - vec2(0.13, 0.07)) / 0.085);
  float lit = 0.74 + 0.26 * clamp(dot(q, vec2(-0.35, 0.45)) / max(r, 0.001), -1.0, 1.0);
  vec3 base = mix(c0, c1, 0.5 * p_pale);
  vec3 col = mix(base, c2, 0.72 * p_maria * seas);
  col *= 1.0 + 0.42 * p_relief * marks;
  float glint = clamp(0.62 * p_relief * max(marks, 0.0) + 0.45 * smoothstep(0.55, 0.98, lit), 0.0, 1.0);
  col = mix(col, c1, 0.78 * glint);
  col = mix(col, c1, 0.30 * smoothstep(0.88, 0.99, r));
  col = min(max(col, vec3(0.0)), vec3(1.0));
  return vec4(inked(col, d * 2.0), fillw(d, 0.13));
}`,
});

/** The distant treeline seen through the hollow: a low rolling ridge behind a row of pointed pines. */
export const moonHollowTrees = defineShape({
  name: 'moon-hollow-trees',
  about:
    'A distant horizon of pines: c0 the near pine silhouettes, c1 the far hazy ridge, c2 the moonlit tips. height and ' +
    'spacing set the pines; base is the ground line in the quad; phase slides the row.',
  params: { height: 1.0, spacing: 0.42, base: -0.75, phase: 0, far: 0.6 },
  glsl: `float ridge(float x) {
  return p_base + 0.09 + 0.05 * sin(x * 2.7 + p_phase) + 0.03 * sin(x * 6.3 - p_phase * 1.7)
    + 0.035 * p_far * fbm(vec2(x * 3.0 + p_phase, 5.2));
}
float pine(float x) {
  float cell = floor(x / p_spacing);
  float f = fract(x / p_spacing);
  float tent = 1.0 - abs(2.0 * f - 1.0);
  float h = p_height * (0.55 + 0.45 * hash21(vec2(cell, 4.0 + p_phase)));
  float needle = 0.86 + 0.14 * sin(tent * 24.0);
  return p_base + 0.04 + h * pow(tent, 0.8) * needle;
}
vec4 shape(vec2 uv) {
  float fr = ridge(uv.x);
  float pn = pine(uv.x);
  float surf = max(fr, pn);
  // Keep the silhouettes clear of the quad's own border.
  float outer = max(max(abs(uv.x) - 0.86, uv.y - 0.86), -uv.y - 0.82);
  float a = min(fillw(uv.y - surf, 0.12), fillw(outer, 0.12));
  float nearMask = smoothstep(0.0, 0.07, pn - fr);
  vec3 farCol = mix(c1, c0, 0.35) * 0.66;
  vec3 nearCol = c0 * 0.55;
  vec3 col = mix(farCol, nearCol, nearMask);
  float tip = (1.0 - smoothstep(0.0, 0.09, surf - uv.y)) * nearMask;
  col = mix(col, c2, 0.52 * tip);
  float farTip = (1.0 - smoothstep(0.0, 0.05, fr - uv.y)) * (1.0 - nearMask);
  col = mix(col, c2, 0.20 * farTip);
  col = min(max(col, vec3(0.0)), vec3(1.0));
  return vec4(col, a);
}`,
});
