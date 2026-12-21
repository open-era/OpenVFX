import { defineShape } from '../core/define.ts';

// Shared frame of the leaf: blade axis along q.y after a slight tilt, s running 0 at the base to 1 at the tip.
const LEAF_FRAME = `
float leafHalf(float s, float breadth) {
  float S = clamp(s, 0.0, 1.0);
  float w = breadth * 0.94 * pow(S + 0.0001, 0.44) * pow(1.0 - S + 0.0001, 0.80);
  return w * (1.0 + 0.035 * sin(S * 19.0 + PLAY * 9.0));
}
float leafBend(float s) {
  float S = clamp(s, 0.0, 1.0);
  return 0.10 * sin(3.14159265 * S) - 0.03 * S;
}
`;

export const leafBacklight = defineShape({
  name: 'backlit-leaf-glow',
  about: 'A warm light blooming behind a leaf with soft rays peeking past its edges.',
  params: { size: 1, rays: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.96);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float lobes = 0.5 + 0.5 * cos(ang * 7.0 + 0.9 * sin(ang * 3.0 + PLAY * 6.2831853) + PLAY * 3.0);
  float ray = pow(lobes, 2.4) * p_rays;
  float x = clamp(1.0 - r / 0.99, 0.0, 1.0);
  if (EDGE < 0.2) {
    float reach = min(0.9, p_size * (0.50 + 0.11 * ray));
    float d = r - reach;
    float t = clamp(r / max(reach, 0.001), 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.0, 0.82, t));
    col = mix(col, c2, ray * smoothstep(0.42, 0.95, t));
    return vec4(inked(col, d * 1.6), fillw(d, 0.1));
  }
  float core = pow(clamp(1.0 - r / max(p_size * 0.86, 0.001), 0.0, 1.0), 2.2);
  float a = pow(x, 2.0) * (0.62 + 0.38 * (1.0 - ray));
  vec3 col = mix(c1, c0, core);
  col = mix(col, c2, 0.55 * ray * smoothstep(0.15, 0.9, r / max(p_size, 0.001)));
  return vec4(col, a);
}`,
});

export const leafBlade = defineShape({
  name: 'backlit-leaf-blade',
  about: 'A backlit pointed leaf with a short petiole, shaded halves and a translucent rim.',
  params: { breadth: 1 },
  glsl: `${LEAF_FRAME}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-0.30) * uv;
  float s = (q.y + 0.60) / 1.52;
  float S = clamp(s, 0.0, 1.0);
  float halfW = leafHalf(s, p_breadth);
  float x = q.x - leafBend(S);
  float bd = max(abs(x) - halfW, max(-s, s - 1.0) * 1.52);
  float petX = q.x - 0.02 * sin((q.y + 0.9) * 7.0);
  float stem = max(abs(petX) - 0.022 * (1.0 + 0.3 * smoothstep(-0.9, -0.62, q.y)), max(-0.93 - q.y, q.y + 0.60));
  float d = min(bd, stem);
  float across = clamp(x / max(halfW, 0.0001), -1.0, 1.0);
  float face = smoothstep(-0.012, 0.012, x);
  vec3 col = mix(c1, c0, 0.14 + 0.62 * face * (0.5 + 0.5 * S));
  float rim = smoothstep(0.56, 0.97, abs(across)) * smoothstep(0.0, 0.12, S);
  col = mix(col, c2, 0.42 * rim + 0.22 * smoothstep(0.62, 1.0, S));
  col = mix(col, c2, 0.16 * exp(-abs(x) * 70.0) * (1.0 - 0.5 * S));
  col *= 0.93 + 0.10 * vnoise(vec2(S * 11.0, x * 9.0) + PLAY * 23.0);
  col = mix(col, mix(c1, c0, 0.22) * 0.85, fillw(stem, 0.2));
  return vec4(inked(col, d * 2.2), fillw(d, 0.16));
}`,
});

export const leafMines = defineShape({
  name: 'backlit-leaf-mines',
  about: 'Meandering leaf-miner galleries with little chambers that light up one after another.',
  params: { breadth: 1, tunnels: 6, winding: 0.85, thick: 1, sweep: 1 },
  glsl: `${LEAF_FRAME}
