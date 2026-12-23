import { defineShape } from '../core/define.ts';

export const deflatingPet = defineShape({
  name: 'deflating-pet',
  about: 'A curled red pet that loses volume and creases as its glow dims.',
  params: { deflate: 0, breath: 0, fold: 0, ears: 1, curl: 0.24, lit: 1, fleck: 0 },
  glsl: `float blob(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float d = clamp(p_deflate, 0.0, 1.0);
  float lit = clamp(p_lit, 0.0, 1.0);
  float br = p_breath;
  // Deflation shrinks the body toward the ground: narrower and much flatter.
  float sx = 1.0 - 0.30 * d;
  float sy = 1.0 - 0.52 * d;
  float base = -0.62;
  vec2 q = vec2(uv.x / sx, (uv.y - base) / sy + base);
  float sc = 0.5 * (sx + sy);

  float back = blob(q - vec2(0.22, 0.02 - 0.05 * d), vec2(0.49, 0.46 + br));
  float sac = blob(q - vec2(0.10, -0.15), vec2(0.62, 0.49 + 0.45 * br));
  vec2 hc = vec2(-0.44, 0.20 - 0.07 * d + 0.35 * br);
  vec2 hq = q - hc;
  float head = blob(hq, vec2(0.315, 0.28));
  // Floppy ears tilt outward and droop as the pet slumps.
  float tilt = 0.34 + 0.52 * d;
  vec2 e = vec2(abs(hq.x) - 0.20, hq.y - 0.13);
  float cs = cos(tilt), sn = sin(tilt);
  vec2 el = vec2(e.x * cs - e.y * sn, e.x * sn + e.y * cs);
  float earOut = blob(el, vec2(0.075, 0.225 * p_ears));

  // Curled tail sweeping round the flank, loosening as the body sags.
  vec2 tc = vec2(0.26, -0.24);
  vec2 tq = q - tc;
  float tr = length(tq);
  float ta = atan(tq.y, tq.x);
  float R = 0.49 - 0.11 * p_curl + 0.07 * d;
  float a0 = -2.62 + 0.10 * p_curl;
  float a1 = -0.06;
  float at = clamp(ta, a0, a1);
  vec2 near = tc + R * vec2(cos(at), sin(at));
  float taper = mix(0.045, 0.105, clamp((ta - a0) / (a1 - a0), 0.0, 1.0));
  float tail = length(q - near) - taper;

  float paws = min(blob(q - vec2(-0.12, -0.54), vec2(0.16, 0.085)),
    blob(q - vec2(0.22, -0.56), vec2(0.145, 0.08)));
  float dAll = min(min(back, sac), min(head, earOut));
  dAll = min(dAll, min(tail, paws));

  vec3 shade = mix(c1 * 0.30, c1 * 0.48, lit);
  vec3 fur = mix(c1, c0, 0.14 + 0.62 * lit);
  vec3 furDeep = c1 * (0.55 + 0.40 * lit);
  vec3 pale = mix(c2, c1, 0.55 * (1.0 - lit)) * (0.55 + 0.60 * lit);

  vec3 col = fur;
  float under = (1.0 - smoothstep(-0.50, 0.06, q.y));
  col = mix(col, furDeep, under * 0.78);
  float spots = 1.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 m = q - vec2(0.04 + 0.17 * f + p_fleck, 0.19 + 0.05 * sin(f * 2.1) - 0.04 * f);
    m = rot2(-0.32 + 0.28 * f) * m;
    spots = min(spots, blob(m, vec2(0.09 - 0.006 * f, 0.05)));
  }
  col = mix(col, pale, fillw(spots, 0.045));
  float chest = blob(q - vec2(-0.28, -0.33), vec2(0.27, 0.19));
  col = mix(col, pale, fillw(chest, 0.09));
  float fw = clamp(p_fold, 0.0, 1.0);
  if (fw > 0.001) {
    float crease = 0.5;
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float ox = -0.15 + 0.24 * f;
      float line = abs(q.x - (ox + 0.17 * (q.y + 0.10) + 0.045 * sin(5.6 * q.y + f * 1.9)));
      crease = min(crease, line - (0.012 + 0.016 * fw));
    }
    crease = max(crease, min(back, sac));
    col = mix(col, shade, fillw(crease, 0.045) * (0.55 + 0.42 * fw));
  }

  vec3 tailCol = mix(c1, c0, 0.18 + 0.50 * lit);
  float tip = (1.0 - smoothstep(-2.40, -1.98, ta));
  tailCol = mix(tailCol, pale, tip * 0.9);
  col = mix(col, shade, fillw(tail - 0.014, 0.04));
  col = mix(col, tailCol, fillw(tail, 0.04));

  vec3 pawCol = mix(c1, c0, 0.30 + 0.45 * lit);
  col = mix(col, shade, fillw(paws - 0.012, 0.035));
  col = mix(col, pawCol, fillw(paws, 0.04));

  vec3 mask = mix(c1, c0, 0.28 + 0.45 * lit);
  float innerEar = blob(el - vec2(0.0, 0.035), vec2(0.048, 0.15 * p_ears));
  mask = mix(mask, pale, fillw(innerEar, 0.06));
  float cheek = blob(hq - vec2(0.095, -0.105), vec2(0.145, 0.105));
  mask = mix(mask, pale, 0.85 * fillw(cheek, 0.06));
  vec2 eye = vec2(abs(hq.x) - 0.125, hq.y - 0.015);
  float lidW = max(0.014, 0.70 * PIXEL);
  float lid = length(vec2(max(abs(eye.x) - 0.055, 0.0), eye.y + 3.1 * eye.x * eye.x)) - lidW;
  mask = mix(mask, shade, fillw(lid, 0.03));
  float nose = blob(hq - vec2(-0.005, -0.105), vec2(0.042, 0.027));
  mask = mix(mask, shade, fillw(nose, 0.035));
  float mouth = length(vec2(max(abs(hq.x) - 0.045, 0.0), hq.y + 0.142 + 3.5 * hq.x * hq.x)) - max(0.011, 0.55 * PIXEL);
  mask = mix(mask, shade, fillw(mouth, 0.025));
  float headAll = min(head, earOut);
  col = mix(col, shade, fillw(headAll - 0.012, 0.04));
  col = mix(col, mask, fillw(headAll, 0.045));

  float rim = fillw(abs(dAll + 0.028) - 0.012, 0.03) * smoothstep(-0.05, 0.28, q.y);
  col = mix(col, mix(c0, c2, 0.45) * (0.55 + 0.70 * lit), rim * lit * 0.85);

  float du = dAll * sc;
  return vec4(inked(col * (0.66 + 0.42 * lit), du * 1.9), fillw(du, 0.12));
}`,
});

