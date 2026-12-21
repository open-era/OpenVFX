import { defineShape } from '../core/index.ts';

// Shapes for weather.windblown-ash: the fresh concrete slab and the windblown ash coating that settles on it.

export const freshConcrete = defineShape({
  name: 'fresh-concrete',
  about: 'A trowelled slab of fresh concrete with damp patches, wet sheen, a pour joint and aggregate grit.',
  params: { wet: 0.65, grit: 0.6, joint: 0.55, dissolve: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 b = SIZE * 0.95;
  float r = min(SIZE.x, SIZE.y) * 0.1;
  vec2 dd = abs(q) - (b - vec2(r));
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - r;
  float n = fbm(q * 2.1 + vec2(PLAY * 9.0, PLAY * 4.0));
  // the surface breaks up from the downwind edge as the gust leaves
  float cut = -1.45 + p_dissolve * (3.2 + 0.6 * q.x) - p_dissolve * (n - 0.5) * 0.9;
  float edge = max(d, cut);
  // damp patches darkening parts of the fresh surface
  float blotch = fbm(q * vec2(0.85, 1.35) + vec2(PLAY * 5.0, 2.0));
  vec3 col = mix(c0, c1, smoothstep(0.42, 0.8, blotch) * 0.6);
  // trowel sweeps of wet sheen
  float swirl = fbm(vec2(q.x * 0.9 + 0.6 * sin(q.y * 1.9 + PLAY * 6.0), q.y * 2.8) + PLAY * 3.0);
  float sheen = smoothstep(0.5, 0.74, swirl) * p_wet;
  col = mix(col, c2, sheen * 0.5);
  // aggregate grit: dark pits and pale flecks
  vec2 g = floor(q * 31.0 + PLAY * 17.0);
  float pit = smoothstep(0.88, 0.98, hash21(g));
  float fleck = smoothstep(0.91, 0.99, hash21(g * 1.7 + 5.0));
  col = mix(col, c1, pit * p_grit * 0.4);
  col = mix(col, c2, fleck * p_grit * 0.45);
  // a pour joint running across the slab
  float gj = abs(q.x - SIZE.x * 0.16);
  float groove = (1.0 - smoothstep(0.0, 0.04, gj)) * p_joint;
  col = mix(col, c1, groove * 0.55);
  float lipHi = smoothstep(0.045, 0.07, gj) * (1.0 - smoothstep(0.07, 0.1, gj)) * p_joint;
  col = mix(col, c2, lipHi * 0.3);
  // bevelled edge just inside the rim
  float inside = -edge;
  float bevel = 1.0 - smoothstep(0.0, 0.12, inside);
  col = mix(col, c1, bevel * 0.4);
  float rimLine = smoothstep(0.025, 0.04, inside) * (1.0 - smoothstep(0.045, 0.07, inside));
  col = mix(col, c2, rimLine * 0.45);
  return vec4(inked(col, edge), fill(edge));
}`,
});

export const ashDrift = defineShape({
  name: 'ash-drift',
  about: 'Windblown ash settling in streaked, rippled bands across a flat slab, building from the upwind edge and scouring away again.',
  params: { front: 1, cover: 0.85, bands: 9, thick: 0.7, scour: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // the slab footprint the ash may lie on
  vec2 b = SIZE * 0.93;
  float r = min(SIZE.x, SIZE.y) * 0.1;
  vec2 dq = abs(q * SIZE) - (b - vec2(r));
  float dSlab = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - r;
  // long wind-aligned streaks and finer threads, stretched along x
  float fy = 1.05 + 0.1 * p_bands;
  float n1 = fbm(vec2(q.x * 0.55 + PLAY * 7.0, q.y * fy + 3.1));
  float n2 = fbm(vec2(q.x * 1.5 + PLAY * 11.0 + n1 * 0.35, q.y * fy * 2.4 + 1.3));
  float nn = clamp((n1 * 0.55 + n2 * 0.45 - 0.24) / 0.44, 0.0, 1.0);
  // transverse wind rows wavering across the slab, broken up along the wind
  float across = vnoise(vec2(q.x * 0.8 + PLAY * 9.0, q.y * 1.8 + 5.0));
  float band = 0.5 + 0.5 * sin((11.0 + 2.0 * p_bands) * q.y + n1 * 4.5 + n2 * 1.6 + PLAY * 6.283);
  band *= 0.55 + 0.45 * across;
  float ridge = clamp(n2 * 0.42 + band * 0.34 + nn * 0.24, 0.0, 1.0);
  float pat = clamp(n1 * 0.4 + band * 0.4 + n2 * 0.2, 0.0, 1.0);
  // the deposit front rolls from upwind (-x) to downwind (+x)
  float frontPos = mix(-1.45, 1.45, p_front);
  float reach = (frontPos - q.x) * 2.4 + (nn - 0.5) * 0.9;
  float thr = mix(0.72, 0.0, p_cover);
  float deposit = (pat - thr) * 2.8 + 0.12;
  float field = clamp(min(reach, deposit), -0.5, 1.5);
  // a gust scours the loose layer away from the downwind edge at the end
  float cut = (p_scour - 0.55) * 4.0 + 0.55 * q.x - (nn - 0.5) * 0.6;
  float d = max(-field, cut);
  float edge = max(d, dSlab);
  // deep troughs in c1, body in c0, lit crests in c2
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.68, ridge));
  col = mix(col, c2, smoothstep(0.58, 0.95, ridge) * (0.3 + 0.5 * p_thick));
  // scattered pale flakes and dark pockets
  float flake = hash21(floor(q * vec2(46.0, 34.0) + PLAY * 13.0));
  col = mix(col, c2, smoothstep(0.9, 0.99, flake) * 0.45);
  col = mix(col, c1, (1.0 - smoothstep(0.04, 0.12, flake)) * 0.3);
  return vec4(inked(col, edge), fill(edge));
}`,
});
