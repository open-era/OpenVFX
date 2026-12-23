import { defineShape } from '../core/define.ts';

// Coral heads and ink pools for ambient.coral-ink-threads.
//
// Both shapes draw a small ring of nodes inside ONE quad: the six node positions (in effect units) are passed as
// x0..x5 and y0..y5, so a whole reef costs one draw item. The quad is as large as the effect's largest reach, so the
// shader reads world coordinates as `uv * SIZE` and shadows the theme's ink and edge through fillw() and inked().

/** Shared node-position lookup: a chain of tests, since GLSL cannot index uniforms dynamically. */
const NODE_AT = `vec2 nodeAt(float i) {
  if (i < 0.5) return vec2(p_x0, p_y0);
  if (i < 1.5) return vec2(p_x1, p_y1);
  if (i < 2.5) return vec2(p_x2, p_y2);
  if (i < 3.5) return vec2(p_x3, p_y3);
  if (i < 4.5) return vec2(p_x4, p_y4);
  return vec2(p_x5, p_y5);
}`;

/** A fan of branching coral heads: four forked fingers with swollen knobs on a low mound. */
export const coralHeads = defineShape({
  name: 'coral-heads',
  about: 'A ring of branching coral heads with forked fingers, swollen knobs and shaded ridges.',
  params: {
    x0: 0, y0: 0, x1: 0.5, y1: 0.5, x2: -0.5, y2: 0.5, x3: 0.5, y3: -0.5, x4: -0.5, y4: -0.5, x5: 0, y5: 0,
    count: 4, grow: 1, sway: 1, csize: 0.72,
  },
  glsl: `${NODE_AT}
float coralSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float coralField(vec2 q, float h, float grow, float swayAmp) {
  vec2 o = q - vec2(0.0, -0.74);
  float d = 1e5;
  float osc = 6.2831853 * 2.0 * U;
  for (int j = 0; j < 3; j += 1) {
    float fj = float(j);
    float t = fj * 0.5;
    float ang = mix(-0.58, 0.58, t) + 0.12 * (h - 0.5) + 0.05 * sin(fj * 2.4 + h * 6.2831853);
    ang += swayAmp * 0.12 * sin(osc + 6.2831853 * (0.31 * fj + 0.73 * h));
    float len = grow * (0.86 + 0.10 * sin(3.14159 * t)) * (0.88 + 0.22 * h);
    vec2 dir = vec2(sin(ang), cos(ang));
    vec2 tip = dir * len;
    float w = max(0.004, grow * (0.088 + 0.018 * (1.0 - abs(t * 2.0 - 1.0))));
    float d0 = coralSeg(o, vec2(0.0, 0.0), tip, w);
    d = min(d, min(d0, length(o - tip) - w * 1.24));
    vec2 root = dir * len * 0.50;
    float fl = len * 0.46;
    float fw = w * 0.74;
    vec2 ftipA = root + vec2(sin(ang + 0.46), cos(ang + 0.46)) * fl;
    vec2 ftipB = root + vec2(sin(ang - 0.46), cos(ang - 0.46)) * fl;
    d = min(d, coralSeg(o, root, ftipA, fw));
    d = min(d, length(o - ftipA) - fw * 1.22);
    d = min(d, coralSeg(o, root, ftipB, fw));
    d = min(d, length(o - ftipB) - fw * 1.22);
  }
  float g = max(grow, 0.03);
  vec2 bq = (q - vec2(0.0, -0.76)) / vec2(0.40 * g, 0.26 * g);
  float mound = (length(bq) - 1.0) * 0.26 * g;
  return min(d, mound);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float grow = p_grow;
  if (grow < 0.02) return vec4(0.0);
  float best = 1e5;
  vec2 bq = vec2(0.0);
  float bh = 0.5;
  float bsc = 1.0;
  for (int i = 0; i < 6; i += 1) {
    if (float(i) < p_count) {
      float fi = p_count < 1.5 ? p_x1 : float(i);
      vec2 pos = p_count < 1.5 ? vec2(p_x0, p_y0) : nodeAt(fi);
      float h = hash21(vec2(fi + 0.5, floor(PLAY * 61.0) + 1.0));
      float sc = p_csize * (0.82 + 0.36 * h);
      vec2 q = (p - pos) / max(sc, 1e-4);
      q = rot2((h - 0.5) * 0.9) * q;
      if (dot(q, q) <= 1.25) {
        float dq = coralField(q, h, grow, p_sway);
        if (dq < best) {
          best = dq;
          bq = q;
          bh = h;
          bsc = sc;
        }
      }
    }
  }
  if (best > 1e4) return vec4(0.0);
  float dw = best * bsc;
  float ht = clamp((bq.y + 1.0) / 1.45, 0.0, 1.0);
  float ridge = 0.5 + 0.5 * sin(bq.x * 15.0 - bq.y * 8.0 + bh * 6.2831853);
  vec3 body = mix(c1, c0, 0.24 + 0.66 * ht);
  body *= 0.86 + 0.20 * ridge;
  float tips = smoothstep(0.55, 0.95, ht);
  body = mix(body, c2, 0.78 * tips);
  vec2 pg = bq * 8.0 + bh * 3.0;
  float pore = 1.0 - smoothstep(0.17, 0.25, length(fract(pg) - 0.5));
  body = mix(body, c2, 0.20 * pore * (0.3 + 0.7 * (1.0 - tips)));
  body = clamp(body, 0.0, 1.0);
  return vec4(inked(body, dw * 0.8), fillw(dw, 0.13));
}`,
});

