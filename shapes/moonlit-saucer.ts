import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };

/** Builds a turned hollow 3D porcelain saucer resting on z = 0, matching teaSaucer's oval projection and cup well. */
export function buildSaucerSolid(well: number, depth: number, segments = 24): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const yScale = depth * 0.82;
  const yShift = 0.12 * depth;
  const wellR = Math.max(0.28, Math.min(0.62, well));
  const profile: readonly (readonly [number, number])[] = [
    [0.42, 0.0],
    [0.44, 0.055],
    [0.7, 0.12],
    [0.91, 0.24],
    [0.88, 0.265],
    [0.62, 0.19],
    [wellR * 0.94, 0.115],
  ];
  const m = profile.length;
  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let j = 0; j < m; j++) {
      const [r, z] = profile[j]!;
      positions.push(r * c, yShift + r * s * yScale, z);
    }
  }
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    for (let j = 0; j < m - 1; j++) {
      const a0 = i * m + j;
      const a1 = k * m + j;
      const b1 = k * m + j + 1;
      const b0 = i * m + j + 1;
      indices.push(a0, a1, b1, a0, b1, b0);
    }
  }
  const botCenter = positions.length / 3;
  positions.push(0, yShift, 0);
  const topCenter = botCenter + 1;
  positions.push(0, yShift, 0.115);
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    indices.push(botCenter, k * m, i * m);
    indices.push(topCenter, i * m + (m - 1), k * m + (m - 1));
  }
  return { kind: 'custom', positions, indices };
}

// The height offset between the lip, cup well and foot gives the china its shallow profile.
export const teaSaucer = defineShape({
  name: 'tea-saucer',
  about: 'A glazed saucer with a recessed cup well and a painted scallop border.',
  params: { well: 0.42, petals: 16 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x, (uv.y - 0.12) / 0.82);
    float r = length(q);
    float foot = length(vec2(uv.x, (uv.y + 0.68) * 2.55)) - 0.41;
    float belly = length(vec2(uv.x, (uv.y + 0.016) / 0.82)) - 0.895;
    float edge = min(r - 0.94, min(belly, foot));
    float turn = atan(q.y, q.x + 0.00001);
    float band = 0.812 + 0.029 * cos(turn * p_petals);
    float seat = length(q + vec2(0.0, 0.065)) - p_well;
    float shine = smoothstep(-0.85, 0.65, q.y - q.x * 0.6);
    vec3 under = c0 * (0.3 + 0.38 * shine);
    under = mix(under, c1 * 0.55, stroke(belly + 0.047, 0.018));
    vec3 glaze = mix(c0, c1, 0.14 + 0.44 * shine) * (0.53 + 0.36 * smoothstep(0.54, 0.89, r));
    glaze = mix(glaze, c0 * 0.38, fillw(seat, 0.28));
    glaze = mix(glaze, c1, stroke(seat, 0.035));
    glaze = mix(glaze, c2, stroke(r - band, 0.037));
    glaze = mix(glaze, c2, stroke(r - 0.902, 0.051));
    vec3 china = mix(under, glaze, fillw(r - 0.94, 0.25));
    return vec4(inked(china, edge * 2.2), fillw(edge, 0.28));
  }`,
});

export const lunarPool = defineShape({
  name: 'saucer-lunar-pool',
  about: 'An oblique pool of light that follows the dip inside the saucer.',
  params: { reach: 0.5, well: 0.42, slant: 0.22, offset: 0.0, softness: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x, (uv.y - 0.12) / 0.82);
    float rim = length(q) - 0.88;
    float seat = length(q + vec2(0.0, 0.065)) - p_well;
    float slope = smoothstep(-0.06, 0.12, seat);
    float x = q.x - p_offset - q.y * p_slant + 0.044 * slope;
    float d = length(vec2(x, (q.y - 0.035) * p_reach * 1.24)) - p_reach;
    float shade = smoothstep(-p_softness * 2.5, 0.035, d);
    vec3 lit = mix(c0, c1, 0.37 + 0.38 * shade + 0.14 * slope);
    lit = mix(lit, c2, stroke(seat, 0.033) * 0.78);
    lit = mix(lit, c0, stroke(rim + 0.045, 0.046));
    float light = EDGE > 0.2 ? 1.0 - smoothstep(-p_softness, p_softness, d) : fillw(d, 0.3);
    return vec4(lit, light * fillw(rim, 0.2));
  }`,
});

export const chinaGlints = defineShape({
  name: 'saucer-china-glints',
  about: 'A crescent reflection on the glaze and two fine points of reflected light.',
  params: { reach: 0.5, offset: 0, gleam: 0.1, slant: 0.22, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x, (uv.y - 0.12) / 0.82);
    vec2 m = (q - vec2(p_offset, -0.032)) * vec2(1.0, 0.9);
    float radius = min(0.295, p_reach * 0.55);
    float crescent = max(length(m) - radius, radius * 0.94 - length(m - radius * vec2(0.38, 0.31)));
    float a = fillw(crescent, 0.12);
    float edge = min(0.69, p_reach * 0.78 + p_offset + p_slant * 0.24);
    vec2 g = abs(q - vec2(edge, 0.24));
    vec2 h = abs(q - vec2(-0.42 + p_offset, -0.68));
    float star = pow(sqrt(g.x) + sqrt(0.62 * g.y), 2.0) - p_gleam * (0.86 + p_phase * 0.25);
    float tip = pow(sqrt(h.x) + sqrt(0.74 * h.y), 2.0) - p_gleam * (0.57 - p_phase * 0.18);
    float sparkle = fillw(min(star, tip), 0.18);
    return vec4(mix(c0, c1, sparkle), max(a, sparkle));
  }`,
});
