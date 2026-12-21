import { defineShape } from '../core/define.ts';

// The rock, the exposed melt and its faults share one relief map. Keeping the relief
// in play coordinates lets the pool illuminate exactly the same shelves on every beat.
export const asteroidBasin = defineShape({
  name: 'asteroid-basin',
  about: 'A fractured stone with a raised lip, a luminous basin and radiating seams.',
  params: { layer: 0, salt: 1, pit: 0.39, rough: 1, heat: 0.5, veins: 8, reach: 0.7, dip: 0.65, shelf: 0 },
  glsl: `float dent(vec2 p, float r) {
  float d = length(p) - r + 0.09 * r * sin(atan(p.y, p.x + 0.00001) * 5.0);
  float slope = smoothstep(-r, r, p.y - 0.56 * p.x);
  return 0.34 * stroke(d, 0.017) * slope - (0.1 + 0.42 * slope) * fillw(d, r);
}
vec4 shape(vec2 uv) {
  vec2 seed = vec2(p_salt, 4.9 - p_salt);
  vec2 q = uv + vec2(0.025, 0.14);
  vec2 st = vec2(q.x, q.y * 1.17);
  float grain = vnoise(uv * 36.0 + seed);
  float rock = vnoise(uv * 8.0 + seed);
  float facet = floor(rock * 5.0) / 5.0;
  float lump = vnoise(uv * 3.4 + seed) - 0.5;
  float rim = max(length(st), max(abs(st.x + st.y * 0.35), abs(st.y - st.x * 0.24)) * 1.07);
  float edge = rim - 0.79 + p_rough * (0.21 * lump + 0.09 * (rock - 0.5) + 0.032 * (grain - 0.5));
  vec2 bowl = vec2(uv.x, uv.y / p_dip);
  float a = atan(bowl.y, bowl.x + 0.00001);
  float r = length(bowl);
  float irregular = p_rough * (0.078 * (rock - 0.5) + 0.016 * sin(7.0 * a + p_salt) + 0.021 * (grain - 0.5));
  float wall = r - p_pit + irregular;
  float split = a * 0.159155 * p_veins + p_salt + 0.62 * rock + 0.13 * grain;
  float seam = abs(fract(split) - 0.5) * 6.283185 * r / p_veins;
  float slab = hash21(vec2(floor(split + p_veins) - p_veins * floor((split + p_veins) / p_veins), p_salt));
  float nearLip = wall - uv.y * 0.19 + 0.059 + 0.037 * (slab - 0.5) + 0.038 * lump;
  float mask = fillw(edge, 0.22);
  // Eroded shelves rise from the apron to a broken rim and drop into the vent.
  float shelf = smoothstep(-0.085,0.018,nearLip) * (1.0-smoothstep(0.025,0.38,wall));
  shelf *= (0.71 + 0.21*slab + 0.12*facet) * smoothstep(0.0,0.11,-edge);
  if (p_layer > 1.5) {
    if (abs(min(3.0,floor(4.0*shelf))-p_shelf) > 0.5) return vec4(0.0);
  } else if (p_shelf > 0.5) {
    mask *= smoothstep(p_shelf-0.25,p_shelf+0.25,4.0*shelf);
  }
  if (p_layer < 0.5) {
    float sun = clamp(0.52 + 0.58 * (st.y - st.x) + 0.46 * lump, 0.0, 1.0);
    float plane = 0.17 + 0.50 * sun + 0.30 * facet + 0.08 * grain;
    plane *= 0.64 + 0.36 * smoothstep(-0.03, 0.05, st.y + 0.18 + 0.18 * lump);
    plane += dent((uv - vec2(-0.47, -0.31)) * vec2(1.0, 1.25), 0.102);
    plane += dent((uv - vec2(0.35, -0.47)) * vec2(1.0, 1.46), 0.078);
    plane += dent(uv - vec2(0.58, -0.12), 0.047);
    // The faces turned toward the basin catch its light, even between pulses.
    float facing = smoothstep(0.12, 0.86, facet + 0.32 * sun);
    float reflected = (0.38 + 0.36 * p_heat) * facing * (1.0 - smoothstep(0.16, 0.85, wall));
    vec3 stone = mix(mix(c0, c1, 0.28 * facet + 0.13 * sun), c2, reflected) * max(0.15, plane);
    float ridge = fillw(wall - 0.043 - 0.064 * slab - 0.055 * lump, 0.16);
    float cut = smoothstep(-0.032, 0.018, nearLip);
    float shine = (0.26 + 0.32 * slab + 0.42 * facet) * (0.52 + 0.48 * sun);
    vec3 ledge = mix(c0, c2, 0.35 + 0.55 * slab) * shine;
    vec3 shaft = c0 * (0.1 + 0.21 * slab) + c2 * (0.08 + 0.51 * p_heat) * (0.25 + 0.75 * slab);
    vec3 lip = mix(shaft, ledge, cut);
    float exposed = 1.0 - smoothstep(p_shelf + 0.6, p_shelf + 1.0, 4.0*shelf);
    lip += c1 * stroke(nearLip, 0.022) * (0.18 + 0.27 * p_heat) * exposed;
    lip *= 1.0 - 0.55 * stroke(seam, 0.016);
    stone = mix(stone, lip, ridge);
    stone *= 1.0 - 0.8 * fillw(nearLip + 0.075, 0.15);
    return vec4(inked(stone, edge * 1.8), mask);
  }
  if (p_layer < 1.5) {
    float lake = length(bowl * vec2(1.0, 1.16) + vec2(0.0, 0.055)) + irregular * 0.66;
    float size = p_pit * (0.45 + 0.35 * p_heat);
    float d = max(lake - size, nearLip + 0.018);
    float plasma = 1.0 - smoothstep(0.05, 1.04, lake / size + 0.28 * (grain - 0.5));
    vec3 melt = mix(c0, c1, plasma) * (0.52 + 0.78 * p_heat);
    melt = mix(melt, c2 + 0.54 * c0 * p_heat, smoothstep(0.36, 0.91, plasma) * (0.2 + 0.8 * p_heat));
    float spill = halo(max(d, 0.0), 0.1 + 0.18 * p_heat) * EDGE * 0.75 * p_heat;
    return vec4(melt, max(fillw(d, 0.18), spill));
  }
  float tip = p_reach * (0.66 + 0.34 * slab) * (0.58 + 0.42 * p_heat);
  float t = clamp((r - 0.3 * p_pit) / tip, 0.0, 1.0);
  float fracture = stroke(seam, (0.01 + 0.024 * p_heat) * (1.0 - 0.81 * t) * (0.6 + 0.65 * slab));
  fracture *= smoothstep(0.18, 0.43, r / p_pit) * (1.0 - smoothstep(0.82, 1.0, t));
  vec3 hot = mix(c2, mix(c0, c1, t), smoothstep(0.05, 0.57, t));
  return vec4(hot * (0.44 + 0.56 * p_heat), fracture * mask);
}`,
});
