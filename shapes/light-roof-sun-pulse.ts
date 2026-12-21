import { defineShape } from '../core/define.ts';

// Shear away the pitch of the ridge, then measure distance down the roof in courses.
export const foldedRoof = defineShape({
  name: 'folded-sun-roof',
  about: 'A standing-seam roof with a vented front gable, capped chimney and rolled eaves.',
  params: { pitch: 0.56, bays: 8 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y - 0.19 * uv.x;
  float t = -h / p_pitch;
  float x = uv.x - 0.4 * t;
  float panel = max(abs(x) - 0.51, max(h, -p_pitch - h));
  float dx = uv.x + 0.51;
  float left = -0.37 * dx / 0.4 + h;
  float right = h + p_pitch * dx / 0.4;
  float foot = -0.5 * (p_pitch + 0.37) + (0.37 - p_pitch) * dx / 0.8 - h;
  float endWall = max(max(left, right - 0.028), foot);
  float stack = max(abs(uv.x - 0.342) - 0.074, max(h - 0.255, -h - 0.08));
  float cap = max(abs(uv.x - 0.342) - 0.097, abs(h - 0.264) - 0.032);
  float chimney = min(stack, cap);
  vec3 brick = mix(c0 * 0.52, c1 * 0.86, step(0.317, uv.x));
  brick = mix(brick, c2, step(-0.012, h - 0.281));
  vec3 face = mix(c0, c1, 0.18) * 0.52;
  float vent = length(vec2(dx, h + 0.30 * (p_pitch + 0.37)));
  face = mix(face, c2, stroke(vent - 0.078, 0.014));
  face = mix(face, c0 * 0.22, fillw(vent - 0.063, 0.1));
  float verge = max(left, right);
  face = mix(face, c1, smoothstep(-0.086, -0.067, verge));
  face = mix(face, c2, smoothstep(-0.041, -0.022, verge));
  vec3 rgb = mix(brick, face, fillw(endWall, 0.12));
  float cell = fract((x + 0.51) * p_bays / 1.02);
  float rib = min(cell, 1.0 - cell);
  vec3 metal = mix(c0, c1, 0.2 + 0.38 * (1.0 - t) + 0.13 * cell);
  metal *= 0.62 + 0.22 * smoothstep(0.02, 0.37, rib);
  metal = mix(metal, c2, 0.65 * (1.0 - smoothstep(0.025, 0.105, cell)));
  metal = mix(metal, c0 * 0.41, smoothstep(0.92, 0.95, t));
  metal = mix(metal, c1, stroke(h + p_pitch * 0.915, 0.014));
  rgb = mix(rgb, metal, fillw(panel, 0.14));
  float ridge = max(abs(uv.x) - 0.529, abs(h) - 0.027);
  rgb = mix(rgb, mix(c1, c2, step(0.0, h)), fillw(ridge, 0.065));
  float d = min(min(panel, endWall), min(ridge, chimney));
  return vec4(inked(rgb, d * 2.9), fillw(d, 0.18));
}`,
});

export const seamLight = defineShape({
  name: 'sunlit-roof-seams',
  about: 'A reflection that spreads along the ridge and trickles down individual raised folds.',
  params: { pitch: 0.56, bays: 8, focus: 0, spread: 0.36, depth: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y - 0.19 * uv.x;
  float t = -h / p_pitch;
  float x = uv.x - 0.4 * t;
  float bay = (x + 0.51) * p_bays / 1.02;
  float seam = floor(bay + 0.5);
  float axis = seam * 1.02 / p_bays - 0.51;
  float falloff = max(0.0, 1.0 - abs(axis - p_focus) / p_spread);
  float reach = p_depth * falloff * (0.74 + 0.26 * sin(2.7 * seam + PLAY * 6.28));
  float line = abs(x - axis) - (0.012 + 0.031 * falloff) * (1.0 - t);
  float d = max(max(line, h), max((-t + 0.045) * p_pitch, (t - reach) * p_pitch));
  float rail = abs(uv.x - p_focus) / p_spread;
  float edge = max(abs(h - 0.005) - 0.033 * (1.0 - rail * rail), (rail - 1.0) * p_spread);
  float mask = min(edge, max(d, 0.012 - reach));
  vec3 rgb = mix(c0, c1, clamp(falloff + 0.5 - t, 0.0, 1.0));
  rgb = mix(rgb, c2, fillw(edge, 0.07));
  return vec4(rgb, fillw(mask, 0.055));
}`,
});

export const roofFlare = defineShape({
  name: 'roof-diffraction',
  about: 'A pin of reflected sunlight with unequal crossed rays and a soft aureole.',
  params: { waist: 0.072, cross: 0.64 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(q);
  vec2 a = abs(vec2(uv.x + uv.y, uv.y - uv.x)) * 0.7071;
  float blade = min(q.y + p_waist * q.x / 0.9, q.x + p_waist * q.y / p_cross) - p_waist;
  float star = min(a.x + 0.16 * a.y, a.y + 0.12 * a.x) - 0.62 * p_waist;
  float d = min(min(blade, star), r - 1.8 * p_waist);
  float light = halo(r, 0.45) * 0.72 + halo(r, 0.2) * 0.28;
  float rays = fillw(d, 0.09);
  vec3 tint = mix(c0, c1, smoothstep(0.0, 0.62, r));
  vec3 rgb = mix(tint, c2, max(1.0 - smoothstep(0.1, 0.32, r), rays * 0.74));
  return vec4(rgb, max(rays, EDGE * light));
}`,
});
