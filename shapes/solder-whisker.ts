import { defineShape } from '../core/define.ts';

// A fan of fine curved metal hairs folding into one angular sector per hair, growing out from a solder bead.
export const solderWhiskers = defineShape({
  name: 'solder-whiskers',
  about: 'A radial fan of fine curved metal hairs sprouting across the ground from a solder joint.',
  params: { hairs: 24, curl: 0.5, root: 0.19, len: 0.88, width: 0.035, grow: 1, shimmer: 0, phase: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_phase * 6.2831853;
  float n = max(p_hairs, 2.0);
  float stepA = 6.2831853 / n;
  float root = max(p_root, 0.02);
  float grow = clamp(p_grow, 0.0, 1.0);
  float lenMax = max(p_len, root + 0.06);

  // ---- long main whiskers, one per sector
  float a1 = ang / stepA;
  float sec1 = floor(a1);
  float la1 = (a1 - sec1 - 0.5) * stepA;
  float id1 = mod(sec1 + 11.0, 97.0);
  float hLen1 = hash21(vec2(id1, 1.7));
  float hBend1 = hash21(vec2(id1, 5.3));
  float hSide1 = hash21(vec2(id1, 9.1));
  float hStag1 = hash21(vec2(id1, 13.7));
  float hGl1 = hash21(vec2(id1, 17.3));
  float tipFull1 = root + (lenMax - root) * (0.56 + 0.44 * hLen1);
  float g1 = clamp(grow * 1.22 - 0.22 * hStag1, 0.0, 1.0);
  float tip1 = root + (tipFull1 - root) * g1;
  float span1 = max(tip1 - root, 1e-4);
  float t1 = clamp((r - root) / span1, 0.0, 1.0);
  float sgn1 = hSide1 > 0.5 ? 1.0 : -1.0;
  float bend1 = p_curl * stepA * (0.22 + 0.30 * hBend1) * sgn1;
  float delta1 = bend1 * (0.30 * t1 + 0.70 * t1 * t1)
    + p_curl * stepA * 0.09 * sin(t1 * 4.6 + hGl1 * 6.283) * smoothstep(0.0, 0.3, t1);
  float w1 = p_width * (0.62 + 0.38 * smoothstep(0.0, 0.10, t1)) * pow(max(1.0 - t1, 0.0), 0.62);
  if (PIXEL > 0.0) { w1 = max(w1, PIXEL * 0.62); }
  float lat1 = (la1 - delta1) * r;
  float ex1 = max(root - r, r - tip1);
  float dy1 = abs(lat1) - w1;
  float d1 = length(max(vec2(ex1, dy1), 0.0)) + min(max(ex1, dy1), 0.0);
  float cov1 = fillw(d1, 0.055);
  float across1 = clamp(0.5 + 0.5 * lat1 / max(w1, 1e-4), 0.0, 1.0);
  vec3 body1 = mix(c1, c0, smoothstep(0.05, 0.46, across1));
  body1 = mix(body1, c2, smoothstep(0.50, 0.80, across1) * 0.92);
  body1 = mix(body1, c2, smoothstep(0.68, 1.0, t1) * (0.50 + 0.38 * (1.0 - g1)));
  float gp = fract(hGl1 * 2.3 + T * (0.32 + 0.55 * p_shimmer) + 0.15);
  float gpos = root + (tip1 - root) * gp;
  float gl = fillw(abs(r - gpos) - 0.030, 0.07) * p_shimmer * (0.45 + 0.55 * hBend1);
  body1 = mix(body1, c2, gl * 0.95);

  // ---- short fine root hairs, half a sector over
  float a2 = (ang + stepA * 0.5) / stepA;
  float sec2 = floor(a2);
  float la2 = (a2 - sec2 - 0.5) * stepA;
  float id2 = mod(sec2 + 47.0, 97.0);
  float hLen2 = hash21(vec2(id2, 2.3));
  float hSide2 = hash21(vec2(id2, 6.1));
  float hStag2 = hash21(vec2(id2, 10.9));
  float tipFull2 = root + (lenMax - root) * (0.22 + 0.22 * hLen2);
  float g2 = clamp(grow * 1.35 - 0.35 * hStag2, 0.0, 1.0);
  float tip2 = root + (tipFull2 - root) * g2;
  float span2 = max(tip2 - root, 1e-4);
  float t2 = clamp((r - root) / span2, 0.0, 1.0);
  float sgn2 = hSide2 > 0.5 ? 1.0 : -1.0;
  float delta2 = p_curl * stepA * (0.18 + 0.28 * hLen2) * sgn2 * (0.4 * t2 + 0.6 * t2 * t2);
  float w2 = p_width * 0.62 * (0.6 + 0.4 * smoothstep(0.0, 0.12, t2)) * pow(max(1.0 - t2, 0.0), 0.55);
  if (PIXEL > 0.0) { w2 = max(w2, PIXEL * 0.58); }
  float lat2 = (la2 - delta2) * r;
  float ex2 = max(root - r, r - tip2);
  float dy2 = abs(lat2) - w2;
  float d2 = length(max(vec2(ex2, dy2), 0.0)) + min(max(ex2, dy2), 0.0);
  float cov2 = fillw(d2, 0.045);
  float across2 = clamp(0.5 + 0.5 * lat2 / max(w2, 1e-4), 0.0, 1.0);
  vec3 body2 = mix(c1, c0, 0.2 + 0.5 * smoothstep(0.08, 0.48, across2));
  body2 = mix(body2, c2, smoothstep(0.52, 0.82, across2) * 0.85);
  body2 = mix(body2, c2, smoothstep(0.72, 1.0, t2) * 0.6);

  float alpha = 1.0 - (1.0 - cov1) * (1.0 - cov2);
  vec3 col = (body1 * cov1 + body2 * cov2) / max(cov1 + cov2, 1e-4);
  return vec4(col, alpha);
}`,
});

// Copper pad and spread solder skirt lying flat on the board under the solder bead.
export const solderPad = defineShape({
  name: 'solder-pad',
  about: 'A round copper solder pad with a wetted solder skirt and a sweeping metallic sheen.',
  params: { root: 0.526, open: 1, phase: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float open = clamp(p_open, 0.0, 1.0);
  float R = max(p_root, 0.05);
  float padR = 0.88 * open;
  float wob = 0.055 * sin(ang * 3.0 + p_phase * 6.283)
    + 0.032 * sin(ang * 5.0 - 1.7)
    + 0.018 * sin(ang * 8.0 + p_phase * 2.1);
  float skirtR = max((R * 1.24 + wob * R * 1.6) * open, 1e-4);
  float sweep = 0.5 + 0.5 * sin((uv.x * 0.9 + uv.y * 0.6) * 7.0 - T * 2.2 + p_phase * 6.283);
  float sw = smoothstep(0.48, 0.88, sweep);
  float dPad = r - padR;
  float inPad = fillw(dPad, 0.2);
  float inSkirt = fillw(r - skirtR, 0.16);
  vec3 padCol = mix(c1, c0, 0.32 + 0.34 * sw);
  padCol = mix(padCol, c2, sw * 0.42);
  // wetting ring around the spread solder
  float ring = fillw(abs(r - padR * 0.86) - 0.045, 0.10);
  vec3 ringCol = mix(c0, c2, 0.55 + 0.45 * sw);
  // solder skirt on top of the pad, with a bright crescent highlight
  vec3 skirtCol = mix(c1, c0, 0.30 + 0.36 * sw);
  float crescent = fillw(abs(r - skirtR * 0.84) - 0.022, 0.09);
  skirtCol = mix(skirtCol, c2, smoothstep(skirtR * 0.56, skirtR * 0.96, r) * (0.58 + 0.32 * sw));
  skirtCol = mix(skirtCol, c2, crescent * (0.5 + 0.4 * sw));
  vec3 col = mix(padCol, ringCol, ring * inPad);
  col = mix(col, skirtCol, inSkirt * inPad);
  // darkened outer rim of the pad
  col = mix(col, c1 * 0.66, smoothstep(padR - 0.055, padR, r) * 0.60 * inPad);
  return vec4(inked(col, dPad), fill(dPad));
}`,
});

