import { defineShape } from '../core/define.ts';

// Reflect the paper before sampling the fibres, so even the little runs are paired.
export const butterflyWash = defineShape({
  name: 'butterfly-wash',
  about: 'A wet front creeps through the four lobes of a folded ink print, leaving radial cells behind it.',
  params: { front: 0, blot: 0.2, fibre: 1, grain: 1, cells: 0, cut: 0, veins: 5, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  vec2 paper = q + vec2(p_grain, 2.7);
  float wash = vnoise(paper * 9.0) - 0.5;
  float lint = vnoise(paper * 46.0) - 0.5;
  float bleed = p_fibre * (0.072 * wash + 0.038 * lint);
  float radius = length(q);
  float angle = atan(q.y, q.x + 0.0001);
  float ripples = sin(17.0 * angle + p_grain) + 0.48 * sin(39.0 * angle);
  float pool = radius - p_blot * (1.0 - smoothstep(0.15, 0.88, p_front) * 0.79);
  float wet = radius - mix(p_blot * 0.76, 1.23, p_front)
    + p_fibre * (0.022 * ripples + 0.14 * wash) * smoothstep(0.0, 0.19, p_front);

  // Swept forewing with a high tip, then a round hindwing with a scalloped hem.
  float x = q.x;
  float arc = 0.025 + 0.64 * x * x;
  float depth = (q.y - arc) / (0.12 + 0.46 * x);
  float fore = (length(vec2((x - 0.445) / 0.445, depth)) - 1.0) * 0.30;
  vec2 h = q - vec2(0.355, -0.325);
  vec2 lobe = vec2(h.x * 0.76 - h.y * 0.65, h.x * 0.65 + h.y * 0.76);
  float hind = (length(lobe / vec2(0.455, 0.296 * p_spread)) - 1.0) * 0.30;
  hind += 0.011 * sin(angle * 30.0) * smoothstep(0.42, 0.69, radius);
  float wing = min(fore, hind);
  float edge = min(pool, max(wing, wet)) + bleed;
  float flow = angle + 0.16 * radius * sign(q.y) + wash * 0.055 * p_fibre;
  float band = flow * p_veins + 0.25;
  float rib = abs(fract(band) - 0.5);
  float margin = -wing + bleed * 0.32;
  float vein = (rib - 0.398) * max(0.05, radius) * 1.4 / p_veins;
  float stain = max(vein, max(0.067 - margin, radius - p_cells * 1.07));
  float root = 0.11 + min(0.21, PIXEL * p_veins * 1.38);
  stain = max(stain, max(edge + 0.039, root + 0.045 * wash - radius));
  if (p_cut > 0.5) {
    float eyes = length(vec2((radius - 0.76 + 0.085 * sin(3.0 * angle)) * 0.76, rib * 0.17));
    float spots = max(eyes - 0.039, max(0.03 - margin, radius - p_cells));
    float d = min(stain + 0.002, max(edge + 0.022, spots));
    float pigment = smoothstep(0.29, 0.72, radius + 0.26 * wash);
    vec3 paint = mix(c0, c1, pigment);
    paint = mix(paint, c2, 0.76 * fillw(spots, 0.09));
    return vec4(paint * (0.88 + 0.18 * lint), fillw(d, 0.085));
  }
  float tide = smoothstep(0.0, 0.068, -edge);
  vec3 base = mix(c0 * 0.42, mix(c0, c1, 0.23 + 0.24 * wash), tide);
  base = mix(base, c2, 0.43 * fillw(abs(edge + 0.039 + 0.012 * wash) - 0.009, 0.05));
  return vec4(inked(base * (0.82 + 0.30 * wash + 0.11 * lint), edge * 2.4), fillw(edge, 0.19));
}`,
});

// One angular sector per drop on the right half; its reflection supplies the other half.
export const butterflySpatter = defineShape({
  name: 'butterfly-spatter',
  about: 'A fan of paired ink stains with a clear border around the wettest drops.',
  params: { count: 9, grain: 1, age: 0, soak: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float angle = atan(q.y, q.x + 0.0001) + 1.5707963;
  float sector = 3.1415926 / p_count;
  float i = floor(angle / sector);
  float pick = hash21(vec2(i, p_grain));
  float r = 0.77 + 0.15 * hash21(vec2(p_grain + 1.0, i));
  float a = (i + 0.32 + 0.36 * pick) * sector - 1.5707963;
  float at = 0.13 + p_soak * (r - 0.39) + 0.28 * pick;
  float endAt = 1.57 + 0.53 * hash21(vec2(i + 4.0, p_grain));
  float wet = smoothstep(at, at + 0.17, p_age) * (1.0 - smoothstep(endAt - 0.32, endAt, p_age));
  float rad = min(0.024 + 0.021 * hash21(vec2(i, p_grain + 2.0)), sector * 0.21);
  float d = length(q - r * vec2(cos(a), sin(a))) - wet * rad;
  vec3 col = mix(c0, c1, pick);
  col = mix(col, c2, 0.38 * smoothstep(0.0, rad, -d));
  return vec4(inked(col, d * 4.0), fillw(d, 0.05) * smoothstep(0.0, 0.22, wet));
}`,
});

export const butterflySpine = defineShape({
  name: 'butterfly-spine',
  about: 'Tapered brush stroke with two curled, bead-tipped feelers.',
  params: { reach: 1, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float body = (length(vec2(q.x / (0.096 * p_weight), (q.y + 0.125) / 0.60)) - 1.0) * 0.09;
  float head = length(q - vec2(0.0, 0.43)) - 0.106 * p_weight;
  float a = clamp((q.y - 0.46) / 0.42, 0.0, p_reach);
  vec2 tip = vec2(0.36 * a * a + 0.06 * a, 0.46 + 0.42 * a);
  float stalk = length((q - tip) * vec2(1.0 / (1.0 + a), 1.0)) - max(0.025 * p_weight, PIXEL * 0.61);
  float bead = length(q - vec2(0.42, 0.88)) - 0.059 * p_weight + 0.15 * (1.0 - smoothstep(0.87, 1.0, p_reach));
  float d = min(min(body, head), min(stalk, bead));
  vec3 col = mix(c0 * 0.52, c1, smoothstep(0.23, 0.85, q.y));
  col = mix(col, c2, 0.78 * fillw(length(q - vec2(0.0, 0.17)) - 0.049, 0.10));
  return vec4(inked(col, d * 3.0), fillw(d, 0.07));
}`,
});
