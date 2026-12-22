import { defineShape } from '../core/define.ts';

type FlankSolid = {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
  readonly normals: readonly number[];
};

/** Closed bulging flank dome sitting behind the upright scaled skin patch. Local axes are [right, away, up]. */
export function buildFlankSolid(girth: number): FlankSolid {
  const rings = 6;
  const segs = 28;
  const scale = 0.74;
  const frontAway = 0.03;
  const backDepth = 0.54 * girth;
  const centerUp = 0.09 * girth;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    const id = positions.length / 3;
    const len = Math.hypot(nx, ny, nz) || 1;
    positions.push(x, y, z);
    normals.push(nx / len, ny / len, nz / len);
    return id;
  };

  // Back dome apex (+away).
  const backApex = pushVert(0, frontAway + backDepth, centerUp, 0, 1, 0);
  const backRings: number[][] = [];
  const rimPts: [number, number][] = [];

  for (let k = 1; k <= rings; k += 1) {
    const t = k / rings;
    const awayZ = Math.sqrt(Math.max(0, 1 - t * t));
    const ring: number[] = [];
    for (let j = 0; j < segs; j += 1) {
      const a = (j / segs) * Math.PI * 2;
      const px = Math.cos(a) * t;
      const py = Math.sin(a) * t;
      const hx = px * scale;
      const hy = (py * scale) / (1.21 + hx * 0.18);
      const ux = hx;
      const uz = (hy + 0.09 - 0.25 * hx * hx + 0.075 * hx) * girth;
      if (k === rings) rimPts.push([ux, uz]);
      ring.push(pushVert(
        ux,
        frontAway + backDepth * awayZ,
        uz,
        px / scale,
        awayZ / Math.max(0.05, backDepth),
        py / Math.max(0.05, scale * girth),
      ));
    }
    backRings.push(ring);
  }

  // Back dome triangles (CCW looking from +away).
  const firstRing = backRings[0]!;
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(backApex, firstRing[jn]!, firstRing[j]!);
  }
  for (let k = 0; k < rings - 1; k += 1) {
    const r0 = backRings[k]!;
    const r1 = backRings[k + 1]!;
    for (let j = 0; j < segs; j += 1) {
      const jn = (j + 1) % segs;
      indices.push(r0[j]!, r1[jn]!, r1[j]!);
      indices.push(r0[j]!, r0[jn]!, r1[jn]!);
    }
  }

  // Flat front cap (-away) flush behind the upright camouflageSkin layers.
  const frontCenter = pushVert(0, frontAway, centerUp, 0, -1, 0);
  const frontRing = rimPts.map(([ux, uz]) => pushVert(ux, frontAway, uz, 0, -1, 0));
  for (let j = 0; j < segs; j += 1) {
    const jn = (j + 1) % segs;
    indices.push(frontCenter, frontRing[j]!, frontRing[jn]!);
  }

  return { kind: 'custom', positions, indices, normals };
}

/** Three aligned passes: mottled hide, pigment sockets and the pale tissue they expose. */
export const camouflageSkin = defineShape({
  name: 'camouflage-skin',
  about: 'An arched patch of pebbled hide with irregular, independently contracting pigment cells.',
  params: { layer: 0, seed: 0, cells: 4, opening: 0.3, blotches: 3, pulses: 4, depth: 1, calm: 0, pearl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float turn = 6.2831853 * U;
  vec2 q = vec2(uv.x, uv.y - 0.09 + 0.25 * uv.x * uv.x - 0.075 * uv.x);
  vec2 key = vec2(p_seed * 21.0, p_seed * 13.0);
  vec2 n = vec2(vnoise(q * 3.6 + key), vnoise(q * 4.1 - key)) - 0.5;
  vec2 hide = q + 0.105 * n;
  float edge = length(hide * vec2(1.0, 1.21 + q.x * 0.18)) - 0.859;
  edge += 0.058 * (vnoise(q * 11.0 + key) - 0.5);
  if (p_layer < 0.5) {
    vec2 coord = (hide + n * 0.16) * p_blotches + key;
    float cloud = 0.72 * vnoise(coord) + 0.28 * vnoise(coord * 2.7);
    float band = smoothstep(0.37, 0.43, cloud);
    float island = smoothstep(0.56, 0.62, cloud);
    vec3 pigment = mix(mix(c0, c1, band), c2, island);
    // Staggered overlapping scales, lit on their upper lips.
    vec2 scale = vec2(q.x, q.y * 0.82) * 13.0 + n * 0.63;
    scale.x += 0.5 * mod(floor(scale.y), 2.0);
    vec2 chip = fract(scale) - 0.5;
    float seam = abs(chip.y + 0.46 - chip.x * chip.x * 0.75);
    float lip = 1.0 - smoothstep(0.03, 0.15, seam);
    float grain = hash21(floor(scale) + key);
    float arch = 1.0 - smoothstep(0.05, 0.91, abs(q.y - 0.15));
    float shade = 0.38 + 0.35 * arch + 0.15 * grain - 0.23 * lip;
    shade *= 1.0 - 0.42 * smoothstep(-0.19, 0.0, edge);
    return vec4(inked(pigment * shade, edge), fillw(edge, 0.22));
  }
  // Bend the rows with the flank. Each spot keeps its own centre, phase and beat over the seam.
  vec2 grid = (q + n * 0.13) * vec2(1.0, 0.82) * p_cells + key;
  grid.x += 0.5 * mod(floor(grid.y), 2.0);
  vec2 id = floor(grid);
  float a = hash21(id + 2.5);
  float b = hash21(id - 4.9);
  vec2 local = fract(grid) - 0.5 - (vec2(a,b) - 0.5) * 0.15;
  local.x += local.y * (b - 0.5) * 0.32;
  float phase = 6.2831853 * (a + q.x * 0.16);
  float beat = mix(p_pulses + floor(b * 2.9) - 1.0, 1.0, p_calm);
  float pulse = 0.5 + 0.5 * cos(beat * turn + phase + 0.48 * sin(turn * 2.0 + b * 6.28));
  float openCell = mix(0.66, smoothstep(0.16, 0.95, pulse), p_depth);
  float radius = p_opening * (0.81 + 0.19 * b) * smoothstep(0.055, 0.2, -edge);
  float r = length(local * vec2(1.04, 1.17));
  float cover = max(edge + 0.028, (r - radius * (0.78 + openCell * 0.36)) / p_cells);
  if (p_layer < 1.5) {
    vec3 socket = mix(c0 * 0.34, c1, smoothstep(0.58, 1.0, r / max(radius, 0.001)) * 0.66);
    return vec4(inked(socket, cover * 3.5), fillw(cover, 0.055));
  }
  float pore = radius * (0.12 + 0.9 * openCell);
  float d = max(edge + 0.04, (r - pore) / p_cells);
  float centre = 1.0 - smoothstep(0.3, 1.0, r / max(pore, 0.001));
  vec3 pearl = mix(c1, c0, 0.38 + 0.46 * centre);
  float peak = max(pearl.r, max(pearl.g, pearl.b));
  vec3 nacre = mix(pearl, vec3(peak), 0.38 + 0.51 * centre) / max(peak, 0.08);
  pearl = mix(pearl, nacre, p_pearl);
  return vec4(pearl * (0.72 + 0.28 * openCell), fillw(d, 0.052));
}`,
});
