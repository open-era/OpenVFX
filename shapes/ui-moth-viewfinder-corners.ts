// Shapes for ui.moth-viewfinder-corners:
// 1) mothViewfinderCorners: four glowing L-shaped viewfinder corner brackets that light up outward from each
//    corner, with an inner trim line, a corner lock pip and a soft bloom that flares on the snap.
// 2) viewfinderMoth: a luminous moth seen from above with sweeping forewings, rounded hindwings, eyespots,
//    a plump body and curled feelers; its wings open and fold with `open` and its bloom with `shine`.
// Only c0, c1 and c2 are painted, so every theme and game recolour holds.
import { defineShape } from '../core/define.ts';

export const mothViewfinderCorners = defineShape({
  name: 'moth-viewfinder-corners',
  about: 'Four glowing L-shaped viewfinder corner brackets traced outward from each corner, with an inner trim line, a lock pip and a bloom flare.',
  params: { hw: 0.62, hh: 0.5, arm: 0.24, thick: 0.07, reach: 1, flash: 0, solid: 0 },
  thin: 'thick',
  glsl: `float cornerBox(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float reach = clamp(p_reach, 0.0, 1.0);
  float flash = clamp(p_flash, 0.0, 1.6);
  float solid = clamp(p_solid, 0.0, 1.0);
  float thick = p_thick * (1.0 + 0.32 * solid);
  if (thick <= 0.0015 || reach <= 0.001) return vec4(c0, 0.0);
  vec2 q = abs(uv);
  float w = max(thick, PIXEL * 1.4);
  float len = max(p_arm * reach, w * 0.5);

  // Horizontal arm runs inward along the top edge, vertical arm down the side edge from the frame corner.
  float dH = cornerBox(q, vec2(p_hw - len * 0.5, p_hh - w * 0.5), vec2(len * 0.5, w * 0.5));
  float dV = cornerBox(q, vec2(p_hw - w * 0.5, p_hh - len * 0.5), vec2(w * 0.5, len * 0.5));
  float dB = min(dH, dV);

  // Inner trim: a finer parallel L tucked inside each corner.
  float tw = max(w * 0.34, PIXEL * 0.9);
  float inset = w * 1.68;
  float tLen = max(len * 0.56, tw);
  float dTH = cornerBox(q, vec2(p_hw - inset - tLen * 0.5, p_hh - inset), vec2(tLen * 0.5, tw * 0.5));
  float dTV = cornerBox(q, vec2(p_hw - inset, p_hh - inset - tLen * 0.5), vec2(tw * 0.5, tLen * 0.5));
  float dT = min(dTH, dTV);

  // Lock pip that swells at the corner when the frame snaps shut.
  float dPip = length(q - vec2(p_hw, p_hh)) - w * (0.26 + 0.24 * reach + 0.50 * flash);

  // Band paint: hot spine down the middle, main colour across the body, deep shade on the edges.
  float across = clamp(abs(dB + w * 0.5) / max(w * 0.5, 1e-4), 0.0, 1.0);
  vec3 bcol = mix(c1, c0, smoothstep(0.20, 0.46, across));
  bcol = mix(bcol, c2, smoothstep(0.58, 0.86, across));
  bcol = mix(bcol, c1, clamp(0.34 * flash, 0.0, 0.7));
  vec3 tcol = mix(c2, c1, clamp(0.22 * flash + 0.1, 0.0, 0.75));
  vec3 pcol = mix(c1, c0, 0.28 * (1.0 - clamp(flash, 0.0, 1.0)));

  float aBody = fillw(dB, w * 1.7);
  float aTrim = fillw(dT, tw * 1.7) * step(0.2, reach);
  float aPip = fillw(dPip, w * 1.2) * step(0.28, reach);

  // Soft bloom around the bracket, switched off in the flat themes and flaring on the snap.
  float soft = clamp(EDGE, 0.0, 1.0) * (1.0 - solid);
  float gR = w * (1.6 + 0.9 * flash);
  float glow = soft * (0.4 * halo(max(dB, 0.0), gR) + 0.22 * halo(max(dT, 0.0), tw * 2.0) + 0.16 * flash * halo(max(dB, 0.0), gR * 1.1));
  vec3 gcol = mix(c2, c0, 0.4);
  gcol = mix(gcol, c1, clamp(0.4 * flash, 0.0, 0.75));

  // Composite back to front: bloom, trim, bracket band, corner pip.
  vec3 pm = gcol * glow;
  float a = glow;
  pm = tcol * aTrim + pm * (1.0 - aTrim);
  a = aTrim + a * (1.0 - aTrim);
  pm = bcol * aBody + pm * (1.0 - aBody);
  a = aBody + a * (1.0 - aBody);
  pm = pcol * aPip + pm * (1.0 - aPip);
  a = aPip + a * (1.0 - aPip);
  return vec4(pm / max(a, 1e-4), clamp(a, 0.0, 1.0));
}`,
});

