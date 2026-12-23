import { defineShape } from '../core/define.ts';

/** A flagstone slab that darkens behind a wavy wet front and holds small wet glints. */
export const sprinklerPaving = defineShape({
  name: 'sprinkler-paving',
  about: 'A jointed flagstone slab, dry on one side of a wavy wet front and dark gleaming wet stone behind it.',
  params: { grain: 0, front: -100, wet: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 H = max(SIZE, vec2(0.001));
  vec2 q = uv * H;
  float key = p_grain;
  float m = min(H.x, H.y) * 0.075 + 0.02;
  float r = min(H.x, H.y) * 0.11;
  vec2 b = abs(q) - (H - vec2(r + m));
  float edgeN = vnoise(q * 2.1 + vec2(key, 1.7));
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r + 0.026 * (edgeN - 0.5);
  vec2 g = (q + H) / (2.0 * H);
  float ry = g.y * 2.0;
  float row = floor(ry);
  float fy = min(fract(ry), 1.0 - fract(ry)) * H.y;
  float gx = g.x * 3.0 + 0.5 * row;
  float colId = floor(gx);
  float fx = min(fract(gx), 1.0 - fract(gx)) * (2.0 * H.x / 3.0);
  float fine = vnoise(q * 11.0 + vec2(3.1, key));
  float jd = min(fx, fy) + 0.012 * (fine - 0.5);
  float jline = fillw(jd - 0.020, 0.035);
  float cellTone = hash21(vec2(colId + key, row + 2.0));
  float mott = vnoise(q * 3.6 + key);
  float grit = hash21(floor(q * 42.0) + key);
  float accent = clamp(0.36 + 0.10 * (cellTone - 0.5) + 0.16 * (mott - 0.5), 0.16, 0.52);
  vec3 stone = mix(c0, c2, accent) * (0.86 + 0.14 * (fine - 0.5) + 0.08 * grit);
  stone *= 1.0 - 0.44 * jline;
  float wob = (vnoise(vec2(q.y * 3.1, key + 5.0)) - 0.5) * 0.34 + 0.10 * (edgeN - 0.5);
  float fpos = p_front + wob;
  float wetM = 1.0 - smoothstep(fpos - 0.05, fpos + 0.09, q.x);
  float damp = (1.0 - smoothstep(fpos + 0.02, fpos + 0.34, q.x)) * (1.0 - wetM);
  stone *= 1.0 - 0.10 * damp;
  float depthWet = clamp(p_wet, 0.0, 1.0);
  vec3 wetStone = mix(c0, c1, 0.55 + 0.35 * depthWet) * (1.0 - 0.42 * depthWet * (0.84 + 0.30 * fine));
  wetStone *= 1.0 - 0.38 * jline;
  float sheen = smoothstep(0.58, 0.90, vnoise(vec2(q.x * 0.9 - q.y * 0.55, q.y * 3.6) + vec2(key, 2.4)));
  float glint = smoothstep(0.78, 0.96, vnoise(q * 11.0 + key));
  wetStone = mix(wetStone, c0, (0.24 * sheen + 0.16 * glint * sheen) * (1.0 - 0.5 * jline));
  float rim = (1.0 - smoothstep(0.0, 0.12, abs(q.x - fpos))) * (1.0 - 0.5 * jline);
  wetStone = mix(wetStone, c0, 0.62 * rim);
  vec3 tone = mix(stone, wetStone, wetM);
  tone = mix(tone, c0, 0.08 * wetM * sheen);
  float dUv = d * 0.5 * (1.0 / H.x + 1.0 / H.y);
  return vec4(inked(tone, dUv), fillw(d, 0.22));
}`,
});

/** Alternating footprints that switch from a dry dusty scuff to a deep wet print with a glint rim as the front reaches each. */
export const sprinklerPrints = defineShape({
  name: 'sprinkler-prints',
  about: 'A trail of alternating footprints across the slab that turn from dry scuffs into dark wet prints, each with an expanding wetting ring.',
  params: { grain: 0, count: 5, ps: 0.38, wet: 0.72, front: -100, turn: 1.6, flight: 0.42, reach: 2 },
  glsl: `float spSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float spEll(vec2 p, vec2 c, vec2 r) {
  vec2 d = (p - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 H = max(SIZE, vec2(0.001));
  vec2 q = uv * H;
  float key = p_grain;
  float m = min(H.x, H.y) * 0.075 + 0.02;
  float r = min(H.x, H.y) * 0.11;
  vec2 b = abs(q) - (H - vec2(r + m));
  float dSlab = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - r;
  float count = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float ps = max(p_ps, 0.02);
  float span = 0.7 * H.x;
  vec3 tint = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < count) {
      float f = fi / max(count - 1.0, 1.0);
      float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float px = mix(-span, span, f);
      float py = side * 0.62 * ps + 0.04 * sin(fi * 2.1 + key);
      float ang = side * 0.12;
      vec2 rel = q - vec2(px, py);
      float ca = cos(ang), sa = sin(ang);
      vec2 l = vec2(ca * rel.x + sa * rel.y, (-sa * rel.x + ca * rel.y) * side) / (2.0 * ps);
      float heel = spEll(l, vec2(-0.28, -0.01), vec2(0.17, 0.15));
      float mid = spEll(l, vec2(-0.07, -0.02), vec2(0.18, 0.12));
      float ball = spEll(l, vec2(0.15, 0.01), vec2(0.19, 0.20));
      float sole = spSmin(spSmin(heel, mid, 0.09), ball, 0.09);
      float arch = spEll(l, vec2(-0.06, 0.275), vec2(0.17, 0.16));
      sole = max(sole, -arch);
      float toes = 8.0;
      for (int j = 0; j < 5; j++) {
        float fj = float(j);
        float fr = fj / 4.0;
        float ty = mix(0.17, -0.17, fr);
        float tx = 0.45 - 0.075 * fr * fr;
        float tr = mix(0.068, 0.044, fr);
        toes = min(toes, spEll(l, vec2(tx, ty), vec2(tr * 1.08, tr * 0.92)));
      }
      float dFoot = min(sole, toes) * (2.0 * ps);
      float covFoot = fillw(dFoot, 0.22);
      float hitT = p_flight + p_turn * acos(clamp(-px / max(p_reach, 0.001), -1.0, 1.0)) / 3.14159265;
      float since = T - hitT;
      float wet = smoothstep(px - 0.13, px + 0.13, p_front);
      float dust = 0.48 + 0.14 * vnoise(l * 6.5 + key);
      vec3 dryCol = c0 * dust + c2 * 0.06;
      float wk = 0.50 - 0.32 * clamp(p_wet, 0.0, 1.0);
      vec3 wetCol = c1 * wk * (0.86 + 0.24 * vnoise(l * 7.0 + key)) + c2 * 0.12;
      float inner = fillw(dFoot + 0.06, 0.22);
      float rim = clamp(covFoot - inner, 0.0, 1.0);
      wetCol = mix(wetCol, c0, 0.64 * rim);
      float streak = smoothstep(0.52, 0.86, vnoise(l * vec2(5.0, 13.0) + key)) * covFoot;
      wetCol = mix(wetCol, c0, 0.32 * streak);
      vec3 fCol = mix(dryCol, wetCol, wet);
      float ringT = since / 0.5;
      float alive = step(0.0, since) * step(ringT, 1.0);
      float rr = ps * (1.15 + 1.55 * (1.0 - pow(1.0 - clamp(ringT, 0.0, 1.0), 2.0)));
      float rw = ps * 0.05 * (1.0 - 0.5 * clamp(ringT, 0.0, 1.0));
      float dRing = abs(length(rel) - rr) - max(rw, 0.006);
      float cRing = fillw(dRing, 0.10) * alive;
      vec3 rCol = mix(c0, c1, 0.30);
      vec3 cMix = mix(fCol, rCol, clamp(cRing, 0.0, 1.0));
      float cAll = max(covFoot, cRing);
      if (cAll > 0.002) {
        tint = mix(tint, cMix, cAll);
        cov = max(cov, cAll);
      }
    }
  }
  cov *= fillw(dSlab, 0.2);
  return vec4(tint, cov);
}`,
});
