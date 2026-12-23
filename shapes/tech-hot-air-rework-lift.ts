// Shapes for tech.hot-air-rework-lift: the tapered metal rework nozzle with incandescent coiled heater throat,
// and the downward shimmering hot-air column.
import { defineShape } from '../core/define.ts';

/**
 * A tapered cylindrical hot-air rework nozzle viewed slightly from below so its glowing coiled heater throat
 * is unmistakably visible inside the metal mouth.
 * c0 is the incandescent throat glow, c1 is the tapered steel barrel/collar, c2 is the hot rim catchlight and inner coil accent.
 */
export const reworkNozzle = defineShape({
  name: 'rework-nozzle-throat',
  about: 'A tapered steel hot-air rework nozzle with glowing concentric heater coils inside its open mouth.',
  params: { heat: 1.0, glowAmt: 1.0, coils: 3, open: 1.0 },
  thin: 'open',
  glsl: `float sdNozzleTrap(vec2 p, float yTop, float yBot, float wTop, float wBot) {
  float t = clamp((yTop - p.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
  float hw = mix(wTop, wBot, t);
  vec2 d = vec2(abs(p.x) - hw, max(p.y - yTop, yBot - p.y));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdEllipseSimple(vec2 p, vec2 r) {
  vec2 pn = p / max(r, vec2(0.005));
  float k0 = length(pn);
  float k1 = length(pn / max(r, vec2(0.005)));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  if (op <= (flatMask > 0.5 ? 0.22 : 0.02)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float s = 0.48 + 0.52 * op;
  // Keep geometry inside [-0.82, 0.82] so outer halos never clip the quad border.
  float yTop = 0.66 * s;
  float yMid = 0.30 * s;
  float yBot = -0.26 * s;
  float wCollar = 0.56 * s;
  float wMouth = 0.45 * s;

  // Upper knurled collar + tapered steel barrel descending to the wide open nozzle mouth.
  float dCollar = sdNozzleTrap(uv, yTop, yMid, wCollar, wCollar * 0.96);
  float dBarrel = sdNozzleTrap(uv, yMid + 0.02, yBot, wCollar * 0.9, wMouth);
  float dBody = min(dCollar, dBarrel);

  // Generous underside oval mouth opening revealing the glowing concentric heater coils inside.
  vec2 mouthC = vec2(0.0, yBot);
  vec2 mouthR = vec2(wMouth * 1.02, 0.31 * s);
  float dMouthOuter = sdEllipseSimple(uv - mouthC, mouthR);
  float dMouthInner = sdEllipseSimple(uv - mouthC, mouthR * 0.78);
  float dAll = min(dBody, dMouthOuter);

  float bodyA = fillw(dAll, 0.16) * step(0.6 * px, mouthR.y);
  float inThroat = fillw(dMouthInner, 0.12);
  float onLip = clamp(fillw(dMouthOuter, 0.12) - inThroat, 0.0, 1.0);

  // Metallic barrel shading: sturdy c1 steel shroud with crisp vertical catchlight and collar groove.
  // On flat themes, step highlights cleanly to avoid grey mud when mixing complementary c1/c2.
  float barrelT = clamp((yTop - uv.y) / max(yTop - yBot, 0.01), 0.0, 1.0);
  float specX = flatMask > 0.5
    ? step(abs(uv.x + 0.16 * s), 0.075 * s)
    : (1.0 - smoothstep(0.04, 0.26, abs(uv.x + 0.16 * s)));
  float groove = step(abs(uv.y - (yMid + 0.13 * s)), 0.036 * s);
  vec3 hiCol = flatMask > 0.5 ? c0 : c2;
  vec3 metalCol = mix(c1, hiCol, specX * (flatMask > 0.5 ? 0.85 : 0.45));
  metalCol = mix(metalCol, c2, groove * (flatMask > 0.5 ? 0.95 : 0.6));
  metalCol = mix(metalCol, c0, smoothstep(0.62, 1.0, barrelT) * 0.28 * clamp(p_heat, 0.0, 1.2));

  // Distinct incandescent concentric heater coil rings inside the open throat cavity.
  vec2 tn = (uv - mouthC) / max(mouthR * 0.78, vec2(0.01));
  float tr = length(tn);
  float nCoils = clamp(floor(p_coils + 0.5), 2.0, 5.0);
  float coilWave = 0.5 + 0.5 * cos((tr * nCoils - T * 0.55) * 6.2831853);
  float coilRing = flatMask > 0.5 ? step(0.46, coilWave) : smoothstep(0.28, 0.82, coilWave);
  float heat = clamp(p_heat * (0.6 + 0.4 * clamp(p_glowAmt, 0.3, 1.8)), 0.0, 1.35);

  // Strong contrast between deep throat cavity and bright incandescent coil bands.
  vec3 cavityCol = mix(c1, c0, 0.45);
  vec3 hotCoil = mix(c0, c2, clamp(0.35 + 0.48 * heat, 0.0, 0.9));
  vec3 throatCol = mix(cavityCol, hotCoil, coilRing);

  // Steel nozzle lip with crisp inner ring separation.
  vec3 lipCol = mix(c1, c2, 0.62);
  vec3 col = mix(metalCol, lipCol, onLip * 0.85);
  col = mix(col, throatCol, inThroat);

  float inkScale = max(1.0, 0.12 / max(mouthR.y, 0.03));
  vec3 inkedCol = inked(col, dAll * inkScale);

  // Radiant warm glow spilling out of the hot throat mouth on soft themes.
  float throatHalo = EDGE * 0.56 * op * clamp(p_glowAmt, 0.3, 1.6) * clamp(p_heat, 0.2, 1.3)
    * halo(max(dMouthOuter, 0.0), 0.22 * s + 0.035);
  float a = max(bodyA, throatHalo);
  vec3 outCol = mix(mix(c0, c2, 0.4), inkedCol, smoothstep(0.05, 0.45, bodyA));
  return vec4(outCol, a);
}`,
});

