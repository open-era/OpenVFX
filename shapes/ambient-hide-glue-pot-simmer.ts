// Custom WGSL-portable shapes for ambient.hide-glue-pot-simmer:
// - burnerBase: low circular burner grate with gently breathing flame tongues under the pot.
// - waterJacket: double-walled outer water jacket pot with side handles, annular water rim and rising thermal convection glow.
// - innerGluePot: nested inner glue pot with a prominent elliptical hide-glue pool shifting from pale straw to honey amber.
//
// Every animated phase uses U (0..1 per period) with integer turn counts so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

/** Low circular burner plate and undulating flame tongues heating the water jacket from below. */
export const burnerBase = defineShape({
  name: 'glue-pot-burner',
  about: 'A low workshop burner ring with gentle rising flame tongues: c0 flame body, c1 hot flame cores, c2 burner grate.',
  params: {
    /** Flame height and brightness multiplier, 0..2. */
    flame: 1,
    /** Warm-up progress, 0..1. */
    heat: 1,
    /** Per-play random phase in 0..1. */
    phase: 0,
    /** 1 for reduced motion (steady flames, no flicker). */
    calm: 0,
    /** 1 for flat/pixel themes (opaque inked body, no translucent glow). */
    solid: 0,
  },
  glsl: `
vec4 glueOverB(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float fl = clamp(p_flame, 0.0, 2.0);
  float ht = clamp(p_heat, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Soft under-burner radiant pool in soft themes.
  vec2 gq = (uv - vec2(0.0, -0.02)) / vec2(0.95, 0.56);
  float gDist = length(gq);
  float glowA = (1.0 - S) * EDGE * 0.52 * ht * clamp(fl, 0.2, 1.4) * halo(max(gDist - 0.15, 0.0), 0.85);
  vec4 col = vec4(mix(c0, c1, 0.35 * clamp(1.0 - gDist, 0.0, 1.0)), glowA);

  // Cast-metal burner ring / grate base sitting below the jacket.
  vec2 bq = (uv - vec2(0.0, -0.34)) / vec2(0.78, 0.28);
  float dPlate = (length(bq) - 1.0) * 0.28;
  float plateA = fill(dPlate);
  vec2 wq = (uv - vec2(0.0, -0.30)) / vec2(0.58, 0.16);
  float well = (1.0 - smoothstep(0.3, 1.0, length(wq)));
  vec3 plateC = mix(c2, mix(c0, c1, 0.38), well * (0.35 + 0.45 * ht));
  col = glueOverB(vec4(inked(plateC, dPlate), plateA), col);

  // Seven low flame tongues curving gently up around the pot bottom.
  float flameOn = step(mix(0.01, 0.08, S), fl);
  float fAlpha = 0.0;
  float fCore = 0.0;
  float fMinD = 10.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float norm = (fi - 3.0) / 3.0;
    float bx = norm * 0.58;
    float by = -0.30 + (1.0 - norm * norm) * 0.07;
    float sway = motion * 0.055 * sin(TURN * U * 2.0 + fi * 1.63 + p_phase * TURN);
    float breath = 0.86 + 0.16 * motion * sin(TURN * U * 2.0 + fi * 2.17 + p_phase * TURN);
    float fh = (0.38 + 0.17 * (1.0 - abs(norm))) * (0.45 + 0.55 * fl) * (0.3 + 0.7 * ht) * breath;
    float fw = (0.125 - 0.02 * abs(norm)) * (0.75 + 0.25 * clamp(fl, 0.3, 1.6));
    vec2 lp = uv - vec2(bx, by);
    float ny = clamp(lp.y / max(fh, 1e-4), 0.0, 1.0);
    float bend = sway * ny * ny + norm * 0.07 * ny;
    float wAt = max(fw * (1.0 - 0.78 * ny * ny) * (0.65 + 0.35 * sin(ny * 3.14159)), px * 0.75);
    vec2 tp = vec2((lp.x - bend) / max(wAt, 1e-4), (lp.y - fh * 0.46) / max(fh * 0.54, 1e-4));
    float dFlame = (length(tp) - 1.0) * min(wAt, fh * 0.54);
    fMinD = min(fMinD, dFlame);
    float aF = max(fillw(dFlame, 0.35), (1.0 - S) * EDGE * 0.42 * halo(max(dFlame, 0.0), 0.11));
    fAlpha = max(fAlpha, aF);
    vec2 cp = vec2((lp.x - bend * 0.6) / max(wAt * 0.52, 1e-4), (lp.y - fh * 0.30) / max(fh * 0.34, 1e-4));
    float dCore = (length(cp) - 1.0) * min(wAt * 0.52, fh * 0.34);
    fCore = max(fCore, fillw(dCore, 0.25));
  }
  vec3 flameRgb = mix(c0, c1, clamp(fCore * 0.88 + 0.15 * ht, 0.0, 1.0));
  vec3 flameFinal = mix(flameRgb, inked(flameRgb, fMinD), S * 0.85);
  col = glueOverB(vec4(flameFinal, clamp(fAlpha * flameOn, 0.0, 1.0)), col);
  return col;
}`,
});

