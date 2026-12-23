import { defineShape } from '../core/index.ts';

/**
 * Shared ground quad for the sand bed (layer 0) and the cast shadow of the swinging milk pail (layer 1).
 * The shader works in effect units around the patch centre (cx, cy); `u` is the quad half-size at full size,
 * so a shrinking `close` or a part's size scales the patch and its shadow together.
 */
export const milkPailScene = defineShape({
  name: 'milk-pail-swing',
  about: 'A sunlit patch of rippled sand and the swinging cast shadow of a hanging milk pail sweeping over it.',
  params: {
    layer: 0, cx: 1, cy: 0.45, radius: 2.1, ridges: 6, phase: 0,
    slant: 0.34, cast: 1.15, az: -0.22, girth: 1.18, rope: 1.15, pivot: 2.85,
    depth: 0.9, soft: 0.09, swing: 0, u: 2.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = max(SIZE.x, 0.001);
  float f = max(S / max(p_u, 0.001), 1e-4);
  vec2 C = vec2(p_cx, p_cy);
  vec2 g = C + uv * SIZE / f;
  vec2 dv = g - C;
  float ang = atan(dv.y, dv.x);
  float wob = 0.045 * sin(3.0 * ang + p_phase) + 0.026 * sin(5.0 * ang - 1.7 * p_phase) + 0.015 * sin(7.0 * ang + 1.3);
  float edgeR = p_radius * (1.0 + wob);
  float rr = length(dv * vec2(1.0, 0.94));
  float duv = (rr - edgeR) / p_u;
  float cover = fillw(duv, 0.2);
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  vec2 sunPl = -vec2(cos(p_slant), sin(p_slant));
  float lit = clamp(0.5 + 0.5 * dot(dv, sunPl) / max(0.05, edgeR), 0.0, 1.0);

  if (p_layer < 0.5) {
    float rip = dot(g, vec2(0.78, 0.62)) / max(0.05, p_radius) * p_ridges
      + 0.34 * vnoise(g * 1.5 + p_phase)
      + 0.07 * sin(dot(g, vec2(-0.42, 0.91)) * 3.2 + p_phase);
    float wave = sin(6.2831853 * rip);
    float h = 0.5 + 0.5 * wave;
    float ridge = smoothstep(0.6, 0.9, h) * (1.0 - smoothstep(0.92, 1.0, h));
    float trough = (1.0 - smoothstep(0.04, 0.36, h));
    float bed = vnoise(g * 0.55 + p_phase * 0.4) - 0.5;
    float spans = smoothstep(0.18, 0.72, vnoise(g * 0.75 + p_phase * 0.8));
    float grit = hash21(floor((g + p_phase) * 130.0));
    vec3 sand = mix(c1, c0, clamp(0.32 + 0.5 * lit + 0.05 * wave * spans + 0.14 * bed, 0.0, 1.0));
    sand = mix(sand, c1, 0.12 * trough * spans);
    sand = mix(sand, c2, 0.5 * ridge * spans * (0.25 + 0.75 * lit) + 0.07 * step(0.94, grit));
    sand *= 0.95 + 0.06 * (grit - 0.5);
    if (hard > 0.5) {
      sand = mix(c1, c0, clamp(0.24 + 0.58 * lit + 0.16 * bed, 0.0, 1.0));
      float line = smoothstep(0.6, 0.86, h) * (1.0 - smoothstep(0.9, 1.0, h)) * spans;
      sand = mix(sand, c2, 0.65 * line);
    }
    sand = mix(sand, c2, 0.34 * smoothstep(-0.15, -0.01, duv));
    sand = mix(sand, mix(c1, c0, 0.3), 0.35 * smoothstep(-0.16, 0.0, duv));
    return vec4(inked(sand, duv * 1.4), cover);
  }

  // Layer 1: the cast shadow of the swinging pail, its bail handle and the rope.
  float th = p_swing;
  vec2 dir = vec2(cos(p_az), sin(p_az));
  vec2 sun = p_cast * vec2(cos(p_slant), sin(p_slant));
  float L = p_rope;
  vec2 bA = dir * (L * sin(th));
  float zA = p_pivot - L * cos(th);
  vec2 A0 = bA + zA * sun;
  vec2 Et = cos(th) * dir + sin(th) * sun;
  vec2 Es = sin(th) * dir - cos(th) * sun;
  float det = Et.x * Es.y - Et.y * Es.x;
  float sgn = det < 0.0 ? -1.0 : 1.0;
  float ad = max(abs(det), 0.24);
  det = sgn * ad;
  vec2 q = g - A0;
  float tl = (q.x * Es.y - q.y * Es.x) / det;
  float sl = (Et.x * q.y - Et.y * q.x) / det;
  float gg = p_girth;
  float Hh = 0.45 * gg;
  float Hb = 0.85 * gg;
  float wR = 0.55 * gg;
  float wB = 0.38 * gg;
  float wA = 0.52 * gg;
  float ww = mix(wR, wB, clamp((sl - Hh) / Hb, 0.0, 1.0));
  float dB = max(abs(tl) - ww, max(Hh - sl, sl - (Hh + Hb)));
  float dRim = max(abs(tl) - (wR + 0.05 * gg), abs(sl - Hh) - 0.05 * gg);
  float dFoot = max(abs(tl) - (wB + 0.045 * gg), abs(sl - (Hh + Hb)) - 0.045 * gg);
  float e = length(vec2(tl / max(wA, 0.01), (sl - Hh) / max(Hh, 0.01)));
  float gr = length(vec2(tl / (wA * wA), (sl - Hh) / (Hh * Hh))) / max(e, 1e-4);
  float dArch = max(abs(e - 1.0) / max(gr, 1e-4) - 0.06 * gg, sl - Hh);
  float dLocal = min(min(dB, dRim), min(dFoot, dArch));
  float dPail = dLocal * sqrt(ad);
  // Rope shadow from the pivot's ground shadow down to the pail's handle apex.
  vec2 pivS = p_pivot * sun;
  vec2 pa = g - pivS;
  vec2 ba = A0 - pivS;
  float hp = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float dRope = length(pa - ba * hp) - 0.03 * L;
  float d = min(dPail, dRope);
  float duv2 = d / p_u;
  float umbra = fillw(duv2, 0.16);
  float pen = halo(max(duv2, 0.0), p_soft / p_u) * EDGE;
  float cov = max(umbra, 0.52 * pen);
  vec3 col = mix(mix(c0, c1, 0.55), c2, 0.42) * 0.36;
  float shade = 1.0;
  if (hard > 0.5) {
    col *= 0.55 + 0.35 * (1.0 - p_depth);
    shade = step(0.05, cov) * cover;
  } else {
    shade = cov * p_depth * cover;
  }
  return vec4(col, shade);
}`,
});
