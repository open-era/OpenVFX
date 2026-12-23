import { defineShape } from '../core/define.ts';

/** A ring of dark faceted boulders seen from a low angle, each one sinking into its own patch of ground. */
export const stoneRing = defineShape({
  name: 'stone-ring',
  about: 'A ring of dark faceted boulders on an ellipse, back to front, each shrinking down to a sliver as it sinks.',
  params: { count: 7, rock: 1, sink: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_seed;
  float n = clamp(floor(p_count + 0.5), 3.0, 8.0);
  float rx = 0.66;
  float ry = 0.33;
  vec2 mid = vec2(0.0, -0.02);
  vec3 prem = vec3(0.0);
  float acc = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h0 = hash21(vec2(fi * 1.7 + 0.37, seed * 41.0 + 1.13));
      float h1 = hash21(vec2(fi * 2.3 + 5.19, seed * 57.0 + 2.71));
      float h2 = hash21(vec2(fi * 3.1 + 9.73, seed * 23.0 + 3.37));
      float h3 = hash21(vec2(fi * 4.7 + 13.31, seed * 71.0 + 4.59));
      // Painter's order, back to front: alternate sides while stepping away from the far edge.
      float sideSign = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float orbit = sideSign * ceil(fi * 0.5);
      float a = 1.5707963 + (orbit / n) * 6.2831853 + (seed - 0.5) * 0.35 + (h0 - 0.5) * 0.13;
      float rj = 0.95 + 0.10 * h1;
      vec2 base = mid + vec2(rx * cos(a) * rj, ry * sin(a) * rj);
      // Farther boulders turn with the ground plane and sit a little smaller.
      float fs = 0.74 + 0.34 * (0.5 - 0.5 * sin(a));
      float rw = 0.15 * p_rock * fs * (0.86 + 0.26 * h2);
      float hgt0 = rw * (0.42 + 0.34 * h3);
      // Staggered sinking: each boulder goes under at its own moment.
      float sk = clamp((p_sink * 1.26 - 0.26 * h1) / 0.82, 0.0, 1.0);
      sk = sk * sk * (3.0 - 2.0 * sk);
      float hgt = hgt0 * (1.0 - 0.94 * sk);
      float ryS = rw * 0.32 + hgt * 0.5;
      float yc = ryS;
      vec2 e = uv - base - vec2(0.0, yc);
      // Quick reject outside this boulder and its shadow.
      if (abs(uv.x - base.x) < rw * 1.9 && abs(uv.y - base.y - yc * 0.5) < ryS * 1.9 + rw * 0.4) {
        // Contact shadow on the ground beneath the boulder.
        vec2 se = uv - base - vec2(0.0, -0.02 * rw);
        float sd = (length(se / vec2(rw * 1.22, rw * 0.32)) - 1.0) * rw * 0.32;
        float soft = EDGE > 0.2 ? 0.5 : 1.0;
        float scov = fillw(sd, 0.32) * soft;
        vec3 shCol = c0 * 0.42;
        prem = shCol * scov + prem * (1.0 - scov);
        acc = scov + acc * (1.0 - scov);
        // Irregular boulder silhouette.
        vec2 cir = e / max(length(e), 1e-4);
        float ang = atan(e.y, e.x);
        float wob = 1.0 + 0.14 * (vnoise(cir * 1.5 + vec2(fi * 3.7, seed * 13.0)) - 0.5)
                        + 0.05 * sin(ang * 3.0 + fi * 1.9)
                        + 0.035 * sin(ang * 5.0 + fi * 2.7 + seed * 5.0);
        float dS = (length(vec2(e.x / rw, e.y / ryS)) - wob) * min(rw, ryS);
        // Shaded front and side wall, lit from the upper left.
        float sideLit = clamp(0.5 - 0.55 * (e.x / max(rw, 0.01)) + 0.16 * (e.y / max(ryS, 0.01) - 0.5), 0.0, 1.0);
        float strata = vnoise(vec2(e.x * 17.0 + fi * 4.0, e.y * 6.0 + seed * 11.0));
        vec3 side = mix(c0 * 0.32, c0 * 0.88, 0.22 + 0.78 * sideLit);
        side *= 0.82 + 0.36 * strata;
        side = mix(side, c0 * 0.28, 0.5 * fillw(abs(strata - 0.52) - 0.045, 0.06));
        // Rounded top face.
        float tcY = yc + hgt * 0.5;
        vec2 te = e - vec2(0.0, tcY);
        vec2 tn = te / vec2(rw * 0.86, max(rw * 0.32, 1e-3));
        vec2 tcir = te / max(length(te), 1e-4);
        float wobT = 1.0 + 0.12 * (vnoise(tcir * 1.8 + vec2(fi * 6.1, seed * 29.0)) - 0.5);
        float dT = (length(tn) - wobT) * rw * 0.32;
        float topMask = fillw(max(dT, dS), 0.14);
        float tLit = clamp(0.66 - 0.52 * tn.x - 0.34 * tn.y + 0.26 * (vnoise(tn * 2.2 + vec2(fi * 3.3, seed * 15.0)) - 0.5), 0.0, 1.0);
        vec3 topC = mix(c0 * 0.58, c1, 0.32 + 0.68 * tLit);
        topC *= 0.84 + 0.30 * vnoise(tn * 5.5 + vec2(fi * 9.0, seed * 13.0));
        // Bright rim on the upper-left of the top face.
        float hlD = (length((tn - vec2(-0.32, 0.24)) / vec2(0.46, 0.36)) - 1.0) * 0.36;
        topC = mix(topC, c2, 0.62 * fillw(hlD, 0.24));
        // A dark crack across the top.
        float crackLine = tn.x * 0.62 + tn.y * 0.55 + 0.18 * sin(tn.y * 5.0 + fi * 1.7) - (h3 - 0.5);
        topC = mix(topC, c0 * 0.42, 0.55 * fillw(abs(crackLine) - 0.055, 0.10));
        vec3 col = mix(side, topC, topMask);
        col = inked(col, dS * 2.6);
        float cov = fillw(dS, 0.16);
        prem = col * cov + prem * (1.0 - cov);
        acc = cov + acc * (1.0 - cov);
      }
    }
  }
  return vec4(prem / max(acc, 1e-4), acc);
}`,
});

/** A rising dune bank of wind-rippled sand that fills the gaps and buries the ring. */
export const sandBank = defineShape({
  name: 'stone-ring-sand-bank',
  about: 'An organic drift of wind-rippled sand with a porous grainy crest and a curved slip face, scrolling in sideways.',
  params: { fill: 0, wave: 0.85, grit: 0.05, seed: 0, scroll: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_seed;
  float drift = T * p_scroll;
  // Organic ground patch: a wide lobed drift whose outline wanders with the seed.
  vec2 pe = uv - vec2(0.0, 0.02);
  vec2 rr = vec2(0.92, 0.62);
  vec2 pn = pe / rr;
  float k0 = length(pn);
  float k1 = length(pe / (rr * rr));
  float dShore = k0 * (k0 - 1.0) / max(k1, 1e-4);
  float ang = atan(pe.y / rr.y, pe.x / rr.x);
  dShore += 0.046 * sin(ang * 2.0 + seed * 6.3)
          + 0.032 * sin(ang * 3.0 - seed * 4.1)
          + 0.022 * sin(ang * 5.0 + seed * 9.7);
  // The wavy crest rises from below the patch to above its far shore as the bank fills.
  float fill = p_fill;
  float x = uv.x;
  float warp = 0.075 * p_wave * sin(x * 4.4 + seed * 9.0 + fill * 3.6)
             + 0.034 * p_wave * sin(x * 9.7 - seed * 4.0 + fill * 1.9 + drift * 0.8);
  float skew = 0.13 * p_wave * (0.55 - x) * (1.0 - clamp(fill, 0.0, 1.0));
  float bow = 0.05 - 0.15 * x * x;
  float crest = mix(-0.95, 0.75, fill) + warp + skew + bow;
  float topD = uv.y - crest;
  float dSand = max(topD * 0.82, dShore);
  // Grain cells: speckled, porous edge and grain flecks across the bank.
  float guv = max(p_grit / max(SIZE.x, 0.001), 0.012);
  vec2 cell = floor(uv / guv);
  float sp1 = hash21(cell + seed * 17.0);
  float sp2 = hash21(cell * 1.7 + 31.0 + seed * 9.0);
  float sp3 = hash21(cell * 2.3 + 67.0 + seed * 5.0);
  dSand += (sp1 - 0.5) * guv * 0.85;
  float cov = fillw(dSand, 0.18);
  // Broad wind-combed ripples and swells that scroll sideways across the drift.
  float rp = (uv.y - 0.16 * uv.x) * 16.0 + 3.4 * sin(uv.x * 2.6 + seed * 6.0 + drift * 0.4)
           + 1.5 * sin(uv.x * 6.1 - uv.y * 2.4 - seed * 3.0 + drift * 0.7) - drift * 1.4;
  float band = 0.5 + 0.5 * sin(rp);
  float swell = 0.5 + 0.5 * sin(uv.x * 3.1 + uv.y * 5.2 + seed * 9.0 - drift * 0.5
                             + 1.8 * sin(uv.y * 4.0 + seed * 2.0));
  float depth = crest - uv.y;
  float lit = clamp(1.0 - depth * 0.72, 0.0, 1.0);
  // Lit sand is the main colour; deeper folds fall to the second colour.
  vec3 sand = mix(c1 * 0.88, c0, smoothstep(0.05, 0.82, lit + 0.36 * (swell - 0.5)));
  // Ripple crests catch the accent colour in broken patches; troughs darken in the second colour.
  float ridge = pow(0.5 + 0.5 * sin(rp), 3.0) * (0.55 + 0.45 * vnoise(vec2(uv.x * 2.7 + seed * 8.0, drift * 0.6)));
  sand = mix(sand, c2, 0.42 * ridge * (0.45 + 0.55 * p_wave));
  sand = mix(sand, c1 * 0.68, 0.30 * (1.0 - smoothstep(0.02, 0.22, band)) * (0.4 + 0.6 * p_wave));
  // Bright lip just under the advancing crest.
  float lip = fillw(-0.070 - topD, 0.11);
  sand = mix(sand, c2, 0.56 * lip);
  sand = mix(sand, c0, 0.18 * fillw(-0.026 - topD, 0.055));
  // Mineral grain speckle.
  sand = mix(sand, c1 * 0.58, 0.55 * step(sp1, 0.18));
  sand = mix(sand, c2, 0.50 * step(0.87, sp2));
  // Darker shore edge with loose grains along it.
  float edge = smoothstep(-0.085, 0.0, dShore);
  sand = mix(sand, c1 * 0.70, 0.30 * edge);
  sand = mix(sand, c2, 0.22 * step(0.80, sp3) * edge);
  return vec4(inked(sand, dSand * 2.4), cov);
}`,
});

