// Shapes for the tiny-fingers-swelling-wall effect: a masonry wall slab that bulges out under pressure, the tight
// swelling dome, pressure cracks racing out from its rim, and a ring of tiny fingers gripping the dome.
import { defineShape } from '../core/define.ts';

// A plaster and brick wall panel deforming under a swelling bulge. c0 is the lit brick face, c1 the shaded face and
// joints, c2 the strained glow on the collar around the bulge.
export const wallSlab = defineShape({
  name: 'wall-slab',
  about: 'A masonry wall slab whose middle bulges out, stretching the brick courses over the swelling.',
  params: { bulge: 0.5, radius: 0.5, rows: 6, stretch: 0.8, seed: 0, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 b = vec2(ASPECT * 0.97, 0.94);
  vec2 dq = abs(q) - b + 0.10;
  float dPanel = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.10;

  float R = max(p_radius, 0.05);
  float r2 = dot(q, q) / (R * R);
  float dome = exp(-1.9 * r2);
  float h = p_bulge * dome;
  // Normal of the dome surface, lit from the upper left.
  vec2 gh = -3.8 * p_bulge * dome * p_stretch * q / (R * R);
  vec3 n = normalize(vec3(-gh.x, -gh.y, 1.0));
  vec3 L = normalize(vec3(-0.48, 0.62, 0.62));
  float lit = dot(n, L);
  float shade = clamp((lit - 0.56) / 0.34, -1.0, 1.0);

  // Masonry courses stretch over the bulge.
  vec2 wq = q * (1.0 - 0.34 * h);
  float rows = max(3.0, floor(p_rows + 0.5));
  float gy = (wq.y + 1.0) * rows * 0.5 + p_seed;
  float row = floor(gy);
  float fy = fract(gy);
  float cols = max(3.0, floor(rows * 1.6 + 0.5));
  float gx = (wq.x + ASPECT) / (2.0 * ASPECT) * cols + 0.5 * mod(row, 2.0) + p_seed * 2.3;
  float fx = fract(gx);
  float col = floor(gx);
  float my = 1.0 - smoothstep(0.03, 0.10, min(fy, 1.0 - fy));
  float mx = 1.0 - smoothstep(0.03, 0.08, min(fx, 1.0 - fx));
  float mortar = max(my, mx);
  float grain = hash21(vec2(mod(col, 64.0), mod(row, 32.0)));
  float grit = vnoise(q * 9.0 + p_seed * 9.0);
  float tone = clamp(0.50 + 0.34 * (grain - 0.5) + (grit - 0.5) * 0.18, 0.0, 1.0);
  vec3 rgb = mix(c1, c0, tone);
  rgb = mix(c1, rgb, clamp(smoothstep(-0.85, 0.65, shade) * 0.85 + 0.15, 0.0, 1.0));
  rgb = mix(rgb, c1, mortar * 0.8);
  rgb = mix(rgb, c1, (1.0 - smoothstep(0.0, 0.38, lit)) * 0.55);

  // Strained collar around the bulge: radial stretch streaks catching c2.
  float ang = atan(q.y, q.x);
  float rr = sqrt(r2);
  float collar = smoothstep(0.62, 1.0, rr) * (1.0 - smoothstep(1.04, 1.72, rr)) * p_bulge;
  float streak = 0.5 + 0.5 * sin(ang * 18.0 + p_seed * 17.0 + rr * 5.0);
  float strain = collar * (0.35 + 0.65 * streak) * (0.45 + 0.55 * max(shade, 0.0));
  rgb = mix(rgb, c2, clamp(strain, 0.0, 0.7));
  float rim = smoothstep(0.45, 0.95, dome) * max(shade, 0.0) * p_bulge;
  rgb = mix(rgb, c2, rim * 0.7);
  // Late in the play the slab crumbles away in patches; flat themes cut hard so no see-through ghost is left.
  float dissolve = vnoise(q * 5.5 + vec2(p_seed * 13.0, p_seed * 7.0)) * 0.72
                 + 0.14 * vnoise(q * 13.0 + 3.0);
  float survive = step(p_erode * 1.05, dissolve);
  if (EDGE > 0.2) survive = smoothstep(p_erode * 1.05 - 0.10, p_erode * 1.05 + 0.10, dissolve);
  return vec4(inked(rgb, dPanel), fill(dPanel) * survive);
}`,
});

// The tight dome bulging out of the wall, with wrinkle rings sliding outward over it. c0 is the hot crest, c1 the
// dome body and c2 the creased rim.
export const swellDome = defineShape({
  name: 'swell-dome',
  about: 'A tight dome swelling out of a wall with wrinkle rings sliding over its surface.',
  params: { rim: 0.86, bulge: 0.8, rings: 4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = max(p_rim, 0.05);
  float rr = r / R;
  vec2 dir = uv / max(r, 1e-4);
  float clamped = min(rr, 1.0);
  float dome = sqrt(max(1.0 - clamped * clamped, 0.0));
  float ringWave = sin((rr * p_rings - p_phase) * 6.2831853);
  float ringMask = smoothstep(0.05, 0.34, rr) * (1.0 - smoothstep(0.72, 1.0, rr));
  float ridges = ringWave * ringMask * (0.35 + 0.65 * p_bulge);
  float side = dot(dir, vec2(-0.45, 0.72));
  float lam = clamp(0.5 + 0.5 * side, 0.0, 1.0);
  float lit = (0.28 + 0.72 * lam) * (0.5 + 0.5 * dome) + ridges * 0.22;
  vec3 rgb = mix(c2, c1, smoothstep(0.04, 0.56, lit));
  rgb = mix(rgb, c2, (1.0 - smoothstep(-0.85, -0.05, side)) * 0.62);
  rgb = mix(rgb, c0, smoothstep(0.12, 0.92, side) * (0.35 + 0.65 * dome) * (0.5 + 0.5 * p_bulge));
  rgb = mix(rgb, c2, smoothstep(0.74, 1.0, rr) * 0.6);
  float d = (rr - 1.0) * R;
  float a = max(fill(d), EDGE * 0.32 * halo(max(rr - 1.0, 0.0) * R, 0.14));
  return vec4(inked(rgb, d), a);
}`,
});

