import { defineShape } from '../core/define.ts';

type PlateSolid = {
  readonly kind: 'extrude';
  readonly outline: readonly [number, number][];
  readonly depth: number;
  readonly bevel: number;
};

/** Beveled chamfered steel slab tucked right behind dewSteel. Outline is [right, up]. */
export function buildSteelPlateSolid(): PlateSolid {
  const s = 0.95;
  return {
    kind: 'extrude',
    outline: [
      [-0.81 * s, -0.65 * s],
      [0.81 * s, -0.65 * s],
      [0.94 * s, -0.52 * s],
      [0.94 * s, 0.52 * s],
      [0.81 * s, 0.65 * s],
      [-0.81 * s, 0.65 * s],
      [-0.94 * s, 0.52 * s],
      [-0.94 * s, -0.52 * s],
    ],
    depth: 0.16,
    bevel: 0.02,
  };
}

export const dewSteel = defineShape({
  name: 'dew-steel',
  about: 'A brushed plate with clipped corners, a rolled lip and two inset fasteners.',
  params: { tilt: 0.3, grain: 1, drift: 0, enamel: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d = max(max(a.x - 0.94, a.y - 0.65), (a.x + a.y - 1.46) * 0.707);
  float lane = uv.x + p_tilt * uv.y + p_drift;
  float satin = 0.5 + 0.5 * cos(8.0 * lane + 0.35);
  float line = vnoise(vec2(uv.x * 3.0 + PLAY, uv.y * 149.0 + 32.0));
  float polish = smoothstep(0.68, 0.99, satin);
  float shade = smoothstep(0.03, 0.63, satin + (line - 0.5) * p_grain * 0.17);
  float band = smoothstep(0.52, 0.99, satin);
  if (EDGE < 0.2) { shade = floor(4.0 * shade) / 4.0; band = floor(4.0 * band) / 4.0; }
  vec3 metal = mix(mix(c0, c1, shade), c2, band);
  metal = mix(metal, vec3(dot(metal, vec3(0.33333))), 0.57 * (1.0 - p_enamel));
  float sheen = 0.43 + 0.11 * uv.y + 0.32 * polish;
  metal *= mix(sheen, 0.92 + 0.12 * polish - 0.13 * shade, p_enamel) + (line - 0.5) * p_grain * 0.19;
  float lip = fillw(-d - 0.046, 0.05);
  metal = mix(metal, mix(c0 * 0.34, c2, 0.17 + 0.15 * sign(uv.y) + 0.4 * polish), lip);
  metal *= 1.0 - 0.54 * stroke(d + 0.061, 0.012);
  vec2 bolt = a - vec2(0.79, 0.51);
  float rim = length(bolt) - 0.045;
  vec3 cap = mix(c0 * 0.25, c2 * 0.86, smoothstep(-0.04, 0.04, bolt.y * sign(uv.y)));
  cap *= 1.0 - 0.8 * fillw(abs(bolt.x + bolt.y * 0.56) - 0.008, 0.02);
  metal = mix(metal, cap, fillw(rim, 0.05));
  metal *= 1.0 - 0.7 * stroke(rim, 0.012);
  return vec4(inked(metal, d), fillw(d, 0.15));
}`,
});

const beadParams = {
  x0: 0, y0: 0, r0: 0.2, x1: 0, y1: 0, r1: 0, x2: 0, y2: 0, r2: 0, x3: 0, y3: 0, r3: 0,
  squash: 0.9, calm: 0, linger: 0.1, reach: 0.69,
};

// Work in coordinates of the nearest lens, measured in that lens's own radii.
const nearest = `
  vec3 site = vec3(p_x0, p_y0, p_r0);
  float best = length(uv - site.xy) / max(0.00001, site.z);
  for (int i = 1; i < 4; i++) {
    vec3 other = i == 1 ? vec3(p_x1, p_y1, p_r1) : (i == 2 ? vec3(p_x2, p_y2, p_r2) : vec3(p_x3, p_y3, p_r3));
    float dist = length(uv - other.xy) / max(0.00001, other.z);
    if (other.z > 0.0 && dist < best) { site = other; best = dist; }
  }
  if (site.z < 0.0001 || best > 2.1) return vec4(0.0);
  vec2 local = (uv - site.xy) / site.z;
  float phase = U + dot(site.xy, vec2(0.76, 1.37)) + 0.075;
  float roll = mix(0.13, 0.023, p_calm) * sin(6.2831853 * phase);
  float wave = 0.5 + 0.5 * cos(6.2831853 * phase);
  float gleam = mix(pow(wave, 1.0 / p_linger), 0.4 + 0.1 * wave, p_calm);
  float lean = site.x * 0.17;
`;

export const dewLens = defineShape({
  name: 'dew-lens',
  about: 'Water lenses with dark contact crescents, reflected horizons and pools of focused light.',
  params: beadParams,
  glsl: `vec4 shape(vec2 uv) {
  ${nearest}
  vec2 q = vec2(local.x + local.y * lean, local.y / p_squash);
  float r = length(q);
  float d = r - 0.72 + 0.05 * q.y * q.x;
  float shadowD = length(q - vec2(0.093, -0.136)) - 0.75;
  float h = q.y + q.x * 0.28 + 0.42 * q.x * q.x - roll;
  float sky = smoothstep(0.07, 0.49, h);
  float pool = 1.0 - smoothstep(0.04, 0.51, length((q - vec2(0.17,-0.36)) * vec2(0.81,1.4)));
  float bright = smoothstep(0.51, 0.68, r) * (0.5 - q.y * 0.63);
  if (EDGE < 0.2) {
    sky = step(0.45, sky);
    pool = step(0.28, pool);
  }
  vec3 glass = mix(c0 * 0.35, c1, 0.16 + 0.54 * sky + 0.72 * pool);
  vec3 reflection = max(c2, c1 * 1.72);
  glass = mix(glass, reflection, min(0.95, 0.21 * sky + 0.73 * pool + bright));
  vec2 spot = q - vec2(-0.29 + roll, 0.38);
  float lens = length(vec2(spot.x - 0.5 * spot.y, spot.y * 1.55)) - (0.17 + 0.07 * gleam);
  float dotD = length(spot - vec2(0.29,0.11)) - 0.063;
  glass = mix(glass, reflection, fillw(min(lens, dotD), 0.18));
  glass *= 1.0 - 0.56 * smoothstep(0.67, 0.72, r);
  vec3 rgb = mix(c0 * 0.16, inked(glass, d), fillw(d, 0.24));
  return vec4(rgb, max(fillw(d, 0.24), fillw(shadowD, 0.48)));
}`,
});

export const dewStar = defineShape({
  name: 'dew-star',
  about: 'Point reflections opening into long tapered needles at a water bead’s shoulder.',
  params: beadParams,
  glsl: `vec4 shape(vec2 uv) {
  ${nearest}
  vec2 q = (local - vec2(roll - 0.29 - lean * p_squash * 0.38, 0.38 * p_squash)) / 2.18;
  vec2 a = abs(vec2(q.x + 0.23 * q.y, q.y - 0.23 * q.x));
  float l = p_reach * gleam;
  float d = min(max(a.x - l, a.y - 0.075 * gleam + a.x * 0.094),
                max(a.y - l * 0.79, a.x - 0.075 * gleam + a.y * 0.115));
  d = min(d, (a.x + a.y - 0.22 * gleam) * 0.707);
  float radius = length(q);
  float shine = EDGE * 0.57 * halo(radius, 0.38) * gleam;
  vec3 ray = mix(c0 * 1.64, max(c1, c0 * 1.95), 1.0 - smoothstep(0.04, 0.45, radius));
  ray = mix(ray, max(ray, c2 * 1.8), 1.0 - smoothstep(0.09, 0.24, radius));
  return vec4(ray, max(shine, fillw(d, 0.08) * smoothstep(0.0, 0.16, gleam)));
}`,
});
