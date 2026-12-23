// A centric diatom valve: a round, finely perforated disc with radial symmetry, turning about its centre.
// c0 is the shaded body plate, c1 the raised ribs and lit areas, c2 the light seen through the pores and sheen.
import { defineShape } from '../core/define.ts';

export const diatomValve = defineShape({
  name: 'diatom-valve',
  about: 'A round perforated diatom valve turning about its centre, its ribs catching a fixed light. Spin it with turn.',
  params: { sectors: 12, striae: 24, rings: 8, turn: 0.85, shimmer: 3.4, pore: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float spin = PLAY * 6.2831853 + T * p_turn;
  vec2 q = rot2(-spin) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float nSec = max(4.0, floor(p_sectors + 0.5));
  float nStr = max(8.0, floor(p_striae + 0.5));
  float nRng = max(3.0, floor(p_rings + 0.5));

  // A fixed lamp from the upper left: its light sweeps across the ribs as the valve turns.
  vec2 L = normalize(vec2(-0.55, 0.83));
  float lAng = atan(L.y, L.x);
  float face = clamp(0.5 + 0.5 * dot(normalize(uv + vec2(1e-5, 0.0)), L), 0.0, 1.0);

  // Scalloped valve edge: one soft lobe per sector, fine marginal teeth along it.
  float edgeR = 0.905 + 0.014 * cos(ang * nSec) + 0.010 * cos(ang * nStr);
  float d = r - edgeR;

  // Polar lattice of areolae (pores).
  float sAng = ang / 6.2831853 * nStr;
  float sa = fract(sAng + 0.5) - 0.5;
  float ringPos = r * nRng;
  float sr = fract(ringPos) - 0.5;
  float rr = max(r, 0.05);
  float arc = sa * 6.2831853 / nStr * rr;
  float rad = sr / nRng;
  float cell = min(0.5 * 6.2831853 / nStr * rr, 0.5 / nRng);
  float poreR = cell * (0.20 + 0.62 * p_pore);
  float poreD = length(vec2(arc, rad)) - poreR;

  // Costae: concentric ring walls and radial ribs between stria columns.
  float ringEdge = abs(sr) / nRng;
  float strEdge = (0.5 - abs(sa)) * 6.2831853 / nStr * rr;
  float rib = max((1.0 - smoothstep(0.004, 0.016, ringEdge)), (1.0 - smoothstep(0.003, 0.014, strEdge)) * 0.9);

  // Rib walls facing the lamp glint; the rest fall into the body shade.
  float catchLit = pow(abs(sin(ang + spin - lAng)), 3.0);

  vec3 rgb = mix(c0, c1, 0.05 + 0.32 * face);
  rgb = mix(rgb, mix(c1, c2, 0.20 + 0.75 * catchLit), rib * (0.50 + 0.50 * face));

  // Pores over the main band: light through each perforation, a lit collar and a slow twinkle.
  float zone = smoothstep(0.145, 0.195, r) * (1.0 - smoothstep(edgeR - 0.075, edgeR - 0.052, r));
  float hole = fillw(poreD, 0.38) * zone;
  float collar = stroke(poreD, 0.004) * zone;
  float cellSeed = hash21(vec2(mod(floor(sAng + 0.5), 64.0), mod(floor(ringPos), 32.0)) + 0.13 * floor(PLAY * 89.0));
  float tw = 0.5 + 0.5 * sin(T * p_shimmer + 6.2831853 * cellSeed);
  float flash = pow(tw, 8.0);
  vec3 poreCol = mix(c2, c1, 0.03 + 0.14 * face);
  poreCol = mix(poreCol, c1, flash * 0.55);
  rgb = mix(rgb, poreCol, hole);
  rgb = mix(rgb, mix(c1, c2, 0.25 + 0.70 * catchLit), collar * 0.8);

  // Central rosette: accents spokes, a ring of small pores and a bright boss.
  float cm = 1.0 - smoothstep(0.165, 0.195, r);
  vec3 centre = mix(c0, c1, 0.14 + 0.44 * face);
  centre = mix(centre, c2, smoothstep(0.70, 0.96, cos(ang * nSec)) * 0.70 * (0.45 + 0.55 * face));
  float rosAng = fract(ang / 6.2831853 * nSec + 0.5) - 0.5;
  float rosD = length(vec2(rosAng * 6.2831853 / nSec * 0.105, r - 0.108)) - 0.017;
  centre = mix(centre, c2, fillw(rosD, 0.22) * 0.90);
  centre = mix(centre, c1, stroke(rosD, 0.0035) * 0.55);
  float bossD = r - 0.045;
  centre = mix(centre, c2, fillw(bossD, 0.18) * 0.90);
  centre = mix(centre, c1, stroke(bossD, 0.0045) * 0.60);
  rgb = mix(rgb, centre, cm);

  // Outer rim: a bright ring line, marginal spinules and a lit band inside the scalloped edge.
  rgb = mix(rgb, mix(c1, c2, 0.25 + 0.75 * catchLit), stroke(r - (edgeR - 0.05), 0.006) * 0.85);
  float spinArc = sa * 6.2831853 / nStr * (edgeR - 0.026);
  float spinD = length(vec2(spinArc, r - (edgeR - 0.026))) - 0.008;
  rgb = mix(rgb, c2, fillw(spinD, 0.12) * (0.45 + 0.55 * face) * 0.90);
  rgb = mix(rgb, mix(c1, c2, 0.30 + 0.45 * face), smoothstep(edgeR - 0.042, edgeR - 0.014, r) * 0.60);

  float a = max(fillw(d, 0.22), EDGE * 0.30 * halo(max(d, 0.0), 0.045));
  return vec4(inked(rgb, d), a);
}`,
});

// The shimmer of the same valve: bright glints in the pores and a pulsing boss, turning with the plate.
// c0 is the hot glint, c1 the warm falloff, c2 the deep body role for the faintest sparkles.
export const diatomGlint = defineShape({
  name: 'diatom-glint',
  about: 'Light glints twinkling in the pores of the diatom valve. Give it the same parameters and turn as the valve.',
  params: { sectors: 12, striae: 24, rings: 8, turn: 0.85, shimmer: 3.4, pore: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float spin = PLAY * 6.2831853 + T * p_turn;
  vec2 q = rot2(-spin) * uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float nSec = max(4.0, floor(p_sectors + 0.5));
  float nStr = max(8.0, floor(p_striae + 0.5));
  float nRng = max(3.0, floor(p_rings + 0.5));
  vec2 L = normalize(vec2(-0.55, 0.83));
  float face = clamp(0.5 + 0.5 * dot(normalize(uv + vec2(1e-5, 0.0)), L), 0.0, 1.0);

  float edgeR = 0.905 + 0.014 * cos(ang * nSec) + 0.010 * cos(ang * nStr);
  float sAng = ang / 6.2831853 * nStr;
  float sa = fract(sAng + 0.5) - 0.5;
  float ringPos = r * nRng;
  float sr = fract(ringPos) - 0.5;
  float rr = max(r, 0.05);
  float arc = sa * 6.2831853 / nStr * rr;
  float rad = sr / nRng;
  float cell = min(0.5 * 6.2831853 / nStr * rr, 0.5 / nRng);
  float poreR = cell * (0.20 + 0.62 * p_pore);
  float pd = length(vec2(arc, rad));
  float zone = smoothstep(0.145, 0.195, r) * (1.0 - smoothstep(edgeR - 0.075, edgeR - 0.052, r));

  float cellSeed = hash21(vec2(mod(floor(sAng + 0.5), 64.0), mod(floor(ringPos), 32.0)) + 0.13 * floor(PLAY * 89.0));
  float tw = 0.5 + 0.5 * sin(T * p_shimmer + 6.2831853 * cellSeed);
  float lit = tw * (0.35 + 0.65 * face);
  float flash = pow(tw, 4.0) * (0.35 + 0.65 * face);

  float spot = fillw(pd - poreR * 0.78, 0.24) * zone;
  float glowD = pd - poreR * 1.25;
  float glowA = EDGE * 0.40 * halo(max(glowD, 0.0), max(poreR * 1.15, 0.012)) * zone;
  float a = max(spot * flash, glowA * flash);

  // Hot central boss and its slow pulse.
  float cBoss = 1.0 - smoothstep(0.032, 0.070, r);
  float cTw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(T * p_shimmer * 0.65 + 1.7), 4.0);
  a = max(a, cBoss * cTw * (0.40 + 0.60 * face));

  // Keep the far side and the troughs of the twinkle dark, and hold crisp spots in the flat themes.
  a *= smoothstep(0.05, 0.32, lit);
  if (EDGE < 0.2) a = step(0.34, a);

  vec3 rgb = mix(c1, c0, clamp(flash * 1.6 + cBoss * cTw, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(1.0 - flash * 1.6, 0.0, 1.0) * 0.25);
  return vec4(rgb, a);
}`,
});
