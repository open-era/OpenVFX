import { defineShape } from '../core/define.ts';

export const pedestalShade = defineShape({
  name: 'pedestal-shade',
  about: 'A shallow pool of occlusion under a stone plinth.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.86;
  return vec4(mix(c0,c1,0.24) * 0.23, fillw(d,0.32));
}`,
});

export const galleryStone = defineShape({
  name: 'gallery-stone',
  about: 'Raking light across pitched ashlar, with recessed joints and chipped arrises.',
  params: { rows: 6, grain: 1, aim: 0, aperture: 1, face: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_aim, 0.02);
  float pool = length(q * vec2(0.77, 0.87));
  float course = (uv.y + 0.8) * p_rows / 1.65;
  float row = floor(course);
  vec2 bond = vec2(uv.x * p_rows / 3.72 + 0.45 * mod(row, 2.0) + p_grain, course);
  vec2 id = floor(bond);
  vec2 stone = fract(bond) - 0.5;
  float fleck = hash21(id + p_grain);
  float grit = vnoise(uv * 33.0 + p_grain);
  vec2 edge = (abs(stone) - 0.48) * vec2(2.25, 1.0);
  float seam = length(max(edge + 0.055, 0.0)) - 0.055 + min(max(edge.x,edge.y) + 0.055, 0.0);
  seam += (grit - 0.5) * 0.047;
  float frame = max(abs(uv.x) - 0.975, abs(uv.y - 0.025) - 0.84);
  float limit = max(frame, pool - p_aperture + (grit - 0.5) * 0.015);
  float light = 1.0 - smoothstep(0.14, 1.03, pool);
  vec3 rgb = mix(c1, c0, 0.18 + light * 0.54);
  if (p_face < 0.5) return vec4(rgb * 0.44, fillw(limit, 0.24));
  vec3 stoneColor = mix(rgb, c2, 0.12 + 0.25 * light + 0.17 * fleck);
  float bevel = smoothstep(-0.075, -0.012, seam) * (edge.x > edge.y ? -stone.x : stone.y);
  float tone = 0.67 + 0.24 * light + 0.13 * fleck + 0.09 * grit + bevel * 0.54;
  return vec4(inked(stoneColor * tone, limit * 3.0), fillw(max(limit, seam / p_rows), 0.095));
}`,
});

export const sentinelCast = defineShape({
  name: 'sentinel-cast',
  about: 'A carved guardian and the projection of its stepped base, plume, spear and round shield.',
  params: { rayX: 1, rayY: 1, breadth: 1, shield: 0.13, softness: 0.025, carving: 0, fringe: 0, aim: 0, aperture: 1 },
  glsl: `float slab(vec2 p, vec2 centre, vec2 halfSize) {
  vec2 d = abs(p - centre) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float rod(vec2 p, vec2 a, vec2 b, float radius) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p-a, ab) / dot(ab, ab), 0.0, 1.0)) - radius;
}
// A wall sample follows the light ray back to each depth of the relief.
// The plinth rests against the wall; higher carvings stand farther forward.
vec2 relief(vec2 wall, vec2 ray, float depth) {
  float foot = 0.035;
  float slope = 0.44 + (depth - foot) * 1.65;
  float knee = 0.6;
  float y = (wall.y - ray.y * foot) / (1.0 + slope * ray.y);
  float z = foot + slope * min(y, knee) + 0.32 * max(0.0, (wall.y - knee - ray.y*(foot + slope*knee)) / (1.0 + ray.y*0.32));
  return (wall - ray * z) / vec2(p_breadth, 1.0);
}
vec4 shape(vec2 uv) {
  vec2 wall = uv + vec2(0.52, 0.72);
  vec2 ray = vec2(p_rayX, p_rayY) * (1.0 - p_carving);
  vec2 p = relief(wall, ray, 0.135);
  vec2 pole = relief(wall, ray, 0.144);
  vec2 boss = relief(wall, ray, 0.176) - vec2(-0.132, 0.526);
  float base = min(slab(p, vec2(0.0,0.025), vec2(0.234,0.025)), slab(p, vec2(0.0,0.089), vec2(0.173,0.06)));
  base = min(base, slab(p, vec2(0.0,0.155), vec2(0.206,0.021)));
  float skirt = slab(p, vec2(-0.012,0.327), vec2(0.147 - 0.34 * (p.y - 0.17),0.155));
  float chest = slab(p, vec2(0.0,0.54), vec2(0.077 + 0.27 * (p.y-0.47),0.075)) - 0.019;
  float arm = min(rod(p, vec2(0.077,0.59), vec2(0.14,0.50), 0.037), rod(p, vec2(0.14,0.50), vec2(0.201,0.571), 0.028));
  float mask = min(slab(p, vec2(0.01,0.675), vec2(0.047,0.059)), length(p - vec2(0.0,0.738)) - 0.079);
  mask = min(mask, slab(p, vec2(0.037,0.745), vec2(0.071,0.013)));
  vec2 crest = p - vec2(-0.06,0.74);
  float plume = max(abs(length(crest) - 0.119) - 0.03, max(-crest.y-0.017, crest.x-0.096));
  float spear = min(slab(pole, vec2(0.204,0.518), vec2(max(0.012, PIXEL*0.53),0.349)),
    (abs(pole.x-0.204) + 0.52*abs(pole.y-0.867) - 0.039) * 0.89);
  float shield = length(boss) - p_shield;
  float d = min(min(min(base, skirt), min(chest, arm)), min(min(mask, plume), min(spear, shield)));
  if (p_carving < 0.5) {
    float frame = max(abs(uv.x)-0.975, abs(uv.y-0.025)-0.84);
    float pool = length((uv-vec2(p_aim,0.02))*vec2(0.77,0.87));
    float wallMask = fillw(max(frame, pool - p_aperture), 0.1);
    float blur = p_softness * (0.45 + max(p.y,0.0));
    float rim = (1.0 - smoothstep(-blur, blur, d));
    vec3 shade = mix(c1, c0, 0.26 + 0.25 * p.y);
    if (p_fringe > 0.5) return vec4(shade * 0.47, wallMask * mix(fillw(d - blur*0.55,0.1), rim, EDGE) * (1.0 - 0.45*EDGE));
    return vec4(mix(shade, c2, 0.12) * 0.16, wallMask * mix(fillw(d,0.06), rim, EDGE));
  }
  float key = clamp(0.5 - 3.2*p.x,0.0,1.0);
  float detail = 0.0;
  if (base <= 0.0) {
    key = 0.23 + 0.42 * step(0.14,p.y) + 0.26 * step(p.y,0.05);
    detail = 1.0 - smoothstep(0.002,0.009,abs(slab(p,vec2(0.0,0.092),vec2(0.118,0.027))));
  } else if (skirt <= 0.0) {
    key *= 0.45 + 0.55 * fract((p.x + 0.012) * (11.0 + 22.0*p.y));
  } else if (mask <= 0.0) {
    key = p.y > 0.733 ? 0.84 - p.x*3.0 : 0.08;
    detail = step(0.732,p.y)*step(p.y,0.755);
  } else if (spear <= 0.0) {
    key = 0.84;
  }
  if (shield <= 0.0) {
    float r = length(boss) / p_shield;
    key = 0.4 - boss.x*2.5 + boss.y*2.1;
    detail = max(1.0-smoothstep(0.18,0.26,r), 1.0-smoothstep(0.036,0.076,abs(r-0.81)));
  }
  vec3 rgb = mix(c1*0.38, c0, clamp(key,0.0,1.0));
  return vec4(inked(mix(rgb,c2,detail),d*5.0),fillw(d,0.055));
}`,
});