float mineCurve(float s, float k1, float ph1, float k2, float ph2, float amp, float breadth) {
  float m = sin(s * k1 + ph1) * 0.70 + sin(s * k2 + ph2) * 0.30;
  return leafHalf(s, breadth) * (amp * 0.78 * m);
}
vec4 shape(vec2 uv) {
  vec2 q = rot2(-0.30) * uv;
  float s = (q.y + 0.60) / 1.52;
  float S = clamp(s, 0.0, 1.0);
  float halfW = leafHalf(s, p_breadth);
  float x = q.x - leafBend(S);
  float bd = max(abs(x) - halfW, max(-s, s - 1.0) * 1.52);
  float minD = 10.0;
  float beadD = 10.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_tunnels) {
      float r1 = hash21(vec2(fi * 3.17 + 1.3, 4.7 + PLAY * 11.0));
      float r2 = hash21(vec2(fi * 5.31 + 9.1, 2.3 + PLAY * 7.0));
      float r3 = hash21(vec2(fi * 2.13 + 6.7, 8.1 + PLAY * 3.0));
      float r4 = hash21(vec2(fi * 7.73 + 0.9, 1.9 + PLAY * 13.0));
      float s0 = 0.05 + 0.16 * r1;
      float s1 = 0.72 + 0.23 * r2;
      float k1 = 6.5 + 4.5 * r3;
      float k2 = 15.0 + 9.0 * r4;
      float ph1 = r1 * 6.2831853 + PLAY * 4.0;
      float ph2 = r2 * 6.2831853;
      float xc = mineCurve(s, k1, ph1, k2, ph2, p_winding, p_breadth);
      float h = 0.008;
      float slope = (mineCurve(s + h, k1, ph1, k2, ph2, p_winding, p_breadth)
        - mineCurve(s - h, k1, ph1, k2, ph2, p_winding, p_breadth)) / (2.0 * h * 1.52);
      float dPerp = (x - xc) / sqrt(1.0 + slope * slope);
      float blot = smoothstep(0.52, 0.94, 0.5 + 0.5 * sin(s * (25.0 + 11.0 * r3) + ph1 * 1.6));
      float w = p_thick * 0.030 * (0.60 + 0.95 * blot) * (0.9 + 0.1 * sin(s * 92.0 + ph2));
      float start = 0.04 + 0.14 * (fi / 7.0);
      float span = 0.48 / max(p_sweep, 0.2);
      float tp = clamp((U - start) / span, 0.0, 1.0);
      float ep = tp * tp * (3.0 - 2.0 * tp);
      float sHead = mix(s0, s1, ep);
      float dT = max(abs(dPerp) - w, (s0 - s) * 1.52);
      dT = max(dT, length(vec2(max(s - sHead, 0.0) * 1.52, dPerp)) - w);
      minD = min(minD, dT);
      float bOn = smoothstep(0.0, 0.10, tp) * (1.0 - smoothstep(0.86, 1.0, tp));
      float dB = length(vec2((s - sHead) * 1.52, dPerp)) - w * 1.15 * bOn;
      beadD = min(beadD, dB);
    }
  }
  minD = max(minD, bd);
  beadD = max(beadD, bd);
  float body = fillw(minD, 0.05);
  float casingD = minD - 0.013 * p_thick;
  float casing = fillw(casingD, 0.07);
  float ctr = clamp(-minD / max(p_thick * 0.028, 0.001), 0.0, 1.0);
  vec3 bed = mix(c2, c1, 0.35) * 0.75;
  vec3 lit = mix(c1, c0, smoothstep(0.10, 0.95, ctr));
  vec3 col = mix(bed, lit, body);
  float bead = fillw(beadD, 0.05);
  col = mix(col, mix(c1, c0, 0.85), bead);
  if (EDGE < 0.2) {
    return vec4(col, max(casing, max(body, bead)));
  }
  float glowA = halo(max(casingD, 0.0), 0.085 * p_thick) * 0.5;
  float alpha = clamp(max(casing * 0.72, body) + glowA * (1.0 - casing), 0.0, 1.0);
  return vec4(col, alpha);
}`,
});