// Planar fallback for the solder bead dome mesh on hosts with no 3D meshes.
export const solderBead = defineShape({
  name: 'solder-bead',
  about: 'A rounded solder bead with a bright specular highlight and metallic sheen.',
  params: { phase: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv - vec2(0.0, -0.55)) - 1.0;
  d = max(d, -(uv.y + 0.72));
  float h = clamp((uv.y + 0.72) / 1.35, 0.0, 1.0);
  float sweep = 0.5 + 0.5 * sin((uv.x * 0.8 + uv.y) * 6.0 - T * 2.4 + p_phase * 6.283);
  vec3 body = mix(c1, c0, smoothstep(0.05, 0.85, h));
  body = mix(body, c2, smoothstep(0.42, 0.92, sweep) * 0.66);
  float spec = fillw(length(uv - vec2(-0.26, 0.02)) - 0.34, 0.35);
  body = mix(body, c2, spec * 0.85);
  body = mix(body, c2, (1.0 - smoothstep(0.0, 0.13, -d)) * 0.55);
  body = mix(body, c1 * 0.72, (1.0 - smoothstep(0.0, 0.18, h)) * 0.55);
  return vec4(inked(body, d), fill(d));
}`,
});

// Planar fallback for the upright whisker mesh: a tuft of curved metal quills fanning upward.
export const whiskerTuft = defineShape({
  name: 'whisker-tuft',
  about: 'A tuft of fine curved metal quills fanning upward around a point.',
  params: { quills: 14, grow: 1, lean: 0.6, curl: 0.5, width: 0.045, phase: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = uv - vec2(0.0, -0.95);
  float r = length(b);
  float ang = atan(b.x, b.y);
  float spread = max(p_lean, 0.1) + 0.35;
  float n = max(p_quills, 2.0);
  float stepA = 2.0 * spread / n;
  float a = (ang + spread) / stepA;
  float sec = floor(a);
  float la = (a - sec - 0.5) * stepA;
  float id = mod(sec + 23.0, 89.0);
  float hLen = hash21(vec2(id, 3.3));
  float hBend = hash21(vec2(id, 7.7));
  float hStag = hash21(vec2(id, 11.1));
  float inFan = step(-spread, ang) * step(ang, spread);
  float grow = clamp(p_grow, 0.0, 1.0);
  float g = clamp(grow * 1.24 - 0.24 * hStag, 0.0, 1.0);
  float tipFull = 0.72 + 0.42 * hLen;
  float tip = 0.04 + (tipFull - 0.04) * g;
  float span = max(tip - 0.04, 1e-4);
  float t = clamp((r - 0.04) / span, 0.0, 1.0);
  float sgn = hBend > 0.5 ? 1.0 : -1.0;
  float delta = p_curl * stepA * (0.18 + 0.22 * hBend) * sgn * (0.35 * t + 0.65 * t * t);
  float w = p_width * (0.60 + 0.40 * smoothstep(0.0, 0.12, t)) * pow(max(1.0 - t, 0.0), 0.58);
  if (PIXEL > 0.0) { w = max(w, PIXEL * 0.62); }
  float lat = (la - delta) * r;
  float ex = max(0.04 - r, r - tip);
  float dy = abs(lat) - w;
  float d = length(max(vec2(ex, dy), 0.0)) + min(max(ex, dy), 0.0);
  float cov = fillw(d, 0.05) * inFan;
  float across = clamp(0.5 + 0.5 * lat / max(w, 1e-4), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.05, 0.46, across));
  body = mix(body, c2, smoothstep(0.50, 0.80, across) * 0.92);
  body = mix(body, c2, smoothstep(0.68, 1.0, t) * (0.50 + 0.38 * (1.0 - g)));
  return vec4(body, cov);
}`,
});
