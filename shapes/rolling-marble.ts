import { defineShape } from '../core/define.ts';

// Shared procedural wood so the tabletop and the image inside the glass marble show the same board.
// Returns (tone, darkLine, knot, sheen) over the tabletop's uv coordinates.
const WOOD = `
vec4 woodField(vec2 w, float grain, float planks, float knots, float phase) {
  float py = max(planks, 1.0);
  float y = (w.y + 1.0) * 0.5 * py;
  float row = clamp(floor(y), 0.0, py - 1.0);
  float seed = hash21(vec2(row + 2.3, fract(phase) * 11.0 + 5.1));
  float ly = (fract(y) - 0.5) * (2.0 / py);
  float g = grain / (1.0 + 0.6 * smoothstep(0.03, 0.1, PIXEL));
  float n1 = vnoise(vec2(w.x * 1.7 + seed * 8.0, ly * 3.1 + row * 1.7 + phase));
  float n2 = vnoise(vec2(w.x * 4.4 + seed * 5.0 + 2.0, ly * 7.3 + row * 2.3 + phase * 2.0));
  float t = ly * g * 0.5 + seed * 0.37 + phase * 0.13;
  t += 0.9 * (n1 - 0.5) + 0.26 * (n2 - 0.5);
  float knot = 0.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) < knots) {
      float fi = float(i) + 1.0;
      vec2 kc = vec2((hash21(vec2(fi, fract(PLAY * 13.0 + 1.7))) * 2.0 - 1.0) * 1.4,
                     (hash21(vec2(fi + 4.0, fract(PLAY * 7.0 + 2.9))) * 2.0 - 1.0) * 0.66);
      float kr = 0.12 + 0.07 * hash21(vec2(fi + 8.0, fract(PLAY * 5.0 + 4.3)));
      float kd = length(w - kc);
      float bump = exp(-kd * kd / (kr * kr * 5.0));
      t += 1.45 * bump * bump * (w.y - kc.y) / max(kd, 0.09);
      float core = 1.0 - smoothstep(kr * 0.55, kr * 1.25, kd);
      t = mix(t, kd * (11.0 + 9.0 * fract(seed * 7.0)) + 0.12 * n1, core);
      knot = max(knot, core);
    }
  }
  float wave = 0.5 + 0.5 * sin(6.2831853 * t);
  float line = smoothstep(0.55, 0.9, wave);
  float sheen = smoothstep(0.16, 0.72, 0.5 - 0.5 * sin(6.2831853 * t + 0.9));
  float seamD = abs(fract(y + 0.5) - 0.5) * (2.0 / py);
  float seam = 1.0 - smoothstep(0.003, 0.02, seamD);
  float tone = clamp(0.52 + 0.36 * (1.0 - line) + 0.12 * (n2 - 0.5) + 0.05 * (seed - 0.5), 0.0, 1.0);
  tone *= 1.0 - 0.5 * seam;
  line = max(line, seam * 0.85);
  return vec4(tone, clamp(line, 0.0, 1.0), clamp(knot, 0.0, 1.0), clamp(sheen, 0.0, 1.0));
}
`;

/** Plank tabletop whose wood grain bends and twists around a rolling glass sphere. */
export const woodTable = defineShape({
  name: 'rolling-marble-table',
  about: 'Joined boards of flowing wood grain that swirl and bend around a travelling glass lens.',
  params: { bx: 0, by: 0, br: 0.15, bend: 1, grain: 13, planks: 3, knots: 2, phase: 0 },
  glsl: `${WOOD}
vec2 tableSample(vec2 uv) {
  vec2 ball = vec2(p_bx, p_by);
  float br = max(p_br, 0.004);
  vec2 rel = uv - ball;
  float d = length(rel);
  vec2 dir = rel / max(d, 1e-4);
  if (d < br) {
    float q = d / br;
    float k = 1.05 + 0.6 * p_bend * (0.35 + 0.65 * q * q);
    return ball + rot2(-0.35 * p_bend * q) * (-dir * d * k);
  }
  float reach = br * (1.25 + 0.85 * p_bend);
  float t = clamp(1.0 - (d - br) / max(reach - br, 0.01), 0.0, 1.0);
  float b = t * t * (3.0 - 2.0 * t);
  vec2 rdir = rot2(p_bend * 1.05 * b) * dir;
  return ball + rdir * max(d - br * 0.55 * p_bend * b * b, 0.0);
}
vec4 shape(vec2 uv) {
  vec2 w = tableSample(uv);
  vec4 f = woodField(w, p_grain, p_planks, p_knots, p_phase);
  float light = clamp(0.28 + 0.72 * f.x, 0.0, 1.0);
  vec3 wood = mix(c1, c0, light);
  wood = mix(wood, c1, 0.58 * f.y);
  wood = mix(wood, c2, 0.34 * f.w + 0.55 * f.z);
  wood *= 0.86 + 0.2 * f.x;
  vec2 q = abs(uv) - vec2(0.90);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.055;
  float edge = 1.0 - smoothstep(-0.18, 0.0, d);
  wood *= 0.8 + 0.2 * edge;
  return vec4(inked(wood, d), fillw(d, 0.28));
}`,
});