// Pressure cracks racing out from the bulge rim. c0 is the hot inner end, c1 the middle and c2 the fading tip.
export const wallCracks = defineShape({
  name: 'wall-cracks',
  about: 'Jagged pressure cracks radiating out from a rim across a surface and tapering to nothing.',
  params: { rim: 0.5, reach: 0.6, count: 7, width: 0.026, jag: 0.045, start: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float r0 = max(p_rim, 0.02);
  float reach = clamp(p_reach, 0.0, 0.98) * (1.0 - r0);
  float n = clamp(floor(p_count + 0.5), 3.0, 8.0);
  float dMin = 10.0;
  float lit = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h = hash21(vec2(fi + 1.7, 3.1 + p_start));
      float ang = p_start + (fi + 0.5) * 6.2831853 / n + (h - 0.5) * 0.62;
      vec2 dirOut = vec2(cos(ang), sin(ang));
      vec2 tang = vec2(-dirOut.y, dirOut.x);
      float da = dot(q, dirOut);
      float du = dot(q, tang);
      float span = reach * (0.58 + 0.42 * h);
      float t = clamp((da - r0) / max(span, 1e-3), 0.0, 1.0);
      float live = step(r0, da) * step(da, r0 + span);
      float jag = p_jag * sin(da * 22.0 + h * 6.28) * t * (0.35 + 0.65 * t);
      float dc = abs(du - jag) - p_width * (1.0 - t * 0.85) * smoothstep(0.0, 0.10, t + 0.02);
      dc = mix(10.0, dc, live);
      if (dc < dMin) {
        dMin = dc;
        lit = 1.0 - t;
      }
    }
  }
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.6, lit));
  rgb = mix(rgb, c0, smoothstep(0.5, 1.0, lit));
  float a = fillw(dMin, 0.06);
  float gl = EDGE * 0.38 * halo(max(dMin, 0.0), p_width * 2.6);
  return vec4(rgb, max(a, gl * 0.55));
}`,
});

// A ring of tiny fingertips pressing and gripping around the swelling dome, each with a lit pad, a curved knuckle
// and a nail glint. c0 is the finger body, c1 the lit pads and nails, c2 the shaded underside.
export const gripFingers = defineShape({
  name: 'grip-fingers',
  about: 'A ring of tiny fingers pressing and gripping around a central bulge, each with a lit fingertip pad.',
  params: { rim: 0.69, len: 0.2, count: 6, grip: 0.6, start: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float n = clamp(floor(p_count + 0.5), 4.0, 8.0);
  float dMin = 10.0;
  float lam = 0.0;
  float nail = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h = hash21(vec2(fi * 1.37 + 0.5, 4.1 + PLAY * 3.3));
      float ang = p_start + fi * 6.2831853 / n + (h - 0.5) * 0.24;
      vec2 dirOut = vec2(cos(ang), sin(ang));
      vec2 tang = vec2(-dirOut.y, dirOut.x);
      float len = p_len * (0.8 + 0.42 * h);
      float w = len * 0.28;
      float tipR = p_rim - p_grip * 0.085 - w * 0.35;
      vec2 tipP = dirOut * tipR;
      float bend = len * (0.16 + 0.24 * p_grip) * (h - 0.3);
      vec2 knuck = tipP + dirOut * len + tang * bend;
      vec2 pa = uv - tipP;
      vec2 ba = knuck - tipP;
      float tt = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
      vec2 c = pa - ba * tt;
      float dCaps = length(c) - w * mix(0.78, 1.06, tt);
      float dK = length(uv - knuck) - w * 1.22;
      float dPad = length(uv - tipP) - w * 0.98;
      float dF = min(min(dCaps, dK), dPad);
      if (dF < dMin) {
        dMin = dF;
        vec2 nv = c / max(length(c), 1e-4);
        lam = clamp(0.5 + 0.55 * dot(nv, vec2(-0.55, 0.80)), 0.0, 1.0);
        nail = smoothstep(w * 0.62, w * 0.16, length(uv - (tipP - dirOut * w * 0.25)));
      }
    }
  }
  float a = fillw(dMin, 0.10) * step(0.004, p_len);
  vec3 rgb = mix(c2, c0, smoothstep(0.08, 0.60, lam));
  rgb = mix(rgb, c1, smoothstep(0.60, 0.98, lam) * 0.9);
  rgb = mix(rgb, c1, nail * 0.85);
  return vec4(rgb, a);
}`,
});
