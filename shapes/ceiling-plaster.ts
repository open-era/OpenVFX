// Architectural ceiling plaster slab and branching horizontal fracture shapes for destruction.ceiling-plaster-crack.
import { defineShape } from '../core/define.ts';

/** A plastered ceiling slab with subtle stucco texture and a chipping underside edge as fractures spread. */
export const ceilingSlab = defineShape({
  name: 'ceiling-slab',
  about: 'A plastered ceiling slab with stucco texture and a chipping underside edge: c0 body, c1 stucco highlight, c2 chipped underside cornice.',
  params: {
    progress: 0,
    jagged: 1,
    thickness: 0.76,
    reveal: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev <= 0.005) return vec4(0.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float solidMode = clamp(p_solid, 0.0, 1.0);
  float ph = fract(p_phase) * 19.3 + 1.7;

  // Slightly broken plaster ends on left and right so the slab reads as a ceiling section, not a sterile box.
  float sideId = uv.x < 0.0 ? 1.3 : 4.7;
  float endChip = (vnoise(vec2(uv.y * 4.2 + ph, sideId)) - 0.5) * 0.11 * p_jagged;
  float halfX = 0.89 * rev + endChip * rev;
  float dx = abs(uv.x) - halfX;

  // Underside chips upward along the active crack zone as plaster chunks break free.
  float spallZone = smoothstep(0.84 * prog + 0.06, 0.06, abs(uv.x)) * prog;
  float chipA = vnoise(vec2(uv.x * 5.4 + ph, 2.3)) - 0.34;
  float chipB = vnoise(vec2(uv.x * 11.5 + ph * 1.7, 5.9)) - 0.42;
  float chipNotch = (max(0.0, chipA) * 0.24 + max(0.0, chipB) * 0.14) * p_jagged * spallZone;
  float centerBreak = (1.0 - smoothstep(0.0, 0.24, abs(uv.x))) * 0.14 * prog * p_jagged;

  float midY = 0.14;
  float yTop = mix(midY, clamp(p_thickness, 0.35, 0.92), rev);
  float yBot = mix(midY, -0.52 + chipNotch + centerBreak, rev);
  float dy = max(uv.y - yTop, yBot - uv.y);

  vec2 q = vec2(dx, dy);
  float d = length(max(q, vec2(0.0))) + min(max(dx, dy), 0.0);

  float aSoft = fill(d);
  float aFlat = PIXEL > 0.0 ? fill(d) : step(0.5, aSoft);
  float a = mix(aSoft, aFlat, solidMode) * step(0.01, rev);

  // Subtle architectural plaster stucco grain, recessed joint lines and underside moulding bevel using c0, c1, c2.
  float grain = vnoise(uv * vec2(9.0, 4.5) + vec2(ph * 0.7, 2.1));
  float fine = vnoise(uv * vec2(22.0, 10.5) + vec2(ph * 1.3, 6.7));
  float tex = clamp(grain * 0.6 + fine * 0.4, 0.0, 1.0);
  float underBand = (1.0 - smoothstep(0.0, 0.38, uv.y - yBot));
  float corniceStep = (1.0 - smoothstep(0.0, 0.06, abs((uv.y - yBot) - 0.22)));
  float topBevel = (1.0 - smoothstep(0.0, 0.36, yTop - uv.y));

  vec3 col = mix(c0, c1, 0.22 + 0.5 * tex + 0.22 * topBevel);
  col = mix(col, c2, clamp(underBand * (0.48 + 0.36 * spallZone) + corniceStep * 0.28, 0.0, 0.92));

  // Scale ink distance slightly so the slab outline stays crisp without swallowing thin ceiling ends.
  vec3 outCol = inked(col, d * 1.25);
  return vec4(outCol, a);
}`,
});

/** Jagged horizontal ceiling fracture with upward and downward forked plaster cracks and spalling pockets. */
export const ceilingCracks = defineShape({
  name: 'ceiling-cracks',
  about: 'Branching jagged plaster cracks spreading horizontally across a ceiling: c0 main fissure core, c1 fracture rim, c2 branch highlight.',
  params: {
    progress: 1,
    width: 0.042,
    branches: 5,
    jagged: 1,
    phase: 0,
    solid: 0,
  },
  thin: 'width',
  glsl: `float cplSdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float cplNodeY(float idx, float jagged, float ph) {
  float h = hash21(vec2(mod(idx, 16.0) * 3.17 + 0.7, ph));
  float centerPin = abs(idx - 4.0) < 0.5 ? -0.02 : 0.06 + (h - 0.5) * 0.38 * jagged;
  return centerPin;
}

float cplMainY(float x, float halfW, float jagged, float ph) {
  float f = clamp((x / max(halfW, 1e-4) + 1.0) * 4.0, 0.0, 7.999);
  float i0 = floor(f);
  float t = fract(f);
  return mix(cplNodeY(i0, jagged, ph), cplNodeY(i0 + 1.0, jagged, ph), t);
}

vec4 shape(vec2 uv) {
  float prog = clamp(p_progress, 0.0, 1.0);
  if (p_width <= 0.008 || prog <= 0.005) return vec4(0.0);

  float solidMode = clamp(p_solid, 0.0, 1.0);
  float asp = max(ASPECT, 0.5);
  vec2 p = vec2(uv.x * asp, uv.y);
  float halfW = asp * 0.86;
  float reach = halfW * prog;
  float ph = fract(p_phase) * 23.1 + 2.9;

  // Main horizontal jagged ceiling fissure spanning left and right from the origin.
  float dMain = 9.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ax = (fi * 0.25 - 1.0) * halfW;
    float bx = ((fi + 1.0) * 0.25 - 1.0) * halfW;
    float ay = cplNodeY(fi, p_jagged, ph);
    float by = cplNodeY(fi + 1.0, p_jagged, ph);
    float x0 = clamp(ax, -reach, reach);
    float x1 = clamp(bx, -reach, reach);
    if (abs(x1 - x0) > 1e-4) {
      float t0 = (x0 - ax) / max(bx - ax, 1e-5);
      float t1 = (x1 - ax) / max(bx - ax, 1e-5);
      vec2 a = vec2(x0, mix(ay, by, t0));
      vec2 b = vec2(x1, mix(ay, by, t1));
      dMain = min(dMain, cplSdSeg(p, a, b));
    }
  }

  // Secondary forked cracks shooting upward into the plaster slab and downward through the ceiling underside.
  float nBranches = clamp(floor(p_branches + 0.5), 2.0, 8.0);
  float dBranch = 9.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < nBranches) {
      float h1 = hash21(vec2(fi * 5.3 + 1.1, ph));
      float h2 = hash21(vec2(fi * 9.7 + 3.4, ph));
      float h3 = hash21(vec2(fi * 13.1 + 6.2, ph));
      float frac = (fi + 0.5) / nBranches;
      float bx = ((frac * 2.0 - 1.0) * 0.78 + (h1 - 0.5) * 0.14) * halfW;
      float startProg = abs(bx) / max(halfW, 0.01) * 0.78;
      float bProg = clamp((prog - startProg) / 0.34, 0.0, 1.0);
      if (bProg > 0.01) {
        float by = cplMainY(bx, halfW, p_jagged, ph);
        vec2 root = vec2(bx, by);
        float dirY = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        float slant = (bx >= 0.0 ? 1.0 : -1.0) * (0.28 + 0.44 * h2) + (h3 - 0.5) * 0.34;
        vec2 dir = normalize(vec2(slant, dirY * (0.68 + 0.32 * h2)));
        float bLen = (dirY > 0.0 ? (0.42 + 0.24 * h3) : (0.44 + 0.22 * h3)) * bProg;
        vec2 tip = root + dir * bLen;
        // Keep upward forks inside the plaster ceiling slab top and downward forks at the underside lip.
        tip.y = clamp(tip.y, -0.68, 0.68);
        vec2 perp = vec2(-dir.y, dir.x);
        vec2 mid = mix(root, tip, 0.48) + perp * ((h1 - 0.5) * 0.26 * p_jagged * bProg);
        mid.y = clamp(mid.y, -0.66, 0.66);
        float segD = min(cplSdSeg(p, root, mid), cplSdSeg(p, mid, tip));
        float alongFrac = clamp(length(p - root) / max(length(tip - root), 0.05), 0.0, 1.0);
        // Taper branch slightly thinner toward its hairline fracture tip.
        float tipBias = alongFrac * p_width * 0.28;
        dBranch = min(dBranch, segD + tipBias);
      }
    }
  }

  // Central spall notch where the first plaster flake pops loose.
  vec2 spallPos = vec2(0.0, cplNodeY(4.0, p_jagged, ph) - 0.07);
  float spallRad = p_width * (1.15 + 0.75 * p_jagged) * smoothstep(0.15, 0.62, prog);
  float dSpall = length((p - spallPos) * vec2(0.76, 1.15)) - spallRad;

  float tipTaper = smoothstep(reach + 0.04, reach * 0.2, abs(p.x));
  float shutFade = smoothstep(0.006, 0.018, p_width);
  float minFlatW = max(0.02, 0.6 * PIXEL) * shutFade;
  float wBase = mix(p_width, max(p_width, minFlatW), solidMode) * shutFade;
  float wMain = wBase * (0.44 + 0.68 * tipTaper);
  float wBranch = wBase * 0.62;

  float sMain = min(dMain - wMain, dSpall);
  float sBranch = dBranch - wBranch;
  float dCore = min(sMain, sBranch);
  float rimW = wBase * mix(0.85, 0.65, solidMode);
  float dRim = dCore - rimW;

  float coreSoft = fillw(dCore, max(wBase * 1.8, 0.032));
  float rimSoft = fillw(dRim, max((wBase + rimW) * 1.8, 0.05));
  float haloSoft = EDGE * 0.24 * halo(max(dCore, 0.0), wBase * 1.9 + 0.03);

  float aSoft = clamp(max(max(coreSoft, rimSoft * 0.9), haloSoft), 0.0, 1.0);
  float aFlat = PIXEL > 0.0
    ? max(stroke(dMain, wMain + rimW * 0.6), stroke(dBranch, wBranch + rimW * 0.5))
    : step(0.5, max(coreSoft, rimSoft));
  aFlat = max(aFlat, solidMode > 0.5 && dSpall < rimW * 0.5 ? 1.0 : 0.0);
  float a = mix(aSoft, aFlat, solidMode) * shutFade;

  // Paint fissure spine with c0, fractured plaster lip with c1, and secondary branches with c2.
  float isMain = step(sMain, sBranch + 0.005);
  float inCore = (1.0 - smoothstep(-0.008, 0.014, dCore));
  vec3 rimCol = mix(c2, c1, isMain * 0.7 + 0.2);
  vec3 col = mix(rimCol, c0, inCore);
  vec3 outCol = mix(col, inked(col, dRim * 1.45), solidMode * 0.65);

  return vec4(outCol, a);
}`,
});
