import { defineShape } from '../core/define.ts';

/** One hollow bamboo chime tube, hanging: rounded ends, cylinder light, two raised nodes and the open mouth at the bottom. */
export const bambooTube = defineShape({
  name: 'bamboo-tube',
  about: 'A cut bamboo chime tube seen from the side, with two raised nodes, a shaded barrel and a hollow open mouth.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  // Silhouette: a cut bamboo tube, slightly wider at the top where the cord ties it.
  vec2 q = vec2(uv.x * (1.0 + 0.06 * uv.y), uv.y);
  vec2 dq = abs(q) - vec2(0.65, 0.80);
  float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - 0.14;
  // Cylinder light: a bright band left of centre, falling into shade on the right.
  float u = clamp(uv.x / 0.79, -1.0, 1.0);
  float hi = 1.0 - smoothstep(0.0, 0.60, abs(u + 0.30));
  vec3 col = mix(c1, c0, 0.20 + 0.80 * hi);
  col = mix(col, c2, 0.40 * smoothstep(-0.08, 0.85, u));
  col = mix(col, c1, 0.22 * smoothstep(0.1, 1.0, u));
  // Bright glint along the left edge.
  col = mix(col, c2, 0.45 * fillw((abs(u + 0.70) - 0.08) * 0.8, 0.25));
  // Two raised bamboo nodes: a shaded groove with a bright accent lip above it.
  float ny = min(abs(uv.y + 0.38), abs(uv.y - 0.40));
  float groove = fillw((ny - 0.075) * 1.1, 0.3);
  col = mix(col, mix(c1, c0, 0.05), groove * 0.95);
  float lip = fillw((abs(ny - 0.11) - 0.028) * 1.15, 0.24);
  col = mix(col, c2, lip * 0.85);
  // The hollow open mouth at the bottom with a bright cut rim, and the wind chime slit up from it.
  vec2 mq = vec2(uv.x / 0.66, (uv.y + 0.815) / 0.115);
  float md = (length(mq) - 1.0) * 0.115;
  col = mix(col, mix(c1, c0, 0.04), fillw(md, 0.34));
  col = mix(col, c0, stroke(md + 0.012, 0.032) * 0.75);
  float slit = max(abs(uv.x) - 0.06, abs(uv.y + 0.60) - 0.22);
  col = mix(col, mix(c1, c0, 0.05), fillw(slit, 0.24) * 0.85);
  return vec4(inked(col, d), fill(d));
}`,
});

/** One fallen leaf seen flat: a pointed blade with a bent midrib and a short stem. */
export const leafBlade = defineShape({
  name: 'leaf-blade',
  about: 'A single pointed leaf blade with a curved midrib, used for the leaf that taps a chime.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  // The blade fits inside its quad with a margin on every side.
  float x = uv.x / 0.86;
  float prof = pow(max(0.0, 1.0 - x * x), 0.64);
  float w = 0.60 * prof * (1.0 - 0.16 * x);
  float bend = 0.08 * (x * x - 0.40);
  float dy = uv.y - bend;
  float d = abs(dy) - w;
  // Two-tone blade: light catches the upper half, the low half takes the deeper colour.
  float across = clamp(dy / max(w, 0.04), -1.0, 1.0);
  vec3 col = mix(c0, c1, 0.5 + 0.5 * across);
  // Midrib: an accent line running the length of the leaf.
  col = mix(col, c2, fillw((abs(dy) - 0.032 * prof) * 1.3, 0.3) * 0.9);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The bamboo rail and its hanging cords, drawn as one prop so the chimes can be switched off together. */
export const chimeFrame = defineShape({
  name: 'chime-frame',
  about: 'A horizontal bamboo rail with hanging cords and knots, in effect units.',
  params: { spread: 1.35, count: 5, rail: 0.14, bottom: -0.14, cord: 0.016, beam: 0.042, over: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float hh = max(SIZE.y, 0.001);
  float stepX = p_count > 1.5 ? 2.0 * p_spread / (p_count - 1.0) : 0.0;
  float midY = 0.5 * (p_rail + p_bottom);
  float halfY = 0.5 * (p_rail - p_bottom);
  float dCord = 1e5;
  float dKnot = 1e5;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      float xi = (float(i) - 0.5 * (p_count - 1.0)) * stepX;
      vec2 dq = vec2(abs(q.x - xi), abs(q.y - midY) - halfY);
      float dc = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - p_cord;
      dCord = min(dCord, dc);
      float dk = length(vec2(q.x - xi, q.y - p_rail)) - p_cord * 2.3;
      dKnot = min(dKnot, dk);
    }
  }
  // The rail lies across the top, rounded at both ends: half thickness p_beam, corners rounded by 0.7 of it.
  float rr = p_beam * 0.7;
  float halfX = p_spread + p_over;
  vec2 rq = vec2(abs(q.x) - (halfX - rr), abs(q.y - p_rail) - (p_beam - rr));
  float dRail = length(max(rq, 0.0)) + min(max(rq.x, rq.y), 0.0) - rr;
  float d = min(min(dCord, dRail), dKnot);
  float shade = smoothstep(-p_beam, p_beam, q.y - p_rail);
  vec3 col = mix(c0, c1, 0.55 - 0.45 * shade);
  col = mix(col, c2, fillw((abs(q.y - p_rail + p_beam * 0.5) - p_beam * 0.22) / hh, 0.1) * 0.45);
  col = mix(col, c2, fillw(dKnot / hh, 0.12) * 0.9);
  float dcU = dCord / hh;
  float railU = dRail / hh;
  col = mix(col, mix(c0, c1, 0.75), fillw(dcU, 0.14) * 0.7);
  return vec4(inked(col, d / hh), max(fillw(dcU, 0.14), fillw(railU, 0.14)));
}`,
});

