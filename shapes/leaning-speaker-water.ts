import { defineShape } from '../core/define.ts';

export const speakerWater = defineShape({
  name: 'leaning-speaker-water',
  about: 'A two-driver cabinet and its projected silhouette, broken by the same waves that catch the light.',
  params: { layer: 0, lean: 0.36, breadth: 0.235, reach: 0.85, cast: 0.48, rows: 9, swell: 0.047, phase: 0, tide: 0, drift: 0 },
  glsl: `float cabinetBox(vec2 pt, vec2 halfSize, float roundness) {
  vec2 delta = abs(pt) - halfSize + roundness;
  return length(max(delta, vec2(0.0))) + min(max(delta.x, delta.y), 0.0) - roundness;
}
vec4 shape(vec2 uv) {
  float cs = cos(p_lean);
  float sn = sin(p_lean);
  float w = p_breadth;
  vec2 base = uv - vec2(-0.12, 0.025);
  if (p_layer > 2.5) {
    vec2 q = vec2(dot(base, vec2(cs, sn)), dot(base, vec2(-sn, cs)));
    float box = cabinetBox(q - vec2(0.0, 0.395), vec2(w, 0.395), 0.036);
    float grip = abs(cabinetBox(q - vec2(0.0, 0.794), vec2(0.096, 0.048), 0.022)) - 0.018;
    float edge = min(box, grip);
    float face = cabinetBox(q - vec2(0.0, 0.395), vec2(w - 0.029, 0.36), 0.023);
    vec3 paint = mix(c0, c1, 0.28 + 0.38 * smoothstep(-w, w, q.x));
    paint = mix(paint, c0 * 0.36, fillw(face, 0.18));
    vec2 woofer = q - vec2(0.0, 0.26);
    vec2 horn = q - vec2(0.0, 0.595);
    float cone = min(length(woofer) / (w * 0.765), length(horn) / (w * 0.49));
    vec3 bevel = mix(c0, c2, 0.2 + 0.55 * smoothstep(0.25, 0.84, cone));
    bevel = mix(bevel, c1, fillw((cone - 0.36) * w, 0.1));
    bevel = mix(bevel, c0 * 0.25, stroke((cone - 0.81) * w, 0.024));
    bevel = mix(bevel, c1, stroke((cone - 0.96) * w, 0.019));
    paint = mix(paint, bevel, fillw((cone - 1.0) * w, 0.12));
    return vec4(inked(paint, edge * 2.8), fillw(edge, 0.35));
  }
  float bend = sin(uv.x * 8.0 + uv.y * 4.0 + p_phase - p_drift);
  float curl = sin(uv.x * 13.0 - uv.y * 8.0 + p_drift + 1.6 * bend);
  float swell = sin(uv.y * p_rows * 6.283185 + p_tide + p_phase + 1.2 * bend + 0.67 * curl);
  float crossWave = sin(uv.y * p_rows * 10.1 - p_tide + uv.x * 5.0 + 1.8 * bend);
  float ripples = 0.59 * swell + 0.41 * crossWave;
  vec2 water = vec2(uv.x, (uv.y + 0.365) * 1.68);
  water.x += p_swell * 0.56 * ripples;
  float shore = (length(water) - 0.912) * 0.65 + 0.016 * bend;
  float pool = fillw(shore, 0.28);
  if (p_layer < 0.5) {
    vec3 body = mix(c1, c0, 0.48 + 0.28 * ripples + 0.13 * bend + 0.1 * curl);
    body = mix(body, c2, 0.5 * smoothstep(-0.08, 0.87, ripples + 0.35 * curl));
    return vec4(inked(body, shore * 2.7), pool);
  }
  // Invert the light projection about the cabinet foot. Distortion grows with distance from contact.
  float depth = clamp(-base.y * 1.5, 0.0, 1.0);
  float chop = p_swell * smoothstep(0.0, 0.22, depth) * (1.0 - 0.46 * smoothstep(0.68, 1.0, depth));
  float lateral = base.x + chop * (0.55 + 0.85 * depth) * (ripples + 0.38 * bend);
  float down = -base.y + chop * depth * (0.20 * crossWave + 0.16 * bend);
  // Keep opposing light and cabinet angles from projecting the box edge-on.
  float slant = p_cast - 0.38 * sn;
  float shear = slant / (1.0 + 2.2 * max(0.0, -slant * sn / cs) / p_reach);
  float h = (down + lateral * sn / cs) / (p_reach + shear * sn / cs);
  vec2 projected = vec2((lateral - shear * h) / cs, h);
  float silhouette = cabinetBox(projected - vec2(0.0, 0.395), vec2(w, 0.395), 0.025);
  float handle = abs(cabinetBox(projected - vec2(0.0, 0.794), vec2(0.096, 0.048), 0.022)) - 0.022;
  float shade = min(silhouette, handle);
  if (p_layer < 1.5) {
    vec3 dark = mix(c0, c1, 0.16 + 0.08 * ripples) * (0.18 + 0.15 * depth);
    dark = mix(dark, c2 * 0.31, smoothstep(0.65, 1.0, ripples));
    return vec4(inked(dark, shade * 2.2), pool * fillw(shade, 0.26));
  }
  float crest = (0.79 - ripples - 0.16 * bend) * 0.054;
  float contact = abs(length(vec2(base.x, base.y * 2.9)) - w * 1.83 - 0.026 * swell) - 0.018;
  float arc = max(max(contact * 0.5, base.y + 0.012), 0.018 - shade);
  float lines = min(crest, arc);
  vec3 glint = mix(c0, c1, smoothstep(0.84, 1.1, ripples + 0.19 * bend));
  glint = mix(glint, c2, 0.54 * fillw(shade, 0.16));
  return vec4(glint, pool * fillw(lines, 0.046));
}`,
});
