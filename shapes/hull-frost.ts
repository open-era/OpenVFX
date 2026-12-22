import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };

/** Builds a flared 3D wooden skiff hull resting on z = 0 with its bow at +0.62 and cut transom at -0.57. */
export function buildSkiffSolid(beam: number, stations = 10): CustomSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const height = 0.14;
  for (let i = 0; i < stations; i++) {
    const t = i / (stations - 1);
    const x = -0.57 + 1.19 * t;
    const keel = x / 0.62;
    const rt = Math.max(0.008, beam * (1 - 0.26 * keel - 0.74 * keel * keel));
    const rb = rt * 0.7;
    // CCW looking along +x: starboard-bottom, starboard-top, port-top, port-bottom.
    positions.push(
      x, rb, 0,
      x, rt, height,
      x, -rt, height,
      x, -rb, 0,
    );
  }
  for (let i = 0; i < stations - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      indices.push(a + j, a + n, b + n, a + j, b + n, b + j);
    }
  }
  // Stern transom cap (-x) and bow cap (+x).
  indices.push(0, 3, 2, 0, 2, 1);
  const bow = (stations - 1) * 4;
  indices.push(bow, bow + 1, bow + 2, bow, bow + 2, bow + 3);
  return { kind: 'custom', positions, indices };
}

// Both the gunwale and the ice use the same flared bow and cut transom.
const section = `
  float keel = uv.x / 0.62;
  float rail = p_beam * (1.0 - 0.26 * keel - 0.74 * keel * keel);
  float slope = p_beam * (0.26 + 1.48 * keel) / 0.62;
  float side = (abs(uv.y) - rail) / sqrt(1.0 + slope * slope);
  float hull = max(side, max(-0.57 - uv.x, uv.x - 0.62));`;

export const frostSkiff = defineShape({
  name: 'frost-skiff',
  about: 'An open boat seen from above, with a planked footwell, two seats and a coiled painter.',
  params: { beam: 0.23 },
  glsl: `vec4 shape(vec2 uv) {${section}
  vec3 wood = mix(c0, c1, 0.12 + 0.06 * floor(3.0 * abs(uv.y) / p_beam)) * 0.48;
  float seam = abs(fract(uv.y * 3.0 / p_beam + 0.5) - 0.5) * p_beam / 3.0;
  wood = mix(wood, c0, fillw(seam - 0.005, 0.04));
  float seat = abs(abs(uv.x + 0.095) - 0.215);
  wood = mix(wood, c0 * 0.62, fillw(seat - 0.06, 0.08));
  wood = mix(wood, c1, fillw(seat - 0.042, 0.08));
  wood = mix(wood, c2, fillw(abs(seat - 0.034) - 0.005, 0.025));
  wood = mix(wood, c1, fillw(0.305 - uv.x, 0.09));
  float coil = length(uv - vec2(0.374, 0.0));
  wood = mix(wood, c0, stroke(coil - 0.047, 0.018));
  wood = mix(wood, c2, stroke(coil - 0.046, 0.007));
  wood = mix(wood, c0, fillw(-hull - 0.047, 0.062));
  wood = mix(wood, c2, fillw(-hull - 0.025, 0.035));
  return vec4(inked(wood, hull * 3.7), fillw(hull, 0.13));
}`,
});

export const packIce = defineShape({
  name: 'skiff-pack-ice',
  about: 'A broken, faceted collar that freezes from the prow around both rails.',
  params: { beam: 0.23, rim: 0.14, front: 0, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {${section}
  vec2 q = uv * vec2(8.0, 10.0) + p_grain * 13.0;
  float turn = atan(abs(uv.y) + 0.001, uv.x * 0.52) / 3.141593;
  float jag = vnoise(q) + 0.48 * vnoise(q * 2.7);
  float reach = p_rim * (0.5 + 0.63 * jag);
  float bloom = clamp((p_front - turn) * 3.7 + 0.18 * (jag - 0.7), 0.0, 1.0);
  float d = max(-hull - 0.008, hull - reach * bloom);
  d = max(d, (turn - p_front) * 0.35);
  float facet = floor(4.0 * vnoise(floor(q) + step(1.0, fract(q.x) + fract(q.y)) * 0.37));
  vec3 plate = mix(c0, c1, 0.16 + 0.21 * facet);
  float tips = max(hull - reach * bloom + 0.018, (0.18 - bloom) * 0.08);
  plate = mix(plate, c2, fillw(-tips, 0.045));
  plate = mix(plate, c1, fillw(hull - 0.021, 0.04));
  return vec4(inked(plate, d * 6.0), fillw(d, 0.074));
}`,
});

export const iceNeedle = defineShape({
  name: 'skiff-ice-needle',
  about: 'A tapering fern of ice with three pairs of angled barbs growing behind its tip.',
  params: { growth: 0, weight: 0.07, fork: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(abs(uv.x), uv.y) * 1.25 + vec2(0.0, 0.93);
  float height = 1.78 * p_growth;
  float d = max(a.x - p_weight * (1.0 - 0.32 * a.y), max(-a.y, a.y - height));
  for (int i = 0; i < 3; i++) {
    float base = 0.28 + 0.415 * float(i);
    float reach = min(p_fork * (1.0 - 0.18 * float(i)), max(0.0, height - base) * 0.72);
    vec2 v = vec2(a.x, a.y - base);
    float branch = abs(v.y - v.x * 0.86) * 0.758 - p_weight * (0.79 - 0.72 * v.x);
    d = min(d, max(branch, v.x - reach));
  }
  vec3 tint = mix(c0, c1, smoothstep(0.0, 1.15, a.y));
  tint = mix(tint, c2, smoothstep(height - 0.55, height, a.y));
  return vec4(inked(tint, d * 3.0), fillw(d, 0.24));
}`,
});
