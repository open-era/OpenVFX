// Shapes for tech.knob-tube-glow: the graduated knob dial, the glowing tube filament and glass, the halo and the floor pool.
import { defineShape } from '../core/define.ts';

/** Graduated dial scale around a rotary knob: unlit track, detent ticks and a lit arc up to the pointer. */
export const knobScale = defineShape({
  name: 'knob-scale',
  about: 'A rotary dial scale: c0 lit arc and ticks, c1 unlit track and ticks, c2 hot pointer end.',
  params: { ticks: 8, arc: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  const float HALF = 2.0943951;
  const float SPAN = 4.1887902;
  float r = length(uv);
  float psi = atan(uv.x, uv.y);
  float aStart = -HALF;
  float litLen = clamp(p_arc, 0.0, 1.0) * SPAN;
  float litEnd = aStart + litLen;

  // Track band across the whole scale arc.
  float band = abs(r - 0.78) - 0.07;
  float dTrack = max(band, max((aStart - psi) * r, (psi - (aStart + SPAN)) * r));
  float track = fillw(dTrack, 0.14);

  // Lit arc from the start of the scale to the pointer.
  float dLit = max(band, max((aStart - psi) * r, (psi - litEnd) * r));
  float lit = fillw(dLit, 0.14) * clamp(litLen / 0.03, 0.0, 1.0);

  // Detent ticks: nearest mark along the arc.
  float n = max(floor(p_ticks + 0.5), 2.0);
  float stepAng = SPAN / (n - 1.0);
  float t = clamp((psi - aStart) / stepAng, 0.0, n - 1.0);
  float k = floor(t + 0.5);
  float aK = aStart + k * stepAng;
  float dAng = (psi - aK) * r;
  float dTick = max(abs(r - 0.57) - 0.10, abs(dAng) - 0.032);
  float tick = fillw(dTick, 0.12);
  float tickLit = step(aK - 0.0005, litEnd);

  vec3 arcCol = mix(c0, c2, clamp(1.0 - (litEnd - psi) / 0.5, 0.0, 1.0));
  vec3 tickCol = mix(c1, mix(c0, c2, 0.3), tickLit);
  vec3 col = mix(c1, arcCol, lit);
  col = mix(col, tickCol, tick);

  float cover = max(track, tick);
  float edgeD = dTrack;
  float glow = 0.0;
  if (EDGE > 0.2) glow = EDGE * 0.55 * halo(max(dLit, 0.0), 0.10) * step(0.02, litLen);
  float a = max(cover, glow);
  col = mix(arcCol, col, cover);
  return vec4(inked(col, edgeD), a);
}`,
});

/** Glowing glass and electrode assembly inside a vacuum tube; its brightness follows the knob. */
export const tubeFilament = defineShape({
  name: 'tube-filament',
  about: 'Lit glass and electrodes of a vacuum tube: c0 glass body, c1 warm plate, c2 white-hot heater.',
  params: { level: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  vec2 c = uv - vec2(0.0, 0.14);
  vec2 q = abs(c);

  // Glass interior capsule, inset inside the tube envelope.
  float dGlass = length(max(q - vec2(0.06, 0.38), 0.0)) - 0.31;
  // Anode plate.
  float dPlate = length(max(q - vec2(0.13, 0.40), 0.0)) - 0.11;
  // Heater capsule and inner core.
  float dHeater = length(max(q - vec2(0.0, 0.38), 0.0)) - 0.13;
  float dCore = length(max(q - vec2(0.0, 0.36), 0.0)) - 0.05;
  // Side support rods.
  float dRod = max(abs(q.x - 0.30) - 0.020, q.y - 0.52);

  float plate = fillw(dPlate, 0.30);
  float heater = fillw(dHeater, 0.25);
  float core = fillw(dCore, 0.12);
  float rod = fillw(dRod, 0.08);

  vec3 plateCol = mix(c1 * 0.55, c1, 0.20 + 0.55 * lv) * (0.42 + 0.58 * lv);
  vec3 rodCol = mix(c1 * 0.5, c0 * 0.85, 0.25 + 0.45 * lv);
  vec3 heaterCol = mix(c1, c2, 0.25 + 0.7 * lv) * (0.45 + 0.55 * lv);
  vec3 coreCol = mix(c2, c0, 0.5 + 0.4 * lv);

  if (EDGE <= 0.2) {
    // Flat styles: an opaque lit capsule whose colour climbs from dark glass to glowing with the knob.
    vec3 gCol = mix(c0 * 0.28, mix(c0, c2, 0.18 + 0.35 * lv), 0.15 + 0.85 * lv);
    vec3 col = gCol;
    col = mix(col, rodCol, rod);
    col = mix(col, plateCol, plate);
    col = mix(col, heaterCol, heater);
    col = mix(col, coreCol, core);
    return vec4(col, fillw(dGlass, 0.6));
  }

  // Soft styles: a glowing glass fill with crisp electrodes and a heater bloom.
  float x = clamp(1.0 - length(c / vec2(0.42, 0.75)), 0.0, 1.0);
  float fillA = smoothstep(0.0, 0.30, x) * (0.06 + 0.68 * lv);
  vec3 fillCol = mix(c1, mix(c0, c2, 0.30 + 0.45 * lv), 0.25 + 0.75 * lv);
  vec3 eCol = rodCol;
  eCol = mix(eCol, plateCol, plate);
  eCol = mix(eCol, heaterCol, heater);
  eCol = mix(eCol, coreCol, core);
  float eA = clamp(max(max(plate, heater), rod), 0.0, 1.0);
  float glowA = EDGE * (0.15 + 0.55 * lv) * halo(max(dHeater, 0.0), 0.34);
  vec3 col = mix(fillCol, eCol, clamp(eA, 0.0, 1.0));
  return vec4(col, max(fillA, max(eA, glowA)));
}`,
});