/** Soft contact shadow of the sphere, stretched away from the light. */
export const marbleShadow = defineShape({
  name: 'rolling-marble-shadow',
  about: 'A soft cast shadow under a glass sphere, pulled away from the light.',
  params: { bx: 0, by: 0, br: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ball = vec2(p_bx, p_by);
  vec2 sd = normalize(vec2(0.62, -0.78));
  vec2 c = ball + sd * p_br * 0.6;
  vec2 e = uv - c;
  float along = dot(e, sd);
  float across = dot(e, vec2(-sd.y, sd.x));
  float rr = length(vec2(along / (p_br * 1.2), across / (p_br * 0.95)));
  if (EDGE < 0.2) {
    return vec4(c0 * 0.5, fillw(rr - 0.88, 0.34));
  }
  float contact = length(uv - (ball + sd * p_br * 0.16)) / (p_br * 0.85);
  float s = max(1.0 - smoothstep(0.3, 1.0, rr), 0.75 * (1.0 - smoothstep(0.25, 1.0, contact)));
  return vec4(c0 * 0.45, clamp(s, 0.0, 1.0) * 0.82);
}`,
});

/** The focused caustic patch the glass casts onto the table beyond the sphere. */
export const marbleCaustic = defineShape({
  name: 'rolling-marble-caustic',
  about: 'A bright focused caustic lobe beside the marble, shimmering as it rolls.',
  params: { bx: 0, by: 0, br: 0.15, focus: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ball = vec2(p_bx, p_by);
  vec2 sd = normalize(vec2(0.62, -0.78));
  vec2 c = ball + sd * p_br * 1.12;
  vec2 e = uv - c;
  float along = dot(e, sd);
  float across = dot(e, vec2(-sd.y, sd.x));
  float scale = max(p_br * p_focus, 0.004);
  float rr = length(vec2(along / (0.66 * scale), across / (0.50 * scale)));
  float outside = smoothstep(p_br * 0.72, p_br * 0.95, length(uv - ball));
  float core = (1.0 - smoothstep(0.1, 0.85, rr)) * outside;
  float glow = max(1.0 - smoothstep(0.0, 1.6, rr), 0.0) * outside;
  float flick = 0.86 + 0.14 * sin(p_phase + U * 8.0);
  float a = max(fillw(rr - 0.86, 0.3) * 0.95 * flick, EDGE * 0.85 * glow * flick);
  vec3 col = mix(c2, c1, smoothstep(0.15, 0.8, core));
  col = mix(col, c0, 0.45 * (1.0 - core));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** Transparent glass marble that shows an inverted, bent view of the wood grain, with a turning swirl. */
export const marbleGlass = defineShape({
  name: 'rolling-marble-glass',
  about: 'A glass sphere with an inverted magnified view of the grain beneath, a turning swirl, and bright glass highlights.',
  params: { cx: 0, cy: 0, scale: 0.16, roll: 0, bend: 1, grain: 13, planks: 3, knots: 2, phase: 0 },
  glsl: `${WOOD}
vec4 shape(vec2 uv) {
  vec2 q = uv / 0.72;
  float r = length(q);
  float disc = length(uv) - 0.72;
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 wc = vec2(p_cx, p_cy);
  float mag = 1.08 + 0.42 * p_bend * (0.35 + 0.65 * r * r);
  vec2 samplePos = wc - q * p_scale * mag;
  vec4 f = woodField(samplePos, p_grain, p_planks, p_knots, p_phase);
  vec3 wood = mix(c2, c1, clamp(0.30 + 0.70 * f.x, 0.0, 1.0));
  wood = mix(wood, c2, 0.55 * f.y);
  wood = mix(wood, c0, 0.10 * f.w + 0.14 * f.z);
  vec3 lightDir = normalize(vec3(-0.5, 0.62, 0.6));
  float lambert = clamp(dot(vec3(q, z), lightDir), 0.0, 1.0);
  vec3 glass = mix(wood, c1 * 0.8, 0.12);
  glass = mix(glass, c2 * 0.62, 0.62 * smoothstep(0.58, 1.0, r));
  glass = mix(glass, c0, (0.35 + 0.55 * lambert) * pow(1.0 - z, 3.0) * 0.95);
  float cres = fillw(abs(r - 0.76) - 0.07, 0.16) * smoothstep(0.1, 0.7, dot(q, vec2(0.62, -0.78)));
  glass = mix(glass, c2 * 0.7, 0.45 * cres);
  vec2 rq = rot2(p_roll) * q;
  float swirlD = abs(rq.y - 0.24 * sin(2.8 * rq.x + 0.5)) - 0.075;
  float swirl = fillw(swirlD, 0.16) * (1.0 - smoothstep(0.7, 0.98, r));
  glass = mix(glass, c0, 0.42 * swirl);
  float bub = length(rq - vec2(0.26, 0.10)) - 0.085;
  float bubRing = fillw(abs(bub) - 0.024, 0.12) * (1.0 - smoothstep(0.78, 1.0, r));
  glass = mix(glass, c0, 0.45 * bubRing);
  vec2 hq = q - vec2(-0.32, 0.42);
  float hl = length(hq * vec2(1.0, 1.7)) - 0.12;
  glass = mix(glass, c0, fillw(hl, 0.14) * 0.95);
  vec2 hq2 = q - vec2(0.40, -0.46);
  float hl2 = length(hq2) - 0.055;
  glass = mix(glass, c0, fillw(hl2, 0.09) * 0.8);
  float arcD = abs(r - 0.86) - 0.05;
  float arc = fillw(arcD, 0.18) * smoothstep(0.0, 0.55, dot(q, vec2(0.62, -0.78)));
  glass = mix(glass, c0, 0.5 * arc);
  return vec4(inked(glass, disc), fill(disc));
}`,
});