/**
 * The chime's answer: one soft ring spreading from each tube as a leaf taps it, with a short bloom at the
 * touch and small bright flecks riding the crest. All of the tubes' rings live in this one shape.
 */
export const chimeRipple = defineShape({
  name: 'chime-ripple',
  about: 'Expanding rings, a touch bloom and small flecks for every tube tapped in a loop; flat themes draw solid shrinking rings.',
  params: { spread: 1.35, count: 5, base: 0.72, step: 0.6, period: 4, life: 1.1, reach: 0.62, width: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float sc = max(SIZE.y, 0.001);
  float solidMode = step(EDGE, 0.2);
  float stepX = p_count > 1.5 ? 2.0 * p_spread / (p_count - 1.0) : 0.0;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      float xi = (float(i) - 0.5 * (p_count - 1.0)) * stepX;
      float tap = p_base + float(i) * p_step;
      float tau = fract((T - tap) / p_period) * p_period;
      if (tau < p_life) {
        float pr = clamp(tau / p_life, 0.0, 1.0);
        vec2 qq = q - vec2(xi, 0.0);
        float r = length(qq);
        float ang = atan(qq.y, qq.x);
        float eased = 1.0 - pow(1.0 - pr, 2.2);
        float wave = 1.0 + 0.05 * sin(ang * 6.0 + float(i) * 1.4);
        float R = (0.10 + p_reach * eased) * wave;
        float w = p_width * pow(1.0 - pr, 1.15) * (0.5 + 0.5 * (1.0 - pr));
        float dR = (r - R) / sc;
        float wU = w / sc;
        float ring = stroke(dR, wU);
        float w2U = wU * 0.55;
        float ring2 = stroke((r - R * 0.56) / sc, w2U);
        if (solidMode > 0.5 && (wU < 0.006 + 0.55 * PIXEL || w2U < 0.006 + 0.45 * PIXEL)) {
          ring = 0.0;
          ring2 = 0.0;
        }
        float fade = mix(pow(1.0 - pr, 1.35), 1.0, solidMode);
        vec3 rc = mix(c1, c0, 0.5 + 0.5 * sin(ang * 3.0 + float(i) * 1.1));
        float c2f = clamp(ring2 * fade * 0.85, 0.0, 1.0);
        rgb = mix(rgb, mix(rc, c2, 0.55), c2f);
        alpha = max(alpha, c2f);
        float cov = clamp(ring * fade, 0.0, 1.0);
        rgb = mix(rgb, rc, cov);
        alpha = max(alpha, cov);
        // Small flecks thrown off the crest: four dots riding the ring outward.
        for (int k = 0; k < 4; k++) {
          float fa = (float(k) + 0.5) * 1.5707963 + float(i) * 0.7;
          vec2 fp = vec2(cos(fa), sin(fa)) * R * 1.02;
          float fsize = p_width * (1.0 - pr) * (0.85 - 0.1 * float(k));
          float fd = (length(qq - fp) - fsize) / sc;
          float fleck = fillw(fd, 0.12) * mix(pow(1.0 - pr, 2.0), 1.0, solidMode);
          if (solidMode > 0.5 && fsize < 0.35 * PIXEL * sc) fleck = 0.0;
          rgb = mix(rgb, mix(c0, c2, 0.35), fleck);
          alpha = max(alpha, fleck);
        }
        if (solidMode > 0.5) {
          float cr = 0.17 - 0.36 * pr;
          if (cr > 0.012) {
            float dotv = fillw((r - cr) / sc, 0.12);
            rgb = mix(rgb, mix(c0, c2, 0.45), dotv);
            alpha = max(alpha, dotv);
          }
        } else {
          float Rw = 0.20 + 0.42 * p_reach * (0.35 + 0.65 * eased);
          float g = halo(r / sc, Rw / sc) * pow(1.0 - pr, 2.0) * 0.8;
          rgb = mix(rgb, c2, g * 0.8);
          alpha = max(alpha, clamp(g, 0.0, 1.0));
        }
      }
    }
  }
  return vec4(rgb, alpha);
}`,
});