/** Ink pooling around each node: an irregular blot with a wet highlight and two hanging drips. */
export const inkPools = defineShape({
  name: 'ink-pools',
  about: 'Blobby ink pools with a wet highlight and small hanging drips, one at each node.',
  params: {
    x0: 0, y0: 0, x1: 0.5, y1: 0.5, x2: -0.5, y2: 0.5, x3: 0.5, y3: -0.5, x4: -0.5, y4: -0.5, x5: 0, y5: 0,
    count: 4, grow: 1, pulse: 1, nsize: 0.2,
  },
  glsl: `${NODE_AT}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float grow = p_grow;
  if (grow < 0.02) return vec4(0.0);
  float best = 1e5;
  vec2 bq = vec2(0.0);
  float br = 1.0;
  for (int i = 0; i < 6; i += 1) {
    if (float(i) < p_count) {
      float fi = p_count < 1.5 ? p_x1 : float(i);
      vec2 pos = p_count < 1.5 ? vec2(p_x0, p_y0) : nodeAt(fi);
      float h = hash21(vec2(fi + 0.5, floor(PLAY * 61.0) + 1.0));
      float r0 = p_nsize * (0.85 + 0.3 * h) * grow;
      float pul = 1.0 + p_pulse * 0.26 * sin(6.2831853 * (2.0 * U + h));
      float R = max(r0 * pul, 1e-4);
      vec2 q = (p - pos) / R;
      if (dot(q, q) <= 4.0) {
        float a = atan(q.y, q.x);
        float edge = 1.0 + 0.20 * sin(3.0 * a + h * 6.2831853) + 0.10 * sin(5.0 * a + h * 12.566 + 1.3);
        float d = length(q) - edge;
        d = min(d, length(q - vec2(0.24, -1.05)) - 0.27);
        d = min(d, length(q - vec2(-0.58, -0.72)) - 0.15);
        d = min(d, length(q - vec2(-0.78, 0.48)) - 0.11);
        if (d < best) {
          best = d;
          bq = q;
          br = R;
        }
      }
    }
  }
  if (best > 1e4) return vec4(0.0);
  float dw = best * br;
  vec3 body = mix(c0, c1, clamp(0.28 - 0.24 * bq.y, 0.0, 1.0));
  float hl = length(bq - vec2(-0.26, 0.30)) - 0.40;
  body = mix(body, c2, 0.9 * fillw(hl, 0.14));
  body = mix(body, c2, 0.34 * (1.0 - smoothstep(-0.9, -0.2, bq.y)));
  body = clamp(body, 0.0, 1.0);
  return vec4(inked(body, dw * 0.85), fillw(dw, 0.14));
}`,
});
