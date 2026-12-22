import { defineShape } from '../core/define.ts';

// Leave one short-axis radius beyond each hinge so wide leaves never clip.
// Distances across the semicircular ends are measured in units of the short axis.
export const ruleLeaf = defineShape({
  name: 'rule-leaf',
  about: 'A bevelled strip with rolled edges and a recessed channel along the foot.',
  params: { shade: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = max((abs(uv.x) - 1.0) * ASPECT + 1.0, 0.0);
  float d = length(vec2(x, uv.y)) - 0.82;
  float bevel = smoothstep(-0.18, -0.07, d);
  float groove = fillw(abs(uv.y + 0.45) - 0.20, 0.18);
  float grain = 0.08 * sin(uv.y * 18.0 + SEED * 6.28);
  vec3 face = mix(c0, c1, clamp(0.23 - 0.24 * uv.y + grain + p_shade, 0.0, 1.0));
  vec3 edge = mix(c1, c2, smoothstep(-0.1, 0.65, uv.y));
  vec3 rgb = mix(mix(face, c2, groove), edge, bevel);
  return vec4(inked(rgb, d), fillw(d, 0.22));
}`,
});

export const ruleCuts = defineShape({
  name: 'rule-cuts',
  about: 'Recessed full and half divisions with a bright cut lip and a diamond datum.',
  params: { divisions: 8, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float n = p_divisions;
  float span = ASPECT - 1.0;
  float index = floor(uv.x * ASPECT * n / (1.40 * span) + 0.5);
  float dx = uv.x * ASPECT - index * 1.40 * span / n;
  float major = 1.0 - step(0.5, mod(abs(index), 4.0));
  float halfMark = 1.0 - step(0.5, mod(abs(index), 2.0));
  float cut = (0.46 + halfMark * 0.24 + major * 0.2) * p_depth;
  float w = min(0.49 * span / n, max(0.092 + 0.025 * major, PIXEL * 0.51));
  float bar = max(abs(dx) - w, abs(uv.y - 0.71 + cut * 0.5) - cut * 0.5);
  float notch = (abs(uv.x * ASPECT) + abs(uv.y + 0.47)) * 0.71 - 0.13;
  float d = min(max(bar, abs(uv.x) * ASPECT - 0.77 * span), notch);
  vec3 metal = mix(c0 * 0.26, c1, smoothstep(0.55, 1.0, dx / w));
  return vec4(mix(metal, c2, step(notch, bar)), fillw(d, 0.055));
}`,
});

export const rulePin = defineShape({
  name: 'rule-pin',
  about: 'A countersunk hinge with a slotted head and a polished upper rim.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 head = uv * 1.42;
  float r = length(head);
  float d = (r - 0.86) / 1.42;
  float slot = max(abs(head.y) - 0.09, abs(head.x) - 0.38);
  vec3 rim = mix(c0, c2, smoothstep(-0.3, 0.8, uv.y));
  vec3 rgb = mix(rim, c1, fillw(r - 0.60, 0.14));
  rgb = mix(rgb, c0, fillw(slot, 0.1));
  return vec4(inked(rgb, d), fillw(d, 0.25));
}`,
});

export const ruleGlint = defineShape({
  name: 'rule-glint',
  about: 'An oblique twin reflection crossing a single metal leaf.',
  params: { travel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = max((abs(uv.x) - 1.0) * ASPECT + 1.0, 0.0);
  float d = length(vec2(x, uv.y)) - 0.72;
  float t = (uv.x - p_travel) * ASPECT - 0.38 * uv.y;
  float glint = min(abs(t) - 0.19, abs(t + 0.49) - 0.056);
  return vec4(mix(c0, c1, smoothstep(-0.5, 0.2, t)), fillw(max(glint, d), 0.12));
}`,
});

export type ScaleLeafSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };
export type ScalePinSolid = { kind: 'lathe'; profile: readonly [number, number][]; segments: number };

function stadiumRing(half: number, r: number, arc: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= arc; i++) {
    const a = -Math.PI * 0.5 + Math.PI * (i / arc);
    pts.push([half + r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let i = 0; i <= arc; i++) {
    const a = Math.PI * 0.5 + Math.PI * (i / arc);
    pts.push([-half + r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

/** Upright bevelled stadium leaf in the XY plane extruded along Z (for space: 'view'). */
export function ruleLeafSolid(length: number, breadth: number, depth: number): ScaleLeafSolid {
  const half = length * 0.5;
  const r = 0.82 * breadth;
  const bevel = 0.011;
  const innerR = Math.max(0.02, r - bevel);
  const hz = depth * 0.5;
  const bz = hz - bevel;
  const ringIn = stadiumRing(half, innerR, 6);
  const ringOut = stadiumRing(half, r, 6);
  const n = ringIn.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const frontIn = ringIn.map(([x, y]) => add(x, y, hz));
  const frontOut = ringOut.map(([x, y]) => add(x, y, bz));
  const backOut = ringOut.map(([x, y]) => add(x, y, -bz));
  const backIn = ringIn.map(([x, y]) => add(x, y, -hz));
  const fc = add(0, 0, hz);
  const bc = add(0, 0, -hz);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    // Front cap (+z), front bevel, side wall, back bevel, back cap (-z).
    indices.push(fc, frontIn[i]!, frontIn[k]!);
    indices.push(frontIn[i]!, frontOut[i]!, frontOut[k]!, frontIn[i]!, frontOut[k]!, frontIn[k]!);
    indices.push(frontOut[i]!, backOut[i]!, backOut[k]!, frontOut[i]!, backOut[k]!, frontOut[k]!);
    indices.push(backOut[i]!, backIn[i]!, backIn[k]!, backOut[i]!, backIn[k]!, backOut[k]!);
    indices.push(bc, backIn[k]!, backIn[i]!);
  }
  return { kind: 'custom', positions, indices };
}

/** Cylindrical bevelled rivet pin revolved around Z (for space: 'view'). */
export function rulePinSolid(radius: number, depth: number): ScalePinSolid {
  const h = depth * 0.5;
  const b = Math.min(0.01, radius * 0.25, h * 0.3);
  return {
    kind: 'lathe',
    segments: 12,
    profile: [[0, -h], [radius - b, -h], [radius, -h + b], [radius, h - b], [radius - b, h], [0, h]],
  };
}
