import { defineShape } from '../core/index.ts';

/** Pressed powder tablet body: matte speckled top with a scored groove and a damp pressed side wall. */
export const tabletCore = defineShape({
  name: 'tablet-core',
  about: 'Matte pressed tablet with a scored powder face, beveled rim and damp pressed side wall.',
  params: { rx: 1.08, ry: 0.44, cy: 0.26, wall: 0.3, grain: 1, damp: 0, gloss: 1, melt: 0, salt: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 r = vec2(p_rx, p_ry);
  vec2 m = uv - vec2(0.0, p_cy);
  float topD = (length(m / r) - 1.0) * min(r.x, r.y);
  vec2 bp = vec2(abs(m.x), max(0.0, abs(m.y + p_wall * 0.5) - p_wall * 0.5));
  float bodyD = (length(bp / r) - 1.0) * min(r.x, r.y);

  vec2 g = uv * 26.0;
  vec2 cell = floor(g);
  float h1 = hash21(cell + p_salt * 37.0);
  float h2 = hash21(cell * 1.7 + p_salt * 19.0 + 4.0);
  vec2 sub = fract(g) - 0.5;
  float speckD = length(sub - 0.34 * (vec2(h1, h2) - 0.5));
  float speck = (1.0 - smoothstep(0.06, 0.19, speckD)) * smoothstep(0.45, 0.72, h1);

  float sc = dot(m, vec2(0.985, 0.17));
  float groove = abs(sc) - 0.036 + 0.006 * sin(m.x * 22.0 + p_phase);
  float grooveFill = 1.0 - smoothstep(0.0, 0.032, groove);
  float grooveLip = 1.0 - smoothstep(0.0, 0.03, abs(abs(sc) - 0.056));
  float bevel = smoothstep(-0.085, -0.018, topD) * (1.0 - smoothstep(-0.018, 0.0, topD));
  float lumps = vnoise(vec2(uv.x * 7.0, uv.y * 7.0) + p_salt * 13.0);
  float fine = vnoise(uv * 36.0 + p_salt * 41.0);

  vec3 powder = mix(c0, c1, 0.12 + 0.16 * (lumps - 0.5) + 0.16 * (fine - 0.5) + 0.34 * p_damp);
  powder = mix(powder, c2, clamp(0.68 * p_grain * speck, 0.0, 0.78));
  powder = mix(powder, c2, 0.46 * grooveFill);
  powder = mix(powder, c0, 0.30 * grooveLip);
  powder = mix(powder, c0, 0.28 * bevel);
  float dome = clamp(-(m.x / max(r.x, 1e-3)) * 0.26 + (m.y / max(r.y, 1e-3)) * 0.22, -0.6, 0.6);
  powder = mix(powder, mix(c2, c0, 0.55), 0.28 * smoothstep(0.0, 0.55, dome));
  powder = mix(powder, c2, 0.30 * smoothstep(0.0, 0.6, -dome));

  float nx = m.x / max(r.x, 1e-3);
  float rimY = p_cy - r.y * sqrt(max(0.0, 1.0 - nx * nx));
  float down = clamp((rimY - uv.y) / max(p_wall, 1e-3), 0.0, 1.0);
  float sideU = clamp(nx * 0.5 + 0.5, 0.0, 1.0);
  float streak = vnoise(vec2(uv.x * 26.0, uv.y * 5.0) + p_salt * 29.0);
  vec3 wall = mix(c1, c2, 0.26 + 0.40 * down + 0.22 * sideU + 0.14 * (streak - 0.5));
  wall = mix(wall, c0, 0.22 * (1.0 - smoothstep(0.0, 0.08, abs(down - 0.06))));
  wall = mix(wall, c2, 0.5 * smoothstep(0.78, 1.0, down));
  wall = mix(wall, c2, 0.22 * p_damp * smoothstep(0.58, 1.0, down));
  float sheen = (1.0 - smoothstep(0.0, 0.22, abs(sideU - 0.28))) * (1.0 - 0.85 * p_melt) * p_gloss;
  wall = mix(wall, c0, clamp(0.68 * sheen, 0.0, 1.0));

  vec3 col = mix(wall, powder, fillw(topD, 0.35));
  return vec4(inked(col, bodyD * 1.7), fillw(bodyD, 0.3));
}`,
});

/** Glossy sugar film receding in a scalloped melt front, with a rolled lip and sliding reflections. */
export const tabletCoating = defineShape({
  name: 'tablet-coating',
  about: 'Glossy candy film receding in a scalloped melt front across the tablet top, with a rolled lip and bright reflections.',
  params: { rx: 1.08, ry: 0.44, cy: 0.26, melt: 0, flow: 0, gloss: 1, salt: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 r = vec2(p_rx, p_ry);
  vec2 m = uv - vec2(0.0, p_cy);
  vec2 tn = m / r;
  float rn = length(tn);
  float topD = (rn - 1.0) * min(r.x, r.y);

  float front = -1.26 + 2.52 * p_melt;
  float lobes = 0.15 * sin(tn.x * 4.6 + p_phase) + 0.06 * sin(tn.x * 9.4 - 1.7 * p_phase + tn.y * 1.5);
  float ragged = 0.05 * (vnoise(vec2(tn.x * 3.2 + p_salt * 5.0, p_salt * 7.0)) - 0.5);
  float edge = front + lobes + ragged;
  float meltD = (edge - tn.y) * r.y;
  float coverD = max(topD - 0.010, meltD);
  float cov = fillw(coverD, 0.2);

  float lip = 1.0 - smoothstep(0.0, 0.045, abs(meltD + 0.026));
  float undercut = 1.0 - smoothstep(0.0, 0.04, abs(meltD + 0.075));

  vec3 col = mix(c0, c2, 0.30 + 0.40 * (1.0 - smoothstep(-0.85, 0.75, tn.y)));
  col = mix(col, c2, 0.45 * undercut);

  float s = tn.x * 0.68 + tn.y * 0.73;
  float shift = 0.16 * p_flow;
  float win = 1.0 - smoothstep(0.0, 0.15, abs(s - 0.05 + shift));
  float streak = 1.0 - smoothstep(0.0, 0.04, abs(s - 0.37 + shift));
  float low = 1.0 - smoothstep(0.0, 0.09, abs(s + 0.50 + shift * 0.6));
  vec2 hq = (tn - vec2(-0.34, 0.40)) / vec2(0.25, 0.13);
  float cap = 1.0 - smoothstep(0.0, 1.0, length(hq));
  float rimLight = 1.0 - smoothstep(0.0, 0.07, abs(rn - 0.93));
  float hi = clamp(p_gloss * (0.44 * win + 0.80 * streak + 0.24 * low + 0.90 * cap + 0.30 * rimLight), 0.0, 0.92);
  col = mix(col, c1, hi * 0.88);
  float lipHi = clamp(p_gloss * 0.60 * lip, 0.0, 0.85);
  col = mix(col, c1, lipHi * (0.35 + 0.65 * smoothstep(-0.35, 0.65, sin(tn.x * 5.2 + p_phase))));
  return vec4(col, cov);
}`,
});

