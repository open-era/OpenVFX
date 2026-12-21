import { defineShape } from '../core/index.ts';

export const writingSlate = defineShape({
  name: 'writing-slate',
  about: 'A bevelled slate with a thin inner lip and faint horizontal eraser scuffs.',
  params: { height: 0.48, rim: 0.068, pigment: 0.27 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv) - vec2(0.87, p_height - 0.045);
    float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.045;
    float lip = d + p_rim;
    float grain = vnoise(uv * vec2(5.0, 84.0) + PLAY * 17.0);
    float wipe = vnoise(uv * vec2(3.0, 11.0) - PLAY * 5.0);
    vec3 pigment = mix(c0, c1, 0.19 + 0.17 * wipe);
    vec3 slate = pigment * (p_pigment + 0.09 * grain * wipe);
    vec3 trim = mix(c2, c1, 0.22 + 0.26 * grain);
    float bevel = smoothstep(-0.012, 0.012, q.y - q.x) * sign(uv.y) - 0.3 * sign(uv.x);
    trim *= 0.75 + 0.17 * bevel;
    trim = mix(trim, c0 * 0.42, fillw(lip - 0.015, 0.03));
    vec3 paint = mix(trim, slate, fillw(lip, 0.03));
    return vec4(inked(paint, d), fillw(d, 0.09));
  }`,
});

/** Bevelled flat slate slab on the ground plane (right, away, height), spanning [0, BOARD_DEPTH] in height. */
export const BOARD_DEPTH = 0.056;
export function boardSlab(height: number): { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] } {
  const hw = 0.858;
  const hh = height * 0.98;
  const cr = 0.044;
  const ring2d: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - cr, -(hh - cr), -Math.PI / 2],
    [hw - cr, hh - cr, 0],
    [-(hw - cr), hh - cr, Math.PI / 2],
    [-(hw - cr), -(hh - cr), Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let j = 0; j <= 2; j++) {
      const a = a0 + (j / 2) * (Math.PI / 2);
      ring2d.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
    }
  }
  const n = ring2d.length;
  const levels: [number, number][] = [
    [0.96, 0],
    [1.0, BOARD_DEPTH * 0.34],
    [1.0, BOARD_DEPTH * 0.74],
    [0.975, BOARD_DEPTH],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [scale, z] of levels) {
    for (const [x, y] of ring2d) {
      positions.push(x * scale, y * scale, z);
    }
  }
  const botCenter = levels.length * n;
  const topCenter = botCenter + 1;
  positions.push(0, 0, 0, 0, 0, BOARD_DEPTH);
  for (let lv = 0; lv < levels.length - 1; lv++) {
    const a0 = lv * n;
    const b0 = (lv + 1) * n;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      indices.push(a0 + i, a0 + k, b0 + k, a0 + i, b0 + k, b0 + i);
    }
  }
  const top0 = (levels.length - 1) * n;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(botCenter, k, i);
    indices.push(topCenter, top0 + i, top0 + k);
  }
  return { kind: 'custom', positions, indices };
}

// Evaluate the same hand motion at the tip and at each point already written.
const hand = `float chalkY(float x) {
  float wave = sin(x * 6.4 + p_phase * 5.0) + 0.37 * sin(x * 17.0 - p_phase * 7.0);
  return -0.054 + p_slope * x + p_bend * wave;
}`;

export const chalkDeposit = defineShape({
  name: 'chalk-deposit',
  about: 'A dry streak broken by the tooth of the board, with powder lodged along the edges.',
  params: { reach: 0.71, head: 0.71, slope: 0.055, bend: 0.013, width: 0.075, tooth: 0.55, flecks: 0.0, phase: 0 },
  glsl: `${hand}
  vec4 shape(vec2 uv) {
    float x = clamp(uv.x, -p_reach, p_head);
    float y = uv.y - chalkY(x);
    float pressure = 0.85 + 0.15 * sin(14.0 * x + PLAY * 19.0);
    float w = p_width * 0.5 * pressure;
    vec2 coord = uv + PLAY * vec2(0.63, 0.37);
    float grit = hash21(floor(coord * vec2(105.0, 136.0)));
    float stria = vnoise(vec2(13.0 * coord.x, 185.0 * y + PLAY * 31.0));
    float d = length(vec2(uv.x - x, y)) - w;
    if (p_flecks > 0.5) {
      vec2 cell = coord * 52.0;
      float pick = hash21(floor(cell));
      float speck = length(fract(cell) - vec2(0.5)) - (0.16 + 0.27 * grit);
      float spread = w * (1.0 + 2.2 * p_tooth);
      float show = step(0.68 + 0.3 * abs(d) / max(spread, 0.001), pick);
      return vec4(mix(c0, c1, pick), show * fillw(speck / 52.0, 0.012) * fillw(d - spread, 0.02));
    }
    float rough = (grit - 0.5) * 0.65 + (stria - 0.5) * 0.85;
    float edge = d - w * p_tooth * rough;
    float skip = step(p_tooth * 0.33, grit * 0.64 + stria * 0.36);
    vec3 body = mix(c0, c1, smoothstep(0.18, 0.82, stria + 0.36 * (grit - 0.5)));
    return vec4(body, fillw(edge, 0.045) * skip);
  }`,
});

export const slateChalk = defineShape({
  name: 'slate-chalk',
  about: 'A short chalk cylinder resting on its worn end, with a bright cut face.',
  params: { head: 0.71, slope: 0.055, bend: 0.013, size: 1, lift: 0, phase: 0 },
  glsl: `${hand}
  vec4 shape(vec2 uv) {
    if (p_size <= 0.001) return vec4(c0, 0.0);
    vec2 rel = uv - vec2(p_head, chalkY(p_head) + p_lift);
    float lean = 0.48 + 0.09 * sin(5.0 * p_head) - 0.26 * smoothstep(0.42, 0.74, p_head);
    vec2 axis = vec2(sin(lean), cos(lean));
    vec2 pt = vec2(dot(rel, vec2(axis.y, -axis.x)), dot(rel, axis)) / max(0.001, p_size);
    float side = abs(pt.x) - 0.052;
    float cap = length(vec2(pt.x, (pt.y - 0.29) * 2.1)) - 0.052;
    float base = 0.014 - pt.y + 0.34 * pt.x + 0.005 * sin(pt.x * 160.0);
    float d = min(max(max(side, base), pt.y - 0.29), cap);
    vec3 body = mix(c1 * 0.52, c0, 1.0 - smoothstep(-0.018, 0.031, pt.x));
    body = mix(body, mix(c1, c2, 0.6), fillw(cap, 0.035));
    return vec4(inked(body, d * 2.5), fillw(d * p_size, 0.05));
  }`,
});
