import { defineShape } from '../core/define.ts';

/** A recessed pupil surrounded by chamfered pole shoes, with a pilot lamp on each shoe. */
export const poleShoes = defineShape({
  name: 'reactor-pole-shoes',
  about: 'Dark containment well with individually switched contacts around its lip.',
  params: { poles: 10, sweep: 0, power: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float pitch = 6.2831853 / p_poles;
  float local = abs(fract(a / pitch + 0.5) - 0.5);
  float x = local * pitch * 0.84;
  float w = pitch * 0.345;
  float bevel = max(x - w + 0.046, 0.0);
  float plate = max(x - w, abs(r - 0.829) - 0.099 + bevel);
  float d = min(r - 0.795, plate);
  float contact = fillw(max(x - w * 0.57, abs(r - 0.867) - 0.017), 0.035);
  float on = smoothstep(-0.05, 0.05, p_sweep - abs(a) / 3.14159265);
  float lip = stroke(r - 0.741, 0.018);
  float groove = stroke(r - 0.575, 0.012);
  vec3 well = c0 * (0.043 + 0.135 * r * r + 0.18 * groove + 0.42 * lip);
  vec3 shoe = mix(c0 * 0.36, c0 * 0.88, smoothstep(0.735, 0.916, r));
  shoe = mix(shoe, c1, 0.47 * fillw(0.906 - r, 0.015));
  vec3 metal = mix(well, shoe, fillw(plate, 0.13));
  metal = mix(metal, mix(c0 * 0.13, c2, on), contact);
  metal += c1 * p_power * 0.42 * halo(abs(r - 0.762), 0.115);
  return vec4(inked(metal, d * 2.2), fillw(d, 0.18));
}`,
});

/** The two fronts travel in opposite directions from a single contact and meet on the far side. */
export const ignitionRail = defineShape({
  name: 'reactor-ignition-rail',
  about: 'Split arc with a bright travelling weld at each end.',
  params: { sweep: 0.5, band: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = abs(atan(uv.y, uv.x + 0.00001));
  float gap = (a - p_sweep * 3.14159265) * 0.681;
  float radial = abs(r - 0.681);
  float d = length(vec2(radial, max(0.0, gap))) - p_band * 0.5;
  float head = halo(length(vec2(radial, gap)), p_band * 1.8);
  vec3 rail = mix(c0, c1, 1.0 - smoothstep(0.0, p_band * 0.47, radial));
  rail = mix(rail, c2, head);
  float bloom = EDGE * 0.56 * halo(max(d, 0.0), p_band * 1.7);
  return vec4(rail, max(fillw(d, p_band), max(bloom, head)));
}`,
});

/** Curved magnetic channels carry the ignition front from the rail to the centre. */
export const fluxFront = defineShape({
  name: 'reactor-flux-front',
  about: 'A scalloped inward wave leaving alternating bands of hot plasma behind it.',
  params: { poles: 10, progress: 0.5, twist: 0.6, heat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float vane = 0.5 + 0.5 * cos(p_poles * (a + (0.66 - r) * p_twist));
  float bend = smoothstep(0.0, 0.16, r) * sin(3.14159265 * p_progress);
  float front = 0.668 - 0.755 * p_progress - 0.092 * vane * bend;
  float travel = r - front;
  float d = max(-travel, r - 0.658);
  float crest = 1.0 - smoothstep(0.005, 0.077, abs(travel));
  float channel = smoothstep(0.65, 0.98, vane) * smoothstep(0.12, 0.5, r);
  float hot = (1.0 - smoothstep(0.12, 0.49, r)) * p_heat;
  vec3 plasma = mix(c1, c0, 0.35 + 0.61 * channel) * (0.66 + 0.33 * vane);
  vec3 nucleus = mix(c2, c0, 0.88 * smoothstep(0.06, 0.21, r));
  plasma = mix(mix(plasma, c2, crest), nucleus, hot);
  return vec4(plasma, max(fillw(d, 0.12), EDGE * 0.52 * halo(abs(travel), 0.123)));
}`,
});
