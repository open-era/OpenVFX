import { defineShape } from '../core/define.ts';

/**
 * One weather symbol drawn as a small constellation: thin lines joining bright star nodes.
 * symbol: 0 sun, 1 rain cloud, 2 snowflake, 3 lightning bolt, 4 wind curls.
 * weight: half-width of the lines in uv. node: radius of the star nodes in uv. pulse: 0..1 twinkle.
 */
export const weatherSymbol = defineShape({
  name: 'weather-symbol',
  about: 'A sun, rain cloud, snowflake, lightning bolt or wind curl drawn as linked stars.',
  params: { symbol: 0, weight: 0.062, node: 0.084, pulse: 0.5 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float sym = floor(p_symbol + 0.5);
  float dl = 100.0;
  float dn = 100.0;
  // Geometry is laid out in a slightly smaller box than the quad so the halo never touches the quad border.
  vec2 p = uv * 1.34;
  if (sym < 0.5) {
    // Sun: a ring of eight stars joined around, and eight short rays out to star tips.
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.7853982;
      float a2 = float(k + 1) * 0.7853982;
      vec2 d0 = vec2(cos(a), sin(a));
      vec2 d1 = vec2(cos(a2), sin(a2));
      vec2 r0 = d0 * 0.34;
      vec2 r1 = d1 * 0.34;
      vec2 tip = d0 * 0.78;
      dl = min(dl, seg(p, r0, r1));
      dl = min(dl, seg(p, d0 * 0.50, tip));
      dn = min(dn, length(p - r0));
      dn = min(dn, length(p - tip));
    }
  } else if (sym < 1.5) {
    // Rain cloud: a three-bump cloud outline with three slanted rain streaks falling below it.
    vec2 k0 = vec2(-0.58, -0.14);
    vec2 k1 = vec2(-0.63, 0.05);
    vec2 k2 = vec2(-0.47, 0.25);
    vec2 k3 = vec2(-0.25, 0.18);
    vec2 k4 = vec2(0.00, 0.45);
    vec2 k5 = vec2(0.30, 0.20);
    vec2 k6 = vec2(0.50, 0.30);
    vec2 k7 = vec2(0.64, 0.08);
    vec2 k8 = vec2(0.56, -0.14);
    dl = min(dl, seg(p, k0, k1));
    dl = min(dl, seg(p, k1, k2));
    dl = min(dl, seg(p, k2, k3));
    dl = min(dl, seg(p, k3, k4));
    dl = min(dl, seg(p, k4, k5));
    dl = min(dl, seg(p, k5, k6));
    dl = min(dl, seg(p, k6, k7));
    dl = min(dl, seg(p, k7, k8));
    dl = min(dl, seg(p, k8, k0));
    dn = min(dn, length(p - k0));
    dn = min(dn, length(p - k1));
    dn = min(dn, length(p - k2));
    dn = min(dn, length(p - k3));
    dn = min(dn, length(p - k4));
    dn = min(dn, length(p - k5));
    dn = min(dn, length(p - k6));
    dn = min(dn, length(p - k7));
    dn = min(dn, length(p - k8));
    vec2 r0 = vec2(-0.28, -0.28);
    vec2 r1 = vec2(-0.40, -0.64);
    vec2 r2 = vec2(0.03, -0.28);
    vec2 r3 = vec2(-0.09, -0.64);
    vec2 r4 = vec2(0.34, -0.28);
    vec2 r5 = vec2(0.22, -0.64);
    dl = min(dl, seg(p, r0, r1));
    dl = min(dl, seg(p, r2, r3));
    dl = min(dl, seg(p, r4, r5));
    dn = min(dn, length(p - r1));
    dn = min(dn, length(p - r3));
    dn = min(dn, length(p - r5));
  } else if (sym < 2.5) {
    // Snowflake: six arms from a centre star, each with a pair of chevron branches.
    dn = min(dn, length(p));
    for (int k = 0; k < 6; k++) {
      float a = 1.5707963 + float(k) * 1.0471976;
      vec2 d = vec2(cos(a), sin(a));
      vec2 q = vec2(-d.y, d.x);
      vec2 base = d * 0.44;
      vec2 tip = d * 0.78;
      vec2 b1 = base + (d * 0.63 + q * 0.78) * 0.26;
      vec2 b2 = base + (d * 0.63 - q * 0.78) * 0.26;
      dl = min(dl, seg(p, d * 0.10, tip));
      dl = min(dl, seg(p, base, b1));
      dl = min(dl, seg(p, base, b2));
      dn = min(dn, length(p - tip));
      dn = min(dn, length(p - b1));
      dn = min(dn, length(p - b2));
    }
  } else if (sym < 3.5) {
    // Lightning bolt: the angular outline drawn vertex to vertex.
    vec2 a0 = vec2(0.26, 0.80);
    vec2 a1 = vec2(-0.38, 0.02);
    vec2 a2 = vec2(-0.04, 0.02);
    vec2 a3 = vec2(-0.20, -0.80);
    vec2 a4 = vec2(0.42, -0.04);
    vec2 a5 = vec2(0.08, -0.04);
    dl = min(dl, seg(p, a0, a1));
    dl = min(dl, seg(p, a1, a2));
    dl = min(dl, seg(p, a2, a3));
    dl = min(dl, seg(p, a3, a4));
    dl = min(dl, seg(p, a4, a5));
    dl = min(dl, seg(p, a5, a0));
    dn = min(dn, length(p - a0));
    dn = min(dn, length(p - a1));
    dn = min(dn, length(p - a2));
    dn = min(dn, length(p - a3));
    dn = min(dn, length(p - a4));
    dn = min(dn, length(p - a5));
  } else {
    // Wind: three flowing lines with a curl at the end of the top and bottom one.
    vec2 t0 = vec2(-0.68, 0.42);
    vec2 t1 = vec2(0.28, 0.42);
    vec2 t2 = vec2(0.50, 0.48);
    vec2 t3 = vec2(0.62, 0.60);
    vec2 t4 = vec2(0.58, 0.72);
    vec2 t5 = vec2(0.46, 0.76);
    vec2 t6 = vec2(0.36, 0.68);
    dl = min(dl, seg(p, t0, t1));
    dl = min(dl, seg(p, t1, t2));
    dl = min(dl, seg(p, t2, t3));
    dl = min(dl, seg(p, t3, t4));
    dl = min(dl, seg(p, t4, t5));
    dl = min(dl, seg(p, t5, t6));
    dn = min(dn, length(p - t0));
    dn = min(dn, length(p - t1));
    dn = min(dn, length(p - t2));
    dn = min(dn, length(p - t3));
    dn = min(dn, length(p - t4));
    dn = min(dn, length(p - t5));
    dn = min(dn, length(p - t6));
    vec2 m0 = vec2(-0.68, 0.06);
    vec2 m1 = vec2(0.66, 0.06);
    dl = min(dl, seg(p, m0, m1));
    dn = min(dn, length(p - m0));
    dn = min(dn, length(p - m1));
    vec2 b0 = vec2(-0.68, -0.30);
    vec2 b1 = vec2(0.22, -0.30);
    vec2 b2 = vec2(0.44, -0.36);
    vec2 b3 = vec2(0.56, -0.48);
    vec2 b4 = vec2(0.52, -0.60);
    vec2 b5 = vec2(0.40, -0.64);
    vec2 b6 = vec2(0.30, -0.56);
    dl = min(dl, seg(p, b0, b1));
    dl = min(dl, seg(p, b1, b2));
    dl = min(dl, seg(p, b2, b3));
    dl = min(dl, seg(p, b3, b4));
    dl = min(dl, seg(p, b4, b5));
    dl = min(dl, seg(p, b5, b6));
    dn = min(dn, length(p - b0));
    dn = min(dn, length(p - b1));
    dn = min(dn, length(p - b2));
    dn = min(dn, length(p - b3));
    dn = min(dn, length(p - b4));
    dn = min(dn, length(p - b5));
    dn = min(dn, length(p - b6));
  }
  float wHalf = max(p_weight, 0.55 * PIXEL);
  float nrad = p_node * (0.82 + 0.32 * p_pulse);
  float aLine = stroke(dl, wHalf);
  float aNode = fillw(dn - nrad, 0.22);
  float aBody = max(aLine, aNode);
  // Glow only in the soft styles: flat styles stay crisp with no faint halo to leave a ghost.
  float soft = smoothstep(0.2, 0.5, EDGE);
  float glow = soft * EDGE * (0.5 * halo(max(dl - wHalf, 0.0), 0.17) + 0.85 * halo(max(dn - nrad, 0.0), 0.27));
  float a = max(aBody, glow);
  vec3 lc = mix(c0, c1, clamp(0.45 + 0.55 * (uv.x * 0.7 + uv.y * 0.7), 0.0, 1.0));
  vec3 nc = c2;
  vec3 gc = mix(c1, c2, 0.5);
  float mixLine = clamp(aNode / max(aLine + aNode, 0.0001), 0.0, 1.0);
  vec3 col = mix(gc, mix(lc, nc, mixLine), clamp(aBody / max(a, 0.0001), 0.0, 1.0));
  return vec4(col, a);
}`,
});