/** Thick glossy runs sliding down the tablet wall into beaded tips, each with its own highlight. */
export const tabletDrips = defineShape({
  name: 'tablet-coating-drips',
  about: 'Glossy coating runs sliding down the tablet side wall into rounded beaded tips.',
  params: { rx: 1.08, ry: 0.44, cy: 0.26, wall: 0.3, count: 5, flow: 0, gloss: 1, salt: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rx = p_rx, ry = p_ry, cy = p_cy, wall = p_wall;
  float bestD = 2.0;
  vec3 bestCol = c0;
  float show = smoothstep(0.0, 0.10, p_flow);
  for (int i = 0; i < 8; i++) {
    if (float(i) < p_count) {
      float fi = float(i);
      float h1 = hash21(vec2(fi + 1.7, p_salt * 31.0 + 5.0));
      float h2 = hash21(vec2(fi * 2.3 + 9.0, p_salt * 17.0 + 1.0));
      float h3 = hash21(vec2(fi * 4.1 + 3.0, p_salt * 23.0 + 7.0));
      float nx = ((fi + 0.5) / p_count * 2.0 - 1.0) * 0.80 + (h1 - 0.5) * 0.10;
      float px = nx * rx;
      float rim = cy - ry * sqrt(max(0.0, 1.0 - nx * nx));
      float start = 0.05 + 0.20 * h2;
      float grow = clamp((p_flow - start) / 0.65, 0.0, 1.0);
      grow = grow * grow * (3.0 - 2.0 * grow);
      float len = wall * (0.72 + 0.45 * h3) * grow;
      float w = (0.026 + 0.015 * h2) * (0.35 + 0.65 * grow);
      float drift = (h1 - 0.5) * 0.075 * grow;
      vec2 a = vec2(px, rim + 0.015);
      vec2 tip = vec2(px + drift, rim - len);
      vec2 ab = tip - a;
      float tl = clamp(dot(uv - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
      vec2 cp = a + ab * tl;
      float wv = w * (0.18 + 0.82 * smoothstep(0.0, 0.30, tl) + 0.20 * smoothstep(0.55, 1.0, tl));
      float tongue = length(uv - cp) - wv;
      float beadR = w * (1.45 + 0.25 * h3) * smoothstep(0.30, 0.90, grow);
      float bead = length(uv - tip) - beadR;
      float d = min(tongue, bead);
      if (d < bestD) {
        bestD = d;
        vec2 rel = uv - cp;
        float sx = clamp(rel.x / max(wv, 1e-4), -1.0, 1.0);
        float down = clamp((rim - uv.y) / max(len, 1e-3), 0.0, 1.0);
        vec3 col = mix(c0, c2, 0.16 + 0.32 * smoothstep(-0.55, 0.85, sx) + 0.24 * down);
        float hi = (1.0 - smoothstep(0.0, 0.32, abs(sx + 0.42))) * (0.35 + 0.65 * smoothstep(0.02, 0.24, down));
        hi += 0.16 * sin(down * 7.0 - p_phase - p_flow * 5.5) * smoothstep(0.15, 0.55, down);
        col = mix(col, c1, clamp(hi * p_gloss, 0.0, 0.84));
        float inBead = 1.0 - smoothstep(0.55 * beadR, beadR, length(uv - tip));
        vec2 bd = (uv - tip) / max(beadR, 1e-4);
        float shade = clamp(0.5 + 0.5 * (bd.x * 0.55 - bd.y * 0.70), 0.0, 1.0);
        col = mix(col, c2, 0.40 * shade * inBead);
        vec2 bq = uv - tip - vec2(-0.36 * beadR, 0.34 * beadR);
        float spot = 1.0 - smoothstep(0.0, 0.27 * beadR, length(bq));
        col = mix(col, c1, clamp(spot * 0.85 * p_gloss, 0.0, 0.90));
        col = mix(col, c2, 0.30 * (1.0 - smoothstep(-0.85, 0.15, sx)) * down);
        bestCol = col;
      }
    }
  }
  return vec4(inked(bestCol, bestD * 2.8), fillw(bestD, 0.16) * show);
}`,
});

/** Spreading glossy puddle with a rolled wet rim, ripples and a broken reflection. */
export const tabletPool = defineShape({
  name: 'tablet-coating-pool',
  about: 'Spreading glossy pool with a rolled meniscus, ripples, a window reflection and a contact shadow.',
  params: { prx: 1.1, pry: 0.64, spread: 0.7, flow: 0, gloss: 1, phase: 0, salt: 0, crx: 1.08, cry: 0.44, bcy: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pr = vec2(p_prx * p_spread, p_pry * p_spread);
  vec2 q = uv;
  float a = atan(q.y, q.x + 1e-5);
  float bulge = 0.075 * (1.0 - smoothstep(-0.9, 0.25, sin(a)));
  float wob = 1.0 + 0.042 * sin(5.0 * a + p_phase + 0.7 * p_flow) + 0.016 * sin(9.0 * a - 1.7 * p_phase) + bulge;
  vec2 nq = q / (pr * wob);
  float r = length(nq);
  float d = (r - 1.0) * min(pr.x, pr.y);

  vec2 tc = (uv - vec2(0.0, p_bcy)) / vec2(p_crx, p_cry);
  float contact = (length(tc) - 1.0) * min(p_crx, p_cry);

  float ripples = sin(r * 11.0 - p_flow * 6.8 + p_phase) * 0.5 + 0.5;
  float ringMask = smoothstep(0.2, 0.42, r) * (1.0 - smoothstep(0.7, 0.96, r));
  float men = 1.0 - smoothstep(0.0, 0.085, abs(d + 0.045));
  float inner = 1.0 - smoothstep(0.0, 0.26, abs(r - 0.60));

  vec3 col = mix(c0, c2, 0.28 + 0.36 * smoothstep(-0.75, 0.85, q.y / max(pr.y, 1e-3)) + 0.18 * (1.0 - r));
  col = mix(col, c2, 0.40 * smoothstep(0.15, 0.92, r));
  float s = (q.x / max(pr.x, 1e-3)) * 0.70 + (q.y / max(pr.y, 1e-3)) * 0.71;
  float shift = 0.14 * p_flow;
  float win = 1.0 - smoothstep(0.0, 0.15, abs(s - 0.30 + shift));
  float streak = 1.0 - smoothstep(0.0, 0.04, abs(s - 0.62 + shift));
  float low = 1.0 - smoothstep(0.0, 0.085, abs(s + 0.42 + shift * 0.6));
  float hi = clamp(p_gloss * (0.42 * win + 0.85 * streak + 0.28 * low + 0.42 * men + 0.18 * inner + 0.24 * ripples * ringMask), 0.0, 0.92);
  col = mix(col, c1, hi);
  col = mix(col, c2, 0.50 * (1.0 - smoothstep(0.0, 0.24, contact)));
  return vec4(inked(col, d * 1.4), fillw(d, 0.2));
}`,
});