/** Double-walled outer water jacket pot with handles, visible water mouth and slow thermal warmth rising upward. */
export const waterJacket = defineShape({
  name: 'glue-pot-jacket',
  about: 'Outer water jacket vessel with side ear handles, annular water bath and rising heated water glow: c0 jacket vessel, c1 rising base warmth, c2 conducted metal/water glow.',
  params: {
    /** Vessel fullness / height adjustment, 0.6..1.5. */
    depth: 1,
    /** Height of the rising warm water front from base to rim, 0..1.2. */
    heat: 0.75,
    /** Convection wave vigour, 0..2. */
    wave: 1,
    /** Per-play random phase in 0..1. */
    phase: 0,
    /** 1 for reduced motion. */
    calm: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 glueOverJ(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float glueRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float ht = clamp(p_heat, 0.0, 1.2);
  float wv = clamp(p_wave, 0.0, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Broad, sturdy double-boiler outer pot with gentle rounded belly and wide rolled mouth.
  float yBot = -0.80;
  float yTop = 0.54;
  float yn = clamp((uv.y - yBot) / (yTop - yBot), 0.0, 1.0);
  float belly = 0.66 + 0.08 * sin(yn * 3.14159) - 0.02 * yn;
  vec2 bodyC = vec2(0.0, 0.5 * (yBot + yTop));
  vec2 bodyB = vec2(belly, 0.5 * (yTop - yBot));
  float dBody = glueRoundBox(uv - bodyC, bodyB, 0.16);

  // Side loop handles at upper shoulders so the silhouette reads immediately as a craft pot.
  vec2 hp = vec2(abs(uv.x) - 0.69, uv.y - 0.14);
  float dHandleOuter = (length(hp / vec2(0.19, 0.22)) - 1.0) * 0.19;
  float dHandleInner = (length(hp / vec2(0.10, 0.13)) - 1.0) * 0.10;
  float dHandles = max(max(dHandleOuter, -dHandleInner), -dBody + 0.02);

  // Wide rolled outer rim ellipse at top of the water jacket.
  vec2 rimP = (uv - vec2(0.0, yTop - 0.03)) / vec2(0.72, 0.21);
  float dRim = (length(rimP) - 1.0) * 0.21;
  float dOuter = min(min(dBody, dRim), dHandles);

  // Soft radiant heat aura outside the pot walls in soft themes.
  float auraA = (1.0 - S) * EDGE * 0.38 * clamp(ht, 0.2, 1.0) * halo(max(dBody, 0.0), 0.22) * (1.0 - 0.4 * yn);
  vec4 col = vec4(mix(c1, c2, 0.45 * yn), auraA);

  // Side handles in vessel tone c0 with warm bottom bounce c1.
  float handleA = fillw(dHandles, 0.45);
  vec3 handleC = mix(c0, c1, 0.3 * clamp(ht, 0.0, 1.0) * (1.0 - yn));
  col = glueOverJ(vec4(inked(handleC, dHandles), handleA), col);

  // Main outer water-jacket vessel body.
  float bodyA = fill(min(dBody, dRim));
  float wave1 = sin(uv.x * 6.5 + TURN * U * motion + p_phase * TURN);
  float wave2 = cos(uv.x * 11.5 - TURN * U * 2.0 * motion + p_phase * 2.3);
  float ripple = 0.048 * (0.4 + 0.6 * wv) * (wave1 + 0.45 * wave2);
  float front = clamp(0.14 + 0.72 * ht, 0.12, 0.94) + ripple;

  // Upward-travelling convection wave bands climbing steadily from base to rim once per cycle.
  float riseWave = 0.5 + 0.5 * sin((yn * 2.2 - U * motion) * TURN + 0.45 * sin(uv.x * 7.0 + p_phase * TURN));
  float plume = 0.5 + 0.5 * sin(uv.x * 8.5 + 1.1 * sin(yn * 4.5 - TURN * U * motion + p_phase * TURN));
  float convect = (0.55 * riseWave + 0.45 * plume) * (0.35 + 0.45 * clamp(wv, 0.3, 1.6)) * smoothstep(front + 0.1, max(front - 0.5, 0.0), yn);

  // Thermal height shading: hot burner warmth (c1) at base -> conducted warmth (c2) mid -> cooler upper jacket (c0).
  float warmMask = mix(smoothstep(front + 0.13, front - 0.16, yn), step(yn, front), S);
  float midMask = mix(smoothstep(front + 0.28, front - 0.04, yn), step(yn, front + 0.17), S);

  float cyl = clamp(abs(uv.x) / max(belly, 0.1), 0.0, 1.0);
  vec3 coolWall = mix(c0, c2, 0.18 * (1.0 - cyl * cyl));
  vec3 midWarm = mix(c0, c2, 0.65 + 0.28 * convect);
  vec3 hotBase = mix(c2, c1, 0.46 + 0.44 * (1.0 - yn / max(front, 0.15)) + 0.2 * convect);

  vec3 wallC = mix(coolWall, midWarm, midMask * 0.88);
  wallC = mix(wallC, hotBase, warmMask);

  // Crisp thermal wavefront crest climbing up the water jacket.
  float dFront = abs(yn - front);
  float crestW = max(0.036, 1.5 * px);
  float crest = (1.0 - smoothstep(0.0, crestW, dFront)) * step(0.15, ht) * (1.0 - smoothstep(0.7, 0.95, cyl));
  wallC = mix(wallC, c1, crest * (0.52 + 0.25 * S));

  // Soft-theme outer rim contour so the silhouette stays crisp over light backgrounds too.
  float edgeRim = (1.0 - S) * smoothstep(-0.12, -0.01, dBody) * (1.0 - smoothstep(-0.02, 0.02, dBody));
  wallC = mix(wallC, c0, edgeRim * 0.45);

  // Specular metallic glint pill on the left belly.
  float dSpec = glueRoundBox(uv - vec2(-0.42, -0.08), vec2(0.055, 0.34), 0.045);
  float specMask = fillw(dSpec, 0.3) * step(dBody + 0.08, 0.0);
  wallC = mix(wallC, mix(c2, c1, 0.5), specMask * mix(0.38, 0.58, S));

  // Rolled outer rim lip and clearly visible annular simmering water ring around the inner pot!
  vec2 waterP = (uv - vec2(0.0, yTop - 0.02)) / vec2(0.62, 0.145);
  float dWaterMouth = (length(waterP) - 1.0) * 0.145;
  float rimRing = fillw(dRim, 0.35) * (1.0 - fillw(dWaterMouth, 0.3));
  vec3 rimHighlight = mix(c0, c2, 0.45 + 0.35 * clamp(ht, 0.0, 1.0));
  wallC = mix(wallC, rimHighlight, rimRing * 0.85);
  // Glowing warm water bath surface in the outer jacket mouth.
  float waterWave = 0.5 + 0.5 * sin(length(waterP) * 10.0 - TURN * U * motion + p_phase * TURN);
  vec3 waterBathC = mix(c1, c2, 0.35 + 0.45 * waterWave);
  wallC = mix(wallC, waterBathC, fillw(dWaterMouth, 0.35) * (0.72 + 0.25 * clamp(ht, 0.0, 1.0)));

  col = glueOverJ(vec4(inked(wallC, dOuter), bodyA), col);
  return col;
}`,
});

/** Small inner glue pot nested inside the water jacket, holding hide glue that shifts from pale straw to honey amber. */
export const innerGluePot = defineShape({
  name: 'glue-pot-inner',
  about: 'Nested inner glue pot and shimmering hide-glue pool: c0 honey amber glue, c1 pale straw highlight & gloss, c2 deep amber depth & metal collar.',
  params: {
    /** Shift from pale straw (0) to deep honey amber (1). */
    amber: 0.72,
    /** Concentric simmer ripple motion strength, 0..2. */
    simmer: 1,
    /** Per-play random phase in 0..1. */
    phase: 0,
    /** 1 for reduced motion. */
    calm: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 glueOverI(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float glueBoxI(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float amb = clamp(p_amber, 0.0, 1.0);
  float sim = clamp(p_simmer, 0.0, 2.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Distinct smaller inner glue pot seated proud inside the outer jacket mouth.
  float yMouth = 0.28;
  float dCup = glueBoxI(uv - vec2(0.0, -0.16), vec2(0.54 - 0.07 * clamp(-uv.y, 0.0, 1.0), 0.44), 0.14);
  vec2 lipP = (uv - vec2(0.0, yMouth)) / vec2(0.76, 0.34);
  float dLip = (length(lipP) - 1.0) * 0.34;
  float dVessel = min(dCup, dLip);

  // Soft warm amber glow rising off the glue pool in soft themes.
  vec2 glowQ = (uv - vec2(0.0, yMouth + 0.04)) / vec2(0.88, 0.50);
  float poolGlow = (1.0 - S) * EDGE * 0.48 * halo(max(length(glowQ) - 0.28, 0.0), 0.72);
  vec4 col = vec4(mix(c1, c0, 0.3 + 0.55 * amb), poolGlow);

  // Inner pot metallic body & flared lip conducting heat from the water jacket.
  float vesselA = fill(dVessel);
  float horiz = clamp(abs(uv.x) / 0.72, 0.0, 1.0);
  vec3 metalC = mix(c0, c2, 0.5 + 0.35 * horiz);
  float dColSpec = glueBoxI(uv - vec2(-0.33, -0.16), vec2(0.055, 0.24), 0.04);
  metalC = mix(metalC, c1, fillw(dColSpec, 0.25) * 0.45);
  float dRimBevel = abs(dLip + 0.048) - 0.036;
  metalC = mix(metalC, mix(c0, c1, 0.65), fillw(dRimBevel, 0.25) * 0.7);
  col = glueOverI(vec4(inked(metalC, dVessel), vesselA), col);

  // Prominent elliptical shimmering hide-glue surface tilted toward the viewer!
  vec2 pq = (uv - vec2(0.0, yMouth + 0.02)) / vec2(0.62, 0.255);
  float pr = length(pq);
  float dPool = (pr - 1.0) * 0.255;
  float poolA = fillw(dPool, 0.45);

  // Slow concentric simmer ripples pulsing across the viscous glue surface.
  float ripple = 0.5 + 0.5 * sin(pr * 11.0 - TURN * U * 2.0 * motion + p_phase * TURN + 0.7 * sin(atan(pq.y, pq.x) * 2.0));
  float rippleAmt = (0.14 + 0.18 * clamp(sim, 0.3, 1.8)) * ripple;

  // Dramatic shift from pale straw (low amb: luminous c1 -> c0) to rich honey amber (high amb: deep c0 -> c2).
  vec3 strawTone = mix(c1, c0, 0.2 + 0.25 * pr);
  vec3 honeyTone = mix(c0, c2, 0.2 + 0.62 * (1.0 - pr * 0.5));
  vec3 glueC = mix(strawTone, honeyTone, amb);
  glueC = mix(glueC, mix(c0, c1, 0.66 - 0.32 * amb), clamp(rippleAmt + 0.24 * smoothstep(0.62, 1.0, pr), 0.0, 1.0));
  float flatRing = step(0.60, ripple) * (1.0 - smoothstep(0.22, 0.92, pr));
  glueC = mix(glueC, mix(glueC, mix(c0, c1, 0.75 - 0.36 * amb), flatRing * 0.48), S);

  // Glossy curved liquid meniscus crescent along upper-left of the glue pool.
  vec2 mq = (uv - vec2(-0.17, yMouth + 0.095)) / vec2(0.28, 0.075);
  float dMeniscus = (length(mq) - 1.0) * max(0.075, px);
  float meniscusA = fillw(dMeniscus, 0.22) * step(dPool + 0.015, 0.0);
  glueC = mix(glueC, c1, meniscusA * mix(0.78, 0.94, S));

  vec2 dq = (uv - vec2(0.24, yMouth + 0.07)) / vec2(0.08, 0.036);
  float dDot = (length(dq) - 1.0) * max(0.036, px);
  glueC = mix(glueC, c1, fillw(dDot, 0.2) * step(dPool + 0.015, 0.0) * 0.78);

  // Clean inner pool border outline so the glue pool separates sharply from the metal rim.
  vec3 poolFinal = mix(glueC, inked(glueC, dPool * 1.35), S * 0.62);
  col = glueOverI(vec4(poolFinal, poolA), col);
  return col;
}`,
});