export const petPool = defineShape({
  name: 'pet-pool',
  about: 'A soft pool of light on the ground under a creature that dims with it.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float heat = clamp(p_heat, 0.0, 1.0);
  vec3 light = mix(c0, c1, smoothstep(0.10, 0.92, r));
  light = mix(light, c2, smoothstep(0.60, 0.95, r) * 0.65);
  float ring = fillw(abs(r - 0.56) - 0.05, 0.08);
  vec3 col = mix(light, c2, ring * 0.9);
  col *= 0.52 + 0.48 * heat;
  if (EDGE > 0.2) {
    float a = (0.62 + 0.38 * heat) * halo(max(0.0, r - 0.22), 0.58);
    return vec4(col, a);
  }
  float d = r - 0.86;
  return vec4(inked(col, d), fill(d));
}`,
});

export const petHalo = defineShape({
  name: 'pet-halo',
  about: 'A soft glow behind a creature that dims and tightens as its volume goes.',
  params: { heat: 1, reach: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float heat = clamp(p_heat, 0.0, 1.0);
  vec3 col = mix(c0, c2, smoothstep(0.18, 0.92, r) * 0.85);
  col = mix(col, c1, 0.18 * smoothstep(0.45, 0.95, r));
  col *= 0.55 + 0.45 * heat;
  if (EDGE > 0.2) {
    float a = (0.30 + 0.36 * heat) * pow(clamp(1.0 - r, 0.0, 1.0), 1.8);
    return vec4(col, a);
  }
  float d = r - p_reach;
  return vec4(col, fill(d));
}`,
});