/**
 * Downward shimmering hot-air column leaving the nozzle mouth and fanning onto the circuit board bench.
 * c0 is the hot air core, c1 is the outer thermal column, c2 is the curved downward heat-wave arcs.
 */
export const airJetCone = defineShape({
  name: 'rework-air-jet-cone',
  about: 'A shimmering downward cone of heated air flowing from the rework nozzle mouth onto the bench.',
  params: { heat: 1.0, flow: 0, wave: 1.0, open: 1.0 },
  thin: 'open',
  glsl: `float sdConeJet(vec2 p, float yTop, float yBot, float wTop, float wBot) {
  float t = clamp((yTop - p.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
  float hw = mix(wTop, wBot, t);
  vec2 d = vec2(abs(p.x) - hw, max(p.y - yTop, yBot - p.y));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float flatMask = step(EDGE, 0.2);
  if (op <= (flatMask > 0.5 ? 0.22 : 0.02)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float yTop = 0.66;
  float yBot = -0.68;
  float hT = clamp((yTop - uv.y) / max(yTop - yBot, 0.001), 0.0, 1.0);

  // Subtle downward thermal ripple along the jet boundaries.
  float rip = 0.042 * clamp(p_wave, 0.0, 1.5) * sin(hT * 12.56637 - p_flow * 6.2831853);
  vec2 q = vec2(uv.x + rip * hT, uv.y);

  float wTop = max(0.24 * op, 1.0 * PIXEL);
  float wBot = max(0.60 * op, 1.5 * PIXEL);
  float d = sdConeJet(q, yTop, yBot, wTop, wBot);

  float hw = mix(wTop, wBot, hT);
  float xFrac = clamp(abs(q.x) / max(hw, 0.01), 0.0, 1.0);
  float edgeMask = (1.0 - smoothstep(0.72, 0.95, abs(uv.y))) * (1.0 - smoothstep(0.74, 0.95, abs(uv.x)));

  // Bowed downward gust arcs (curved with xFrac^2 so flat themes read as flowing air gusts, not ladder rungs).
  float bowT = hT - 0.16 * xFrac * xFrac;
  float waveP = 0.5 + 0.5 * sin(bowT * 18.849556 - p_flow * 12.56637);
  float band = flatMask > 0.5 ? step(0.58, waveP) : smoothstep(0.22, 0.9, waveP);

  float bodyA = fillw(d, mix(0.32, 0.16, flatMask)) * step(0.6 * px, wTop) * edgeMask;
  float softGrad = (1.0 - 0.46 * xFrac) * (0.46 + 0.42 * band) * clamp(p_heat, 0.35, 1.25);
  float jetA = bodyA * mix(softGrad * 0.74, 1.0, flatMask);
  if (flatMask > 0.5) {
    // Crisp cel-shaded bowed heat-gust chevrons + sleek tapered jet boundary lines.
    float gustArc = step(0.6, waveP) * step(xFrac, 0.84);
    float sideEdge = step(0.78, xFrac) * step(xFrac, 1.02);
    jetA = bodyA * max(gustArc, sideEdge);
  }

  vec3 col = mix(c0, c1, flatMask > 0.5 ? step(0.76, xFrac) : smoothstep(0.35, 0.95, xFrac));
  col = mix(col, c2, band * (flatMask > 0.5 ? 0.92 : 0.72 * (1.0 - 0.25 * xFrac)));
  float inkScale = max(1.0, 0.14 / max(wTop, 0.03));
  vec3 inkedCol = inked(col, d * inkScale);

  float haloA = EDGE * 0.32 * op * edgeMask * halo(max(d, 0.0), 0.13);
  float a = max(jetA, haloA);
  return vec4(mix(c0, inkedCol, smoothstep(0.05, 0.45, jetA)), a);
}`,
});
