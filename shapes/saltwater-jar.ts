// Shapes for a glass jar of glowing saltwater standing in a shallow pool, with lights blinking in the brine
// and luminous hoops of water lifting off the pool around it.
import { defineShape } from '../core/define.ts';

/** Jar silhouette and interior in the jar's own unit coordinates (uv spans -1..1: 1 uv is the quad half-size). */
const JAR = `
float sdBox(vec2 p, vec2 c, vec2 b, float r) {
  vec2 q = abs(p - c) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float jarBody(vec2 p) { return sdBox(p, vec2(0.0, -0.32), vec2(0.68, 0.54), 0.17); }
float jarShoulder(vec2 p) {
  float y0 = 0.12;
  float t = clamp((p.y - y0) / 0.42, 0.0, 1.0);
  float hw = mix(0.62, 0.27, t);
  return max(abs(p.x) - hw, max(y0 - p.y, p.y - 0.54));
}
float jarNeck(vec2 p) { return sdBox(p, vec2(0.0, 0.57), vec2(0.27, 0.12), 0.05); }
float jarLip(vec2 p) { return sdBox(p, vec2(0.0, 0.74), vec2(0.37, 0.07), 0.05); }
float jarLid(vec2 p) {
  float cap = sdBox(p, vec2(0.0, 0.855), vec2(0.34, 0.085), 0.055);
  float knob = length(p - vec2(0.0, 0.95)) - 0.042;
  return min(cap, knob);
}
float jarSdf(vec2 p) {
  return min(min(jarBody(p), jarShoulder(p)), min(min(jarNeck(p), jarLip(p)), jarLid(p)));
}
float jarInner(vec2 p) { return sdBox(p, vec2(0.0, -0.33), vec2(0.59, 0.47), 0.14); }
float brineSurface(vec2 uv, float level, float wave, float phase) {
  float w1 = sin(uv.x * 6.0 + U * 6.2832 * 2.0 + phase) * 0.55;
  float w2 = sin(uv.x * 11.0 - U * 6.2832 * 3.0 + phase * 1.7) * 0.30;
  return -0.80 + level * 0.90 + wave * (w1 + w2);
}
`;