/** Halo pouring out of the tube: soft radial light in soft styles, a crisp ray burst in flat styles. */
export const tubeHalo = defineShape({
  name: 'tube-halo',
  about: 'Warm glow around a lit tube: c0 hot inner, c1 outer body, c2 core centre.',
  params: { level: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  float r = length(uv);
  if (EDGE <= 0.2) {
    float ang = atan(uv.y, uv.x);
    float rays = 0.66 + 0.34 * abs(cos(ang * 3.0));
    float reach = (0.30 + 0.66 * lv) * rays;
    float dDisc = r - (0.18 + 0.36 * lv);
    float d = min(r - reach, dDisc);
    float a = fillw(d, 0.35);
    vec3 col = mix(c1, c0, clamp(1.0 - r / max(reach, 0.01), 0.0, 1.0));
    col = mix(col, c2, fillw(dDisc, 0.3) * (0.35 + 0.45 * lv));
    return vec4(col, a);
  }
  float x = clamp(1.0 - r, 0.0, 1.0);
  float a = pow(x, 2.0) * (0.03 + 0.85 * lv);
  vec3 col = mix(c1, c0, pow(x, 1.5));
  col = mix(col, c2, pow(x, 3.6) * (0.2 + 0.5 * lv));
  return vec4(col, a);
}`,
});

/** Pool of warm light cast on the floor under the tube. */
export const floorPool = defineShape({
  name: 'floor-pool',
  about: 'A pool of lamp light on the floor: soft falloff in soft styles, stepped rings in flat styles.',
  params: { level: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float lv = clamp(p_level, 0.0, 1.0);
  float r = length(uv);
  if (EDGE <= 0.2) {
    float R = 0.30 + 0.62 * lv;
    float dDisc = r - R;
    float dMid = r - R * 0.64;
    float dCore = r - R * 0.32;
    float a = fillw(dDisc, 0.3);
    vec3 col = mix(c1, c0, fillw(dMid, 0.24));
    col = mix(col, c2, fillw(dCore, 0.18) * (0.4 + 0.5 * lv));
    return vec4(inked(col, dDisc), a);
  }
  float R = 0.42 + 0.52 * lv;
  float x = clamp(1.0 - r / R, 0.0, 1.0);
  float a = pow(x, 1.8) * (0.05 + 0.65 * lv);
  vec3 col = mix(c1, c0, pow(x, 1.3));
  col = mix(col, c2, pow(x, 3.2) * (0.2 + 0.45 * lv));
  return vec4(col, a);
}`,
});