/** A faint broken ring line on the sand where the stones went under. */
export const ringTrace = defineShape({
  name: 'stone-ring-trace',
  about: 'A thin broken ellipse line on the sand with a soft companion shadow, marking the buried ring of stones.',
  params: { show: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_seed;
  vec2 pe = uv - vec2(0.0, -0.02);
  vec2 rr = vec2(0.66, 0.33);
  float k0 = length(pe / rr);
  float k1 = length(pe / (rr * rr));
  float dE = k0 * (k0 - 1.0) / max(k1, 1e-4);
  vec2 cir = pe / max(length(pe), 1e-4);
  float ang = atan(pe.y / rr.y, pe.x / rr.x);
  dE += 0.009 * sin(ang * 5.0 + seed * 9.0) + 0.006 * (vnoise(cir * 2.2 + vec2(seed * 9.0, seed * 3.0)) - 0.5);
  float grown = clamp(p_show, 0.0, 1.0);
  float hw = max(0.004 + 0.009 * grown, PIXEL * 0.55);
  float gap = vnoise(cir * 2.8 + vec2(seed * 15.0, 4.2));
  float brk = fillw(0.28 - gap, 0.16);
  float line = fillw(abs(dE) - hw, 0.22) * brk;
  float sh = fillw(abs(dE - 0.024) - hw * 0.9, 0.24) * fillw(0.18 - gap, 0.16);
  float glint = smoothstep(0.56, 0.88, vnoise(cir * 4.0 + vec2(seed * 7.0, 11.0)));
  vec3 lineCol = mix(c1 * 0.84, c2, 0.32 + 0.55 * glint);
  vec3 col = mix(c0 * 0.56, lineCol, line);
  float a = max(line, sh) * step(0.001, grown);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
