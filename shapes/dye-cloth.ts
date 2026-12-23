// Hanging cloth struck while soaked with dye, and the ragged dye splatter it leaves on the floor.
import { defineShape } from '../core/define.ts';

/**
 * An upright hanging dyed cloth panel with drape folds, weave highlights and a gathered scalloped hem.
 * After a strike a wet stain spreads from an organically ragged impact patch, dye wicks up from the hem
 * in uneven fingers and runs trickle down in narrow streaks. Drawn centred on the cloth (no `space: 'ground'`).
 * `c0` is the dyed fabric, `c1` its deep wet shade, `c2` the pale wet glints, threads and stitches.
 */
export const dyedCloth = defineShape({
  name: 'dyed-cloth',
  about: 'A hanging cloth panel soaked with dye: fold shading, weave highlights, a wet stain spreading from a strike, hem wicking and runs.',
  params: {
    phase: 0,
    billow: 0,
    stain: 0.6,
    blot: 0.45,
    wick: 0.7,
    runs: 1,
    runCount: 3,
    weave: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sPlay = fract(PLAY * 13.73 + 0.21);
  float ph = p_phase;
  float x = uv.x;
  float y = uv.y;
  // The struck belly swings and ripples, the pinned top stays put.
  float lean = p_billow * 0.085 * sin(3.1 * y + ph) * (0.75 - 0.55 * y);
  float xs = x + lean + 0.024 * sin(2.3 * y + ph * 1.7);
  float ys = y + p_billow * 0.032 * sin(4.4 * xs + 2.1 * ph);
  // Silhouette: gathered narrower at the top, flaring to a pleated scalloped hem.
  float side = 0.845 + 0.05 * (-ys) - 0.028 * sin(2.7 * ys + ph) - 0.016 * sin(5.2 * ys + 2.0 * ph + 1.1);
  float topY = 0.948 - 0.024 * cos(2.0 * xs + ph) - 0.012 * sin(4.7 * xs + ph * 1.3);
  float pleat = 0.5 + 0.5 * sin(8.2 * xs + 0.62 * sin(2.4 * ys + ph) + ph * 2.3);
  float bottomY = -0.94 + 0.085 * (pleat - 0.5) * (0.55 + 0.65 * p_billow) + 0.03 * sin(10.5 * xs + ph);
  float dx = abs(xs) - side;
  float dy = max(ys - topY, bottomY - ys);
  float d = max(dx, dy);

  // Woven cross-threads and drape fold shading on the dyed fabric.
  float weaveA = sin(xs * 72.0 + ph) * sin(ys * 60.0 - 0.7 * xs + 1.3);
  float weave = 0.5 + 0.5 * weaveA;
  float fold = sin(8.2 * xs + 0.75 * sin(2.4 * ys + ph) + ph * 2.3);
  float shade = clamp(0.6 + 0.27 * fold * (0.72 + 0.32 * p_billow) + 0.1 * ys + 0.08 * (weave - 0.5) * p_weave, 0.0, 1.0);
  vec3 cloth = mix(c1, c0, shade);
  float thread = smoothstep(0.62, 0.94, weave);
  cloth = mix(cloth, c2, thread * 0.2 * p_weave);
  // Woven edge hem line: a slightly darker selvedge at the side edges.
  cloth = mix(cloth, c1, smoothstep(side - 0.05, side - 0.01, abs(xs)) * 0.4);

  // Organically ragged wet stain growing from the strike patch.
  vec2 pp = vec2(0.09 * (sPlay - 0.45), 0.06 + 0.05 * (ph - 1.0));
  vec2 rel = vec2((xs - pp.x) / 0.86, (ys - pp.y) / 1.22);
  float rp = length(rel);
  vec2 rdir = rel / max(rp, 1e-4);
  float sr = (0.14 + 0.66 * p_stain) * p_blot;
  float nA = vnoise(rdir * 1.9 + sPlay * 5.3 + ph);
  float nB = vnoise(rdir * 4.6 + sPlay * 9.1 + 2.0 * ph);
  float nC = vnoise(rdir * 9.0 + sPlay * 3.7);
  float edge = sr * (0.58 + 0.5 * nA + 0.24 * (nB - 0.5) + 0.12 * (nC - 0.5));
  float stainM = 1.0 - smoothstep(edge * 0.88, edge * 1.03, rp);
  float wetEdge = smoothstep(0.62, 0.98, rp / max(edge, 0.001));
  vec3 dyeCol = mix(c1, c0, 0.16 + 0.26 * nB);
  dyeCol = mix(dyeCol, mix(c0, c2, 0.45), wetEdge * 0.4);

  // Dye wicking up from the hem in uneven fingers.
  float up = ys - bottomY;
  float wickN = 0.6 + 0.62 * (vnoise(vec2(xs * 5.2, ph * 3.1 + sPlay * 4.0)) - 0.5) + 0.14 * sin(23.0 * xs + ph * 2.4);
  float wickH = (0.08 + 0.56 * clamp(p_wick, 0.0, 1.0)) * max(0.28, wickN);
  float hemM = 1.0 - smoothstep(wickH * 0.82, wickH * 1.06, up);

  // Narrow runs trickling down from the stain toward the hem.
  float runM = 0.0;
  float runLen = clamp(p_runs, 0.0, 1.0);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_runCount - 0.5) {
      float rx = -0.58 + 1.16 * (fi + 0.5) / max(p_runCount, 1.0) + 0.09 * sin(fi * 3.7 + sPlay * 7.0);
      float w = 0.03 + 0.016 * sin(fi * 2.1 + sPlay * 3.0 + 1.0);
      float startY = pp.y + 0.14 - 0.08 * fi;
      float runEnd = mix(pp.y - 0.02, bottomY + 0.05, runLen) + 0.05 * sin(fi * 4.1 + sPlay * 5.0);
      float band = smoothstep(w, w * 0.35, abs(xs - rx + 0.022 * sin(ys * 9.0 + fi)));
      float vertical = smoothstep(startY + 0.03, startY - 0.09, ys) * smoothstep(runEnd - 0.05, runEnd + 0.04, ys);
      float bead = (1.0 - smoothstep(0.026, 0.052, length(vec2((xs - rx) * 1.1, ys - runEnd))));
      runM = max(runM, max(band * vertical, bead * step(0.12, runLen)));
    }
  }

  float wet = max(hemM, runM);
  vec3 wetCol = mix(c1, c0, 0.18);
  vec3 col = mix(cloth, dyeCol, stainM);
  col = mix(col, wetCol, wet * 0.95);

  // Rolled hem band with dashed frayed stitches.
  float hemBand = 1.0 - smoothstep(-0.02, 0.015, ys - (bottomY + 0.1));
  float stitch = smoothstep(0.35, 0.85, sin(xs * 52.0 + ph * 3.0)) * (1.0 - smoothstep(0.004, 0.012, abs(ys - (bottomY + 0.055))));
  col = mix(col, mix(c1, c0, 0.12), hemBand * 0.62);

  // Wet glint on the fresh stain and folds showing through the soaked cloth.
  float glint = smoothstep(0.9, 0.99, sin((xs * 0.8 + ys * 1.2) * 15.0 + sPlay * 11.0)) * stainM;
  col = mix(col, c2, glint * 0.4 * p_stain);
  col *= mix(1.0, 0.64 + 0.48 * shade, max(stainM, wet));
  col = mix(col, c2, stitch * 0.8);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A ragged pool and flung arms of wet dye spread on the floor, with satellite beads and a wet sheen.
 * Use with `space: 'ground'`. `dry` shrinks the whole cluster solidly to nothing for clean flat-theme exits.
 */
export const dyeSplat = defineShape({
  name: 'dye-splat',
  about: 'A ragged floor splatter of dye with an uneven lobed pool, one heavy spill, irregular flung arms, satellite beads and a wet sheen. Use with space: "ground".',
  params: {
    open: 0.7,
    lobes: 7,
    ragged: 1,
    dry: 0,
    sheen: 0.8,
  },
  glsl: `float capDist(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  float sPlay = fract(PLAY * 17.31 + 0.19);
  float s2 = fract(PLAY * 29.63 + 0.47);
  // The pool sits toward the viewer (-y on the floor) and off-centre so it never reads as a symmetric star.
  vec2 centre = vec2((s2 - 0.5) * 0.1, -0.05 - 0.04 * sPlay);
  vec2 p = uv - centre;
  float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  float ang = atan(p.y, p.x);
  float open = clamp(p_open, 0.0, 1.0);
  float grow = 1.0 - pow(1.0 - open, 2.4);
  float dryF = 1.0 - 0.94 * clamp(p_dry, 0.0, 1.0);
  float alive = grow * dryF;
  float n1 = vnoise(dir * 2.1 + sPlay * 6.3);
  float n2 = vnoise(dir * 4.7 + sPlay * 11.9);
  float n3 = vnoise(dir * 8.9 + s2 * 7.7);
  float front = max(0.0, -dir.y);
  // Uneven lobed pool with deep bays between its spills.
  float edge = (0.26 + 0.17 * n1 + 0.13 * n2 + 0.07 * n3) * (1.0 + 0.34 * front * (0.5 + 0.5 * s2)) * alive;
  float d = r - edge;
  // One heavy spill toward the viewer on the left or the right.
  {
    vec2 sd = normalize(vec2(-0.55 + 1.1 * sPlay, -0.95));
    float reachS = (0.44 + 0.16 * s2) * alive;
    d = min(d, capDist(p, sd * edge * 0.4, sd * reachS, 0.13 * alive + 0.01, 0.09 * alive + 0.01));
    float dTip = length(p - sd * reachS) - (0.065 + 0.02 * s2) * alive;
    d = min(d, mix(9.0, dTip, step(0.006, alive * 0.09)));
  }
  // Seven flung arms at irregular bearings with varied lengths and round tip beads.
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float a = hash21(vec2(fi + 2.7, sPlay)) * 6.2831853;
    vec2 rd = vec2(cos(a), sin(a));
    float reach = (0.3 + 0.46 * hash21(vec2(fi + 5.1, s2))) * (0.5 + 0.42 * p_ragged) * (1.0 + 0.14 * max(0.0, -rd.y));
    vec2 root = rd * edge * 0.7;
    vec2 tip = rd * reach * alive;
    float wR = (0.05 + 0.05 * hash21(vec2(fi + 3.3, s2))) * alive + 0.01;
    float wT = (0.02 + 0.024 * hash21(vec2(fi + 7.1, sPlay))) * alive + 0.008;
    d = min(d, capDist(p, root, tip, wR, wT));
    float br = (0.03 + 0.028 * hash21(vec2(fi + 9.3, s2))) * alive;
    d = min(d, mix(9.0, length(p - tip) - br, step(0.004, br)));
  }
  // Satellite beads at irregular spots, mostly toward the viewer.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float a = hash21(vec2(fi + 1.7, sPlay * 2.1)) * 6.2831853;
    vec2 rd = vec2(cos(a), sin(a));
    float sr = (0.36 + 0.38 * hash21(vec2(fi + 6.1, s2))) * (1.0 + (rd.y < 0.0 ? 0.1 : -0.06));
    float appear = smoothstep(0.14 + 0.04 * fi, 0.38 + 0.04 * fi, open);
    vec2 pos = rd * sr * (0.55 + 0.45 * grow) * dryF;
    float br = (0.028 + 0.028 * hash21(vec2(fi + 8.9, sPlay))) * alive * appear;
    d = min(d, mix(9.0, length(p - pos) - br, step(0.004, br)));
  }

  float rim = smoothstep(-0.2, -0.025, d);
  vec2 q = p / max(edge, 0.001);
  float swirl = 0.5 + 0.5 * sin(5.0 * length(q - vec2(-0.2, -0.15)) + sPlay * 8.0);
  vec3 col = mix(c1, c0, 0.42 + 0.34 * swirl + 0.22 * rim);
  col = mix(col, mix(c0, c2, 0.6), rim * 0.62);
  float wetRing = smoothstep(-0.12, -0.065, d) * (1.0 - smoothstep(-0.038, -0.008, d));
  col = mix(col, c2, wetRing * 0.72 * p_sheen);

  // Wet sheen highlights inside the pool.
  vec2 hp = vec2(-0.13 + 0.07 * sPlay, -0.14 - 0.06 * sPlay) * (0.55 + 0.45 * grow) * dryF;
  float hl1 = (1.0 - smoothstep(0.03, 0.14, length((p - hp) * vec2(1.0, 1.6))));
  float hl2 = (1.0 - smoothstep(0.016, 0.065, length(p - vec2(0.19, 0.08) * grow * dryF)));
  float spec = clamp(hl1 * 0.85 + hl2 * 0.5, 0.0, 0.9) * p_sheen * grow;
  col = mix(col, c2, spec * 0.8);

  float on = smoothstep(0.0, 0.02, alive);
  return vec4(inked(col, d), fill(d) * on);
}`,
});