/** The glass body, shoulder and neck of the jar, shaded from one colour to another with slanted sheen. */
export const jarGlass = defineShape({
  name: 'salt-jar-glass',
  about: 'A wide apothecary jar silhouette in glass tones, with slanted sheen bands across the body.',
  params: { sheen: 1 },
  glsl: `${JAR}
vec4 shape(vec2 uv) {
  float d = jarSdf(uv);
  float flank = smoothstep(0.0, 0.70, abs(uv.x));
  vec3 rgb = mix(c1, c0, flank * 0.75);
  float slant = uv.x * 1.5 - uv.y * 1.1;
  float band = fract(slant * 0.9 + 0.5);
  float sheen = (1.0 - smoothstep(0.0, 0.075, abs(band - 0.34))) + (1.0 - smoothstep(0.0, 0.035, abs(band - 0.56))) * 0.7;
  rgb = mix(rgb, c2, clamp(sheen, 0.0, 1.0) * 0.55 * p_sheen);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** The glowing saltwater filling the lower part of the jar. */
export const brineFill = defineShape({
  name: 'salt-brine-fill',
  about: 'Glowing liquid inside the jar with a wavy surface, deeper shade below and drifting caustic bands.',
  params: { level: 0.72, wave: 0.09, phase: 0, seed: 0.5 },
  glsl: `${JAR}
vec4 shape(vec2 uv) {
  float inner = jarInner(uv);
  float surface = brineSurface(uv, p_level, p_wave, p_phase);
  float d = max(inner, uv.y - surface);
  float depth = clamp((surface - uv.y) / 0.78, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.0, 0.26, depth));
  rgb = mix(rgb, c2, smoothstep(0.42, 1.0, depth) * 0.85);
  float n1 = vnoise(vec2(uv.x * 5.0 + p_seed * 11.0 + sin(uv.y * 3.0 + U * 6.2832) * 0.35, uv.y * 3.5 - U * 6.2832 * 2.0 + p_seed * 5.0));
  float n2 = vnoise(vec2(uv.x * 9.0 - p_seed * 7.0, uv.y * 5.0 + U * 6.2832 * 2.0));
  float caust = smoothstep(0.52, 0.86, n1) * 0.65 + smoothstep(0.62, 0.9, n2) * 0.35;
  rgb = mix(rgb, c0, caust * 0.38 * smoothstep(0.0, 0.35, depth));
  float rim = stroke(uv.y - surface, 0.028) * fill(inner + 0.012);
  rgb = mix(rgb, c0, rim * 0.85);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** Small bright lights suspended in the brine that blink at their own phases. */
export const jarLights = defineShape({
  name: 'salt-jar-lights',
  about: 'Small round lights suspended in the brine, each blinking at its own phase and shade.',
  params: { level: 0.72, wave: 0.09, phase: 0, lights: 12, cycles: 4, seed: 0.5 },
  glsl: `${JAR}
vec4 lightCell(vec2 uv, vec2 cell, float hY, float inBrine) {
  vec2 lo = vec2(-0.50, -0.76);
  vec2 cellSize = vec2(0.20, hY);
  vec2 g = (uv - lo) / cellSize;
  vec2 local = g - cell;
  float grid = step(-0.5, cell.x) * step(cell.x, 4.5) * step(-0.5, cell.y) * step(cell.y, 3.5);
  float keep = step(hash21(cell + vec2(1.7, 3.1) + p_seed * 17.0), clamp(p_lights / 20.0, 0.0, 1.0));
  vec2 jit = vec2(hash21(cell + vec2(3.1, 7.7) + p_seed * 17.0), hash21(cell + vec2(8.2, 2.4) + p_seed * 5.0)) - 0.5;
  vec2 center = vec2(0.5) + jit * 0.42;
  float phase = hash21(cell + vec2(6.6, 1.3) + p_seed * 11.0);
  float pulse = pow(0.5 + 0.5 * sin(U * 6.2832 * p_cycles + phase * 6.2832), 2.0);
  float r = (0.17 + 0.23 * pulse) * 0.20;
  float dist = length((local - center) * cellSize);
  float d = dist - r;
  float on = keep * grid * inBrine;
  float aDot = fill(d) * on;
  float aHalo = halo(max(d, 0.0), 0.14) * 0.55 * on * step(0.2, EDGE) * (0.4 + 0.6 * pulse);
  float a = clamp(aDot + aHalo, 0.0, 1.0);
  vec3 rgb = mix(c2, mix(c1, c0, smoothstep(r, 0.0, dist) * (0.45 + 0.55 * pulse)), smoothstep(r, r * 0.5, dist));
  return vec4(rgb * a, a);
}
vec4 shape(vec2 uv) {
  float inner = jarInner(uv);
  float surface = brineSurface(uv, p_level, p_wave, p_phase);
  float inBrine = fill(max(inner, uv.y - surface));
  float yBot = -0.76;
  float yTop = max(yBot + 0.12, -0.80 + p_level * 0.90 - 0.06);
  float hY = (yTop - yBot) / 4.0;
  vec2 cell = floor((uv - vec2(-0.50, yBot)) / vec2(0.20, hY));
  vec4 acc = vec4(0.0);
  acc += lightCell(uv, cell + vec2(-1.0, -1.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(0.0, -1.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(1.0, -1.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(-1.0, 0.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(0.0, 0.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(1.0, 0.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(-1.0, 1.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(0.0, 1.0), hY, inBrine);
  acc += lightCell(uv, cell + vec2(1.0, 1.0), hY, inBrine);
  float a = clamp(acc.a, 0.0, 1.0);
  vec3 rgb = acc.a > 0.001 ? acc.rgb / acc.a : c1;
  return vec4(rgb, a);
}`,
});

/** The flared lip, ridged cap and knob on top of the jar. */
export const jarTrim = defineShape({
  name: 'salt-jar-trim',
  about: 'A flared lip, ridged cap and knob sealing the jar, shaded from light top to dark base.',
  params: { ridge: 1 },
  glsl: `${JAR}
vec4 shape(vec2 uv) {
  float d = min(jarLip(uv), jarLid(uv));
  float v = clamp((uv.y - 0.66) / 0.34, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.65, v));
  rgb = mix(rgb, c0, smoothstep(0.55, 1.0, v) * 0.75);
  float stripe = abs(fract((uv.y - 0.80) * 9.0) - 0.5);
  float groove = smoothstep(0.40, 0.48, stripe) * fill(jarLid(uv));
  rgb = mix(rgb, c2, groove * 0.35 * p_ridge);
  float seam = stroke(uv.y - 0.775, 0.014);
  rgb = mix(rgb, c0, seam * 0.9);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** Curved glass highlights and a small glint over the jar. */
export const jarShine = defineShape({
  name: 'salt-jar-shine',
  about: 'A long curved glint and two smaller highlights that make the jar read as glass.',
  params: { width: 0.045 },
  glsl: `${JAR}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float w = p_width;
  float bend = 0.04 * sin((uv.y + 0.35) * 5.0);
  float d1 = sdCapsule(uv, vec2(-0.46 + bend, -0.66), vec2(-0.43, 0.04), w);
  float d2 = sdCapsule(uv, vec2(0.47, -0.52), vec2(0.50, -0.10), w * 0.52);
  float d3 = length(uv - vec2(0.32, 0.30)) - w * 0.75;
  float inside = fill(min(jarBody(uv), jarShoulder(uv)) - 0.05);
  float a1 = fill(d1) * inside;
  float a2 = fill(min(d2, d3)) * inside;
  float a = max(a1, a2);
  vec3 rgb = mix(c1, c0, clamp(a1, 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/** The shallow pool around the jar base, with ripples travelling outward. */
export const shallowPool = defineShape({
  name: 'salt-shallow-pool',
  about: 'A shallow pool seen at an angle, glowing strongest under the jar with ripples running outward.',
  params: { phase: 0, wave: 1, seed: 0.5, edge: 0.84 },
  glsl: `
vec4 shape(vec2 uv) {
  float rho = length(uv);
  float theta = atan(uv.y, uv.x);
  float rim = p_edge + 0.018 * sin(theta * 5.0 + U * 6.2832 + p_phase) + 0.010 * sin(theta * 9.0 - U * 6.2832 * 2.0 + p_phase * 2.3);
  float d = rho - rim;
  vec3 rgb = mix(c1, c0, (1.0 - smoothstep(0.25, 0.95, rho)));
  float rr = sin(rho * 26.0 - U * 6.2832 * 3.0 + p_phase * 3.0 + p_seed * 4.0);
  float band = smoothstep(0.35, 0.95, rr) * (1.0 - smoothstep(0.30, 0.86, rho)) * smoothstep(0.04, 0.16, rho);
  rgb = mix(rgb, c2, band * 0.85 * p_wave);
  float gl = vnoise(vec2(theta * 2.2 + p_phase, rho * 5.0 - U * 6.2832 * 2.0 + p_seed * 8.0));
  rgb = mix(rgb, c2, smoothstep(0.62, 0.9, gl) * 0.35 * p_wave);
  float rimLine = stroke(rho - rim, 0.032);
  rgb = mix(rgb, c2, rimLine * 0.85);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** A hoop of glowing water seen floating as an ellipse, with a bright top edge and shimmering surface. */
export const airborneHoop = defineShape({
  name: 'salt-airborne-hoop',
  about: 'A floating hoop of luminous water as a tilted ellipse, bright along its top and shaded below.',
  params: { radius: 0.86, flat: 0.30, width: 0.075, wave: 0.025, phase: 0, seed: 0.5, shine: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float theta = atan(uv.y / p_flat, uv.x);
  float wob = p_wave * (sin(theta * 3.0 + U * 6.2832 + p_phase) * 0.6 + sin(theta * 5.0 - U * 6.2832 * 2.0 + p_phase * 2.1) * 0.4);
  float rad = p_radius + wob;
  float rho = length(vec2(uv.x, uv.y / p_flat));
  float gx = uv.x / max(rho, 1e-4);
  float gy = uv.y / (p_flat * p_flat) / max(rho, 1e-4);
  float gm = max(length(vec2(gx, gy)), 1e-4);
  float dr = (rho - rad) / gm;
  float front = (1.0 - smoothstep(-0.85, 0.35, sin(theta)));
  float th = p_width * mix(0.82, 1.14, front);
  float d = abs(dr) - th;
  float band = max(fill(d), EDGE * 0.45 * halo(max(d, 0.0), th * 1.2 + 0.01));
  float dy = uv.y - p_flat * rad * sin(theta);
  float lit = clamp(0.5 + dy / (2.6 * max(th, 1e-4)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.05, 0.85, lit));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.95, lit) * 0.9 * p_shine);
  float sheen = vnoise(vec2(theta * 2.4 + p_phase * 5.0 + p_seed * 9.0, U * 6.2832 * 2.0 + p_seed * 3.0));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.9, sheen) * 0.45 * p_shine);
  float underside = smoothstep(0.15, 0.55, lit) * (1.0 - smoothstep(0.55, 0.85, lit)) * (1.0 - smoothstep(-0.9, 0.0, sin(theta)));
  rgb = mix(rgb, c1, underside * 0.35);
  return vec4(rgb, clamp(band, 0.0, 1.0));
}`,
});
