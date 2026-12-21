// Shapes for the microbial contraction wave: a round culture of small ciliate creatures that contract in a travelling
// wave, and bands of light riding the crests of that same wave. Both use one slanted, bowed and travelling front so
// the light and the contractions stay together.
import { defineShape } from '../core/define.ts';

// The culture. One cell of a staggered grid holds one creature, placed, turned and timed by its own hash (mixed with
// PLAY so every play lays the culture out differently). c0 is the body, c1 the rim and trailing flagellum, c2 the
// nucleus and the crest flush.
export const microbeField = defineShape({
  name: 'microbe-field',
  about: 'A round culture of small ciliate creatures that contract in a travelling wave. c0 body, c1 rim and flagellum, c2 nucleus and crest flush.',
  params: {
    count: 7, size: 0.95, contract: 0.6, wavelength: 2.1, speed: 2.6, slant: -0.25, bow: 0.35,
    crest: 1.8, wander: 0.7, tail: 0.75, alive: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(p_count, 2.0);
  vec2 g0 = (uv + 1.0) * (n * 0.5);
  // Every other row shifts half a cell along, so the culture never reads as rows.
  float row = mod(floor(g0.y), 2.0);
  vec2 g = vec2(g0.x + 0.5 * row, g0.y);
  vec2 cellId = floor(g);
  vec2 origCell = vec2(cellId.x - 0.5 * row, cellId.y);
  vec2 centerUv = (origCell + 0.5) * (2.0 / n) - 1.0;
  float s = p_size * p_alive;
  if (length(centerUv) > 0.72 || s < 0.004) return vec4(0.0);

  vec2 loc = fract(g) - 0.5;
  float cellUv = 2.0 / n;
  float R = SIZE.x;

  // One hash per cell, shifted by PLAY so every play lays its culture out a little differently.
  vec2 k = origCell + vec2(1.37, 4.11) + PLAY * 37.0;
  float h1 = hash21(k);
  float h2 = hash21(k + 9.3);
  float h3 = hash21(k + 17.7);
  float h4 = hash21(k + 29.1);
  float h5 = hash21(k + 51.3);

  // The wave fronts: slanted, bowed into arcs, and travelling along +x.
  float ca = cos(p_slant), sa = sin(p_slant);
  float along = (centerUv.x * ca + centerUv.y * sa) * R + p_bow * dot(centerUv, centerUv) * R * 0.6;
  float front = -R * 1.12 + p_speed * T + (h3 - 0.5) * 0.45 * p_wander;
  float ph = (along - front) / max(p_wavelength, 0.25);
  float band = pow(clamp(0.5 + 0.5 * cos(6.2831853 * ph), 0.0, 1.0), max(p_crest, 1.0));
  float dose = band * p_contract;

  // Each creature turns to face roughly along the wave, swivels by its hash, is a little smaller or larger than its
  // neighbours, sits jittered in its cell and crowds toward the crest as the contraction reaches it.
  float vs = (0.78 + 0.22 * h5) * s;
  float ang = p_slant * 0.7 + (h1 - 0.5) * 2.4 * p_wander;
  vec2 jit = (vec2(h2, h4) - 0.5) * 0.12 * p_wander;
  vec2 drift = vec2(ca, sa) * 0.05 * dose;
  vec2 v = rot2(-ang) * (loc - jit + drift);

  // Contraction: the body shortens and fattens, and the flagellum pulls in.
  float hl = 0.26 * vs * (1.0 - 0.52 * dose);
  float hw = 0.13 * vs * (1.0 + 0.95 * dose);
  float taper = mix(0.72, 1.35, smoothstep(-hl, hl, v.x));
  float e = length(vec2(v.x / max(hl, 1e-4), v.y / max(hw * taper, 1e-4)));
  float unit = hw * cellUv;
  float dBody = (e - 1.0) * unit * 0.85;
  float aBody = fillw(dBody, max(unit * 1.5, 0.004));

  // Flagellum: a tapering thread trailing from the tail end, bending as it swims.
  float tlen = 0.10 * vs * p_tail * (0.7 + 0.4 * h5) * (1.0 - 0.95 * dose);
  vec2 ta = vec2(-hl, 0.0);
  vec2 tb = vec2(-hl - tlen, 0.0);
  vec2 pa = v - ta;
  vec2 ba = tb - ta;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  vec2 bend = vec2(0.0, sin(hh * 4.2 + h3 * 6.2831853 + T * 5.5) * 0.04 * p_wander * hh);
  float pres = clamp(p_alive, 0.0, 1.0);
  float tw = max(mix(0.55, 0.20, hh) * hw, 0.60 * PIXEL / max(cellUv, 1e-4) * pres);
  float dTail = (length(pa - ba * hh - bend) - tw) * cellUv;
  float aTail = fillw(dTail, max(tw * cellUv * 2.0, 0.003));

  // Nucleus: a speck near the head that swells and brightens as the contraction runs through.
  float nR = 0.42 * hw * (1.0 + 0.8 * dose);
  nR = max(nR, 0.70 * PIXEL / max(cellUv, 1e-4) * pres);
  vec2 nc = vec2(0.26 * hl, 0.0);
  float dNuc = (length(v - nc) - nR) * cellUv;
  float aNuc = fillw(dNuc, max(nR * cellUv * 1.8, 0.003));

  // Shade the body: c0 in the belly, c1 toward the rim, flushed toward c2 at the crest of the wave.
  vec3 bodyCol = mix(c0, c1, smoothstep(0.15, 0.95, e));
  bodyCol = mix(bodyCol, c2, 0.85 * dose);
  float inkD = dBody * (0.035 / max(unit * 0.22, 1e-4));
  bodyCol = inked(bodyCol, inkD);

  // Straight-alpha composite: flagellum, body, nucleus, then a soft halo in the soft themes.
  vec3 prem = c1 * aTail;
  float aOut = aTail;
  prem = bodyCol * aBody + prem * (1.0 - aBody);
  aOut = aBody + aOut * (1.0 - aBody);
  prem = c2 * aNuc + prem * (1.0 - aNuc);
  aOut = aNuc + aOut * (1.0 - aNuc);
  float soft = step(0.2, EDGE);
  float hR = unit * (1.5 + 0.6 * dose);
  float glow = soft * (0.14 + 0.76 * dose) * halo(max(dBody, 0.0), hR) * (1.0 - smoothstep(0.78, 0.93, length(uv)));
  float gA = glow * (1.0 - aOut);
  prem += mix(c1, c2, 0.6) * gA;
  aOut = clamp(aOut + gA, 0.0, 1.0);
  return vec4(prem / max(aOut, 1e-4), aOut);
}`,
});

// The crest light. c0 is the hot line down the centre of a band, c1 the soft edge and halo.
export const microbeCurrent = defineShape({
  name: 'microbe-current',
  about: 'Curved bands of light riding the crests of a travelling wave across a round patch. c0 the hot core, c1 the soft edge and halo.',
  params: { wavelength: 2.1, speed: 2.6, slant: -0.25, bow: 0.35, band: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float R = SIZE.x;
  float ca = cos(p_slant), sa = sin(p_slant);
  float along = (uv.x * ca + uv.y * sa) * R + p_bow * dot(uv, uv) * R * 0.6;
  float lam = max(p_wavelength, 0.25);
  float front = -R * 1.12 + p_speed * T;
  float ph = (along - front) / lam;
  float d = abs(fract(ph + 0.5) - 0.5) * lam / R;
  float soft = step(0.2, EDGE);
  // Flat themes draw a slimmer solid band; soft ones add a horizon of light around a wider core.
  float wBase = p_band / R * mix(0.45, 1.0, soft);
  float w = max(wBase, soft * 0.55 * PIXEL);
  float edge = fillw(d - w, w * 2.0);
  float core = fillw(d - w * 0.45, w * 0.9);
  float glow = soft * halo(max(d - w, 0.0), w * 3.2 + 0.02);
  float mask = fillw(length(uv) - 0.86, 0.86);
  float on = mix(step(max(0.0002, 0.9 * PIXEL * R), p_band), clamp(p_band * 30.0, 0.0, 1.0), soft);
  float softA = clamp(edge * 0.85 + glow * 0.5, 0.0, 1.0);
  float a = mix(edge, softA, soft) * mask * on;
  vec3 col = mix(c1, c0, core);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