export const viewfinderMoth = defineShape({
  name: 'viewfinder-moth',
  about: 'A luminous moth with sweeping forewings, rounded hindwings, eyespots, a plump body and curled feelers.',
  params: { open: 1, shine: 1, grow: 1 },
  glsl: `float wingEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}

vec4 shape(vec2 uv) {
  float SCALE = 1.28;
  float open = clamp(p_open, 0.0, 1.0);
  float grow = clamp(p_grow, 0.0, 1.0);
  if (grow <= 0.01) return vec4(c0, 0.0);
  vec2 q = vec2(abs(uv.x), uv.y) * (SCALE / grow);
  float pxq = (PIXEL * SCALE) / grow;
  float solid = clamp(EDGE, 0.0, 1.0);

  // Forewings sweep up and out from the shoulders as the wings open.
  float ang = mix(1.02, 0.42, open);
  float wLen = mix(0.34, 0.60, open);
  float ca = cos(ang), sa = sin(ang);
  vec2 wq = q - vec2(0.20, 0.10);
  vec2 wl = vec2(wq.x * ca + wq.y * sa, -wq.x * sa + wq.y * ca);
  float dFore = wingEllipse(wl, vec2(wLen * 0.58, 0.02), vec2(wLen * 0.62, mix(0.13, 0.215, open)));

  // Hindwings swing down under the forewings, shorter and rounder.
  float angH = ang - 0.95;
  float hLen = mix(0.20, 0.40, open);
  float caH = cos(angH), saH = sin(angH);
  vec2 hq = q - vec2(0.14, -0.04);
  vec2 hl = vec2(hq.x * caH + hq.y * saH, -hq.x * saH + hq.y * caH);
  float dHind = wingEllipse(hl, vec2(hLen * 0.56, 0.0), vec2(hLen * 0.60, 0.16));
  float dWing = min(dFore, dHind);

  // Plump body capsule and round head, a little bolder in pixel art.
  float bodyR = max(0.085, pxq * 0.5);
  float headR = max(0.095, pxq * 0.55);
  float dBody = length(vec2(q.x, max(abs(q.y + 0.06) - 0.24, 0.0))) - bodyR;
  float dHead = length(q - vec2(0.0, 0.26)) - headR;
  float dTrunk = min(dBody, dHead);
  float dMain = min(dWing, dTrunk);

  // Wing paint: root in the deep shade, outer wing in the main colour, hot tips and eyespots.
  float wfrac = clamp(wl.x / max(wLen, 1e-3), 0.0, 1.25);
  vec3 fcol = mix(c2, c0, smoothstep(0.16, 0.60, wfrac));
  fcol = mix(fcol, c1, smoothstep(0.84, 1.15, wfrac));
  float hfrac = clamp(hl.x / max(hLen, 1e-3), 0.0, 1.25);
  vec3 hcol = mix(c2, c0, smoothstep(0.12, 0.55, hfrac));
  hcol = mix(hcol, c1, smoothstep(0.86, 1.25, hfrac));
  vec3 wingCol = dFore < dHind ? fcol : hcol;

  float spotF = length(wl - vec2(wLen * 0.70, 0.02)) - 0.078;
  float spotH = length(hl - vec2(hLen * 0.62, 0.0)) - 0.052;
  float dSpot = min(spotF, spotH);
  wingCol = mix(wingCol, c1, 1.0 - smoothstep(-0.016, 0.016, dSpot));

  vec3 mainCol = mix(wingCol, mix(c2, c1, smoothstep(-0.15, 0.20, q.y)), 1.0 - smoothstep(-0.02, 0.02, dTrunk));

  // Curled feelers with glowing tips.
  float antW = max(0.032, pxq * 0.5);
  float ay = q.y - 0.34;
  float ax = 0.045 + 1.65 * ay * ay;
  float dFeel = abs(q.x - ax) - antW;
  dFeel = max(dFeel, max(0.01 - ay, ay - 0.37));
  float dTip = length(q - vec2(0.264, 0.704)) - max(0.05, pxq * 0.3);
  float dAnt = min(dFeel, dTip);

  float uvd = (dMain * grow) / SCALE;
  if (min(uvd, (dAnt * grow) / SCALE) > 0.25 * grow) return vec4(c0, 0.0);
  float aMain = fill(uvd);
  float aAnt = fillw((dAnt * grow) / SCALE, 0.085 * grow);
  vec3 inkMain = inked(mainCol, uvd);

  // Soft glow around the wings, scaled by the theme's edge softness and the moth's shine.
  float light = solid * clamp(p_shine, 0.0, 1.6) * halo(max(uvd, 0.0), 0.2 * grow) * 0.55;
  vec3 glowCol = mix(c0, c1, 0.5);

  vec3 pm = glowCol * light;
  float a = light;
  pm = inkMain * aMain + pm * (1.0 - aMain);
  a = aMain + a * (1.0 - aMain);
  pm = c1 * aAnt + pm * (1.0 - aAnt);
  a = aAnt + a * (1.0 - aAnt);
  return vec4(pm / max(a, 1e-4), clamp(a, 0.0, 1.0));
}`,
});
