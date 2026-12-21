import { defineShape } from '../core/define.ts';

export const lampDome = defineShape({
  name: 'lamp-shift-dome',
  about: 'A domed glass lens with a curved reflection and a luminous lower rim.',
  params: { shift: 0, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, max(uv.y - 0.04, 0.0));
  float d = max(length(q) - 0.63, -uv.y - 0.31);
  float r = length(uv - vec2(-0.1, 0.04));
  float t = smoothstep(0.0, 1.0, p_shift + uv.y * p_pulse * 0.36);
  vec3 cold = mix(c0, c2, 0.46 * EDGE);
  vec3 glass = mix(cold, c1, t);
  float rim = 1.0 - smoothstep(0.0, 0.13, -d);
  float shine = stroke(length(uv - vec2(0.0, 0.04)) - 0.46, 0.085)
    * smoothstep(0.10, 0.18, uv.y) * smoothstep(0.04, 0.14, -uv.x);
  float band = stroke(uv.y + 0.2, 0.045);
  vec3 col = glass * (1.1 - 0.49 * r + rim * 0.44);
  col += glass * (0.4 * p_pulse + 0.6 * band + shine * 1.4);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

export const lampMount = defineShape({
  name: 'lamp-shift-mount',
  about: 'A bevelled metal socket with a short post and foot.',
  params: { stem: 0.36 },
  glsl: `float mountBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b + 0.04;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 2.0 + 0.41);
  float collar = mountBox(q, vec2(0.74, 0.14));
  float post = mountBox(q + vec2(0.0, p_stem * 0.5), vec2(0.17, p_stem * 0.5));
  float taper = smoothstep(0.6, 1.1, p_stem);
  float footWidth = mix(0.52, clamp(0.16 + (q.y + p_stem) * 0.6, 0.04, 0.16), taper);
  float foot = mountBox(q + vec2(0.0, p_stem + 0.1), vec2(footWidth, 0.1));
  float d = min(collar, min(post, foot));
  float sheen = smoothstep(0.0, 0.18, 0.18 - abs(q.x + 0.1));
  vec3 metal = mix(c0, c1, sheen) * (0.34 + 0.22 * sheen);
  metal += c2 * stroke(q.y - 0.035, 0.075);
  metal += c1 * fillw(length(vec2(abs(q.x) - 0.59, q.y)) - 0.047, 0.05);
  return vec4(inked(metal, d), fillw(d, 0.16));
}`,
});

export const lampRays = defineShape({
  name: 'lamp-shift-rays',
  about: 'Short tapered rays and soft light behind a switching lamp.',
  params: { count: 9, phase: 0, shift: 0, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.x, uv.y + 0.00001);
  float sector = 6.2831853 / p_count;
  float angle = mod(a + p_phase + sector * 0.5, sector) - sector * 0.5;
  float w = abs(sin(angle)) * r;
  float reach = 0.73 + 0.21 * p_pulse;
  float d = max(w - (0.032 + 0.09 * (reach - r)), max(0.50 - r, r - reach));
  float ray = fillw(d, 0.14) * smoothstep(-0.3, 0.0, uv.y);
  float glow = EDGE * halo(r, 0.84) * (0.58 + 0.4 * p_pulse);
  vec3 col = mix(mix(c0, c2, EDGE * 0.46), c1, p_shift);
  return vec4(col, max(ray, glow));
}`,
});

export interface LatheSolid {
  readonly kind: 'lathe';
  readonly profile: readonly (readonly [number, number])[];
  readonly segments: number;
}

/** Turned glass dome matching lampDome (cylindrical skirt from -0.31 to 0.04, then 0.63-radius hemisphere). */
export function buildLampDomeSolid(): LatheSolid {
  const profile: [number, number][] = [[0, -0.31], [0.63, -0.31], [0.63, 0.04]];
  const steps = 6;
  for (let i = 1; i <= steps; i += 1) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([Math.max(0, 0.63 * Math.cos(a)), 0.04 + 0.63 * Math.sin(a)]);
  }
  return { kind: 'lathe', profile, segments: 18 };
}

/** Turned metal mounting collar, post and tapered foot matching lampMount for a given stem length. */
export function buildLampMountSolid(stem: number): LatheSolid {
  const s = Math.max(0.18, stem);
  const t = Math.max(0, Math.min(1, (s - 0.6) / 0.5));
  const taper = t * t * (3 - 2 * t);
  const footR = 0.52 + (0.16 - 0.52) * taper;
  const footBottom = -s - 0.61;
  const footTop = -s - 0.41;
  const collarBottom = -0.55;
  const collarTop = -0.27;
  return {
    kind: 'lathe',
    profile: [
      [0, footBottom],
      [footR, footBottom],
      [footR, footTop],
      [0.17, footTop],
      [0.17, collarBottom],
      [0.74, collarBottom],
      [0.74, collarTop],
      [0, collarTop],
    ],
    segments: 14,
  };
}
