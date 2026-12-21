import { defineShape } from '../core/define.ts';

export const sunRays = defineShape({
  name: 'sun-rays',
  about: 'A fan of separate sun shafts that bends at an ice crown and converges on one focal point.',
  params: { beams: 7, width: 0.55, reach: 1, fan: 0.25, bend: -0.18, flare: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float n = max(2.0, floor(p_beams + 0.5));
  float yF = -0.88;
  float yC = clamp(p_bend, -0.74, 0.74);
  float top = 0.94;
  float halfSpan = 0.70;
  float cw = 2.0 * halfSpan / n;
  float w0 = p_width * cw * 0.34;
  float frontY = mix(top + 0.1, yF - 0.02, clamp(p_reach, 0.0, 1.0));

  // lower zone: separate rays converging from the crown line down to the focal point
  float dy = max(q.y - yF, 0.001);
  float xp = q.x * (yC - yF) / dy;
  float kl = clamp(floor((xp + halfSpan) / cw), 0.0, n - 1.0);
  float xcl = -halfSpan + (kl + 0.5) * cw;
  vec2 dir = vec2(xcl, yC - yF);
  vec2 rel = vec2(q.x, q.y - yF);
  float tt = clamp(dot(rel, dir) / dot(dir, dir), 0.0, 1.0);
  float distL = length(rel - dir * tt);
  float hwL = w0 * (0.12 + 1.05 * tt);

  // upper zone: shafts falling onto the crown, leaning outward with height
  float hUp = clamp((q.y - yC) / max(top - yC, 0.001), 0.0, 1.0);
  float xq = q.x / (1.0 + p_fan * hUp);
  float ku = clamp(floor((xq + halfSpan) / cw), 0.0, n - 1.0);
  float xcu = -halfSpan + (ku + 0.5) * cw;
  float distU = abs(xq - xcu);
  float hwU = w0 * (0.72 + 0.3 * hUp);

  bool low = q.y < yC;
  float dist = low ? distL : distU;
  float hw = low ? hwL : hwU;
  float d = dist - hw;
  float core = dist - hw * 0.36;
  float fringe = dist - hw * 0.80;
  // the reveal front sweeps from the sun down to the focal point; the top ends at the quad edge
  float cut = max(q.y - top, frontY - q.y);
  d = max(d, cut);

  vec3 col = c0;
  col = mix(col, c1, fillw(core, 0.05));
  col = mix(col, c2, fillw(-fringe, 0.06));
  float nearF = low ? 1.0 - smoothstep(0.02, 0.5, tt) : 0.0;
  col = mix(col, c2, clamp(nearF * p_flare, 0.0, 1.0));
  float body = fillw(d, 0.08);
  float bloom = EDGE * 0.5 * halo(max(d, 0.0), 0.1) * (0.28 + nearF * 0.8 * p_flare);
  return vec4(col, max(body, bloom));
}`,
});

export const focusSpot = defineShape({
  name: 'focus-spot',
  about: 'A hot focused spot of sunlight on the ground: bright core, four-point flare and a tight ring.',
  params: { core: 0.3, spark: 0.8, ring: 0.58, ringWidth: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.12;
  float r = length(q);
  float dCore = r - p_core;
  float dMid = r - p_core * 1.35;
  float dDisc = r - p_core * 1.75;
  // long horizontal flare, a shorter upright one and two short diagonals
  vec2 a = abs(q);
  float L = max(p_spark, 0.05);
  float w = 0.085 + 0.05 * L;
  float dh = (a.y / w + a.x / L - 1.0) * w;
  float dv = (a.x / (w * 0.85) + a.y / (L * 0.66) - 1.0) * (w * 0.85);
  vec2 ad = abs(rot2(0.7853982) * q);
  float Ld = L * 0.34;
  float dd = (ad.y / (w * 0.7) + ad.x / Ld - 1.0) * (w * 0.7);
  float dSp = min(dh, min(dv, dd));
  float dRing = abs(r - p_ring) - p_ringWidth * 0.5;

  vec3 spCol = mix(c0, c1, smoothstep(L, 0.0, r) * 0.85);
  vec3 ringCol = mix(c2, c1, 0.35);

  float d = dDisc;
  vec3 col = c2;
  if (dMid < d) { d = dMid; col = mix(c0, c1, smoothstep(p_core * 1.35, p_core * 0.8, r) * 0.45); }
  if (dSp < d) { d = dSp; col = spCol; }
  if (dRing < d) { d = dRing; col = ringCol; }
  if (dCore < d) { d = dCore; col = c1; }
  col = mix(col, c1, fillw(r - p_core * 0.45, 0.2) * 0.6);

  float body = fillw(d, 0.6);
  float bloom = EDGE * 0.62 * halo(max(d, 0.0), 0.16);
  return vec4(col, max(body, bloom));
}`,
});

export const iceCrown = defineShape({
  name: 'ice-crown',
  about: 'A ring of faceted ice prisms leaning toward a focus point, with a travelling glint.',
  params: { count: 7, open: 1, glint: 0.5, rise: 0.7, lean: 0.24 },
  glsl: `vec4 shape(vec2 uv) {
  float n = max(2.0, floor(p_count + 0.5));
  float dmin = 4.0;
  vec3 col = c0;
  float ringX = 0.64;
  float ringY = 0.27;
  float cy = -0.24;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n - 0.5 && p_open > 0.02) {
      float ang = 6.2831853 * (fi + 0.5) / n + 0.4;
      float hh = hash21(vec2(fi, 3.1 + PLAY * 9.0));
      float bx = ringX * cos(ang);
      float by = cy + ringY * sin(ang);
      float h = p_rise * (0.52 + 0.48 * hh) * p_open;
      float wi = 0.09 * (0.8 + 0.35 * hash21(vec2(fi + 2.0, 9.7 + PLAY * 5.0)));
      float t = clamp((uv.y - by) / max(h, 0.001), 0.0, 1.0);
      float ax = bx * (1.0 - p_lean * t);
      float halfW = wi * pow(1.0 - t, 0.62);
      float d = max(abs(uv.x - ax) - halfW, max(by - uv.y, uv.y - (by + h)));
      if (d < dmin) {
        dmin = d;
        float side = uv.x - ax;
        vec3 pc = mix(c1, c0, smoothstep(0.015, 0.07, side));
        pc = mix(pc, c2, 1.0 - smoothstep(0.0, halfW * 0.16 + 0.0001, abs(side)));
        float shine = 1.0 - smoothstep(0.03, 0.13, abs(t - p_glint));
        pc = mix(pc, c2, shine * 0.85);
        pc = mix(pc, c1, (1.0 - smoothstep(0.0, 0.22, t)) * 0.35);
        col = pc;
      }
    }
  }
  return vec4(inked(col, dmin), fillw(dmin, 0.3));
}`,
});
