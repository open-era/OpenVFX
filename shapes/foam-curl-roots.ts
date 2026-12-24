// Shapes for water.foam-curl-roots: the flowing stream surface, the gnarled root tangle standing in it,
// and the lacy collar of foam that wraps around the roots and peels off downstream.
import { defineShape } from '../core/define.ts';

/**
 * A broad stretch of shallow stream seen from above: wobbling banks, streamlines that split and bend around the
 * roots at the centre, rings spreading off the root base and a widening wake downstream. Mid water (c0), deep
 * water (c1) and bright current lines (c2). `drift` 0..1 scrolls the current; `curl` bends the streamlines harder.
 */
export const streamFlow = defineShape({
  name: 'stream-flow',
  about: 'A shallow stream patch whose bright current lanes bend and curl around the roots at its centre.',
  params: { drift: 0, curl: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float n = fbm(p * vec2(2.2, 3.0) + vec2(1.7, 0.6) + PLAY * 4.0);
  // Wavy river banks, rounded at both ends.
  float bank = 0.68 + 0.05 * sin(p.x * 2.3 + 0.6) + 0.04 * sin(p.x * 4.1 + 2.0) + 0.22 * (n - 0.5);
  vec2 q = vec2(abs(p.x) - 0.60, abs(p.y) - (bank - 0.28));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.28;
  float travel = p_drift * 6.283185;
  // Streamlines squeeze away from the root cluster, so the lanes part and bend around it.
  vec2 o = p - vec2(0.03, 0.0);
  float bend = 0.9 * p_curl * exp(-o.x * o.x * 4.2) / (0.15 + o.y * o.y * 1.5);
  bend = min(bend, 0.78);
  float psi = o.y * (1.0 - bend);
  float wig = 0.4 * sin(p.x * 3.0 - travel * 2.0 + psi * 5.0);
  float lane = 0.5 + 0.5 * sin(psi * 12.0 + wig);
  float lane2 = 0.5 + 0.5 * sin(psi * 7.5 - 0.7 * wig + 1.7);
  float dash = 0.5 + 0.5 * sin(p.x * 6.0 - travel * 3.0 + psi * 8.0);
  float lanes = max(smoothstep(0.58, 0.94, lane), 0.6 * smoothstep(0.7, 0.96, lane2)) * smoothstep(0.24, 0.78, dash);
  // Rings spreading around the root base.
  float r = length(p * vec2(0.94, 1.36));
  float rings = smoothstep(0.62, 0.96, 0.5 + 0.5 * sin(r * 12.0 - travel * 2.5)) * (1.0 - smoothstep(0.2, 0.82, r));
  // A widening wake of broken foam behind the roots.
  float wakeY = abs(p.y) - (0.30 * max(p.x, 0.0) + 0.1);
  float wake = stroke(wakeY, 0.03) * smoothstep(0.02, 0.14, p.x) * (1.0 - smoothstep(0.42, 0.98, p.x))
    * smoothstep(0.25, 0.65, 0.5 + 0.5 * sin(p.x * 8.0 - travel * 3.0));
  // Colour: shoals are lighter mid water (c0), the deep centre (c1), bright lanes (c2).
  float deep = smoothstep(0.06, 0.55, -d);
  float inside = smoothstep(0.02, 0.08, -d);
  vec3 col = mix(c0, c1, 0.28 + 0.58 * deep);
  col = mix(col, c2, 0.66 * lanes * inside);
  col = mix(col, c2, 0.50 * rings * inside);
  col = mix(col, c2, 0.66 * wake * inside);
  col = mix(col, c0, 0.28 * (1.0 - smoothstep(0.0, 0.14, -d)));
  return vec4(inked(col, 1.9 * d), fillw(d, 1.0));
}`,
});

/**
 * A gnarled knot of exposed tree roots rising from the water line: a thick woody bole with arching, curling limbs
 * and splayed toes. Bark is lit from the upper left (c0 highlight, c1 body, c2 mossy patches). `sway` bends the
 * tips a little; `girth` fattens every limb; `phase` shifts the bark and moss pattern.
 */
export const rootTangle = defineShape({
  name: 'root-tangle',
  about: 'A gnarled tangle of arching tree roots with lit bark ridges and mossy patches, standing on the ground line.',
  params: { girth: 1, sway: 0, phase: 0.3, lean: 0, spread: 1 },
  glsl: `vec2 bez(vec2 a, vec2 b, vec2 c, float t) {
  float s = 1.0 - t;
  return s * s * a + 2.0 * s * t * b + t * t * c;
}
float seg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
  return length(p - a - ab * t) - mix(r0, r1, t);
}
vec2 limbPair(vec2 p, vec2 a, vec2 b, vec2 c, float r0, float r1) {
  vec2 prev = a;
  float pr = r0;
  float body = 1e5;
  float lit = 1e5;
  vec2 pl = p - vec2(0.042, 0.055);
  for (int i = 1; i <= 4; i++) {
    float t = float(i) * 0.25;
    vec2 q = bez(a, b, c, t);
    float qr = mix(r0, r1, t);
    body = min(body, seg(p, prev, q, pr, qr));
    lit = min(lit, seg(pl, prev, q, pr * 0.44, qr * 0.44));
    prev = q;
    pr = qr;
  }
  return vec2(body, lit);
}
vec4 shape(vec2 uv) {
  float g = p_girth;
  vec2 p = vec2(uv.x / max(p_spread, 0.45), uv.y);
  vec2 sw = vec2(p_sway + p_lean * 0.18, 0.0);
  vec2 mb = vec2(p_lean * 0.08, 0.0);
  vec2 acc = vec2(1e5, 1e5);
  // Thick woody bole and buttress knot on the ground line.
  acc = min(acc, limbPair(p, vec2(-0.26, -0.60), vec2(0.0, -0.66), vec2(0.26, -0.60), 0.19 * g, 0.2 * g));
  acc = min(acc, limbPair(p, vec2(-0.10, -0.60), vec2(0.02, -0.42), vec2(0.04, -0.16) + mb, 0.30 * g, 0.24 * g));
  // Thick root legs plunging into the water left and right.
  acc = min(acc, limbPair(p, vec2(-0.06, -0.44), vec2(-0.50, -0.24) + mb, vec2(-0.72, -0.76), 0.22 * g, 0.095 * g));
  acc = min(acc, limbPair(p, vec2(0.12, -0.44), vec2(0.54, -0.22) + mb, vec2(0.74, -0.74), 0.22 * g, 0.095 * g));
  // Heavy branches arching up from the trunk.
  acc = min(acc, limbPair(p, vec2(0.00, -0.16), vec2(0.40, 0.16) + mb, vec2(0.54, 0.62) + sw, 0.22 * g, 0.105 * g));
  acc = min(acc, limbPair(p, vec2(-0.12, -0.18), vec2(-0.48, 0.08) + mb, vec2(-0.58, 0.54) + sw, 0.20 * g, 0.10 * g));
  acc = min(acc, limbPair(p, vec2(0.04, -0.04), vec2(0.16, 0.32) + mb, vec2(0.02, 0.64) + sw, 0.15 * g, 0.08 * g));
  // Knobbly forks curling off the two main branches.
  acc = min(acc, limbPair(p, vec2(0.42, 0.42), vec2(0.54, 0.62), vec2(0.32, 0.82) + sw, 0.11 * g, 0.06 * g));
  acc = min(acc, limbPair(p, vec2(-0.46, 0.26), vec2(-0.66, 0.42), vec2(-0.70, 0.70) + sw, 0.11 * g, 0.062 * g));
  // Short rootlets off the legs.
  acc = min(acc, limbPair(p, vec2(-0.42, -0.42), vec2(-0.66, -0.34), vec2(-0.74, -0.10) + sw, 0.10 * g, 0.048 * g));
  acc = min(acc, limbPair(p, vec2(0.44, -0.38), vec2(0.68, -0.32), vec2(0.72, -0.10) + sw, 0.10 * g, 0.048 * g));
  // Short toes gripping the water.
  acc = min(acc, limbPair(p, vec2(-0.22, -0.70), vec2(-0.42, -0.82), vec2(-0.56, -0.80), 0.12 * g, 0.05 * g));
  acc = min(acc, limbPair(p, vec2(0.22, -0.70), vec2(0.44, -0.82), vec2(0.58, -0.80), 0.12 * g, 0.05 * g));
  // Bark ridges and moss.
  float grain = fbm(p * vec2(7.0, 5.0) + vec2(2.3, 1.1) + p_phase * 5.0 + PLAY * 3.0);
  float bark = 0.45 + 0.55 * smoothstep(0.25, 0.78, grain);
  vec3 col = mix(c1 * 0.58, c1, 0.35 + 0.65 * bark);
  col = mix(col, c0, fillw(acc.y, 0.22) * (0.72 + 0.28 * grain));
  float moss = smoothstep(0.56, 0.78, fbm(p * vec2(4.2, 3.4) + vec2(0.4, 2.6) + p_phase * 3.0 + PLAY * 7.0));
  col = mix(col, c2, 0.40 * moss * (0.45 + 0.55 * fillw(acc.y, 0.6)));
  return vec4(inked(col, 1.7 * acc.x), fillw(acc.x, 0.8));
}`,
});

/**
 * A lacy collar of froth around the root bases: a broken ring of scalloped bubbles pierced by clear windows,
 * loose pearls, and two foam streaks peeling off downstream. Top froth (c0), body (c1), bubble shadows (c2).
 * `drift` 0..1 scrolls and turns the froth; `curl` widens the collar; `lace` opens the bubble windows.
 */
export const foamCollar = defineShape({
  name: 'foam-collar',
  about: 'A lacy broken ring of froth and trailing foam streaks that wraps the root bases on the water surface.',
  params: { drift: 0, curl: 0.7, lace: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p *= 1.15;
  float travel = p_drift * 6.283185;
  float a = atan(p.y * 1.22, p.x);
  float side = 0.5 + 0.5 * (-cos(a));
  float r = length(p * vec2(0.96, 1.42));
  float wob = sin(a * 3.0 + 0.9 + 0.6 * travel);
  float lam = 0.035 + 0.08 * p_curl + 0.095 * side + 0.07 * wob + 0.035 * sin(a * 5.0 - travel * 2.0);
  float rr = 0.54 + 0.05 * sin(a * 2.0 + 0.4 + 0.5 * travel);
  float edge = abs(r - rr) - lam;
  float holes = 2.0;
  float pearls = 2.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    float ang = k * 0.7854 + 0.4 + 0.18 * sin(travel * 2.0 + k * 1.9);
    vec2 c = vec2(0.57 * cos(ang), 0.52 * sin(ang)) * (0.84 + 0.18 * sin(k * 2.7 + 0.6));
    float rad = 0.15 + 0.07 * sin(k * 2.3 + 1.1);
    vec2 v = p - c;
    edge = min(edge, length(v) - rad);
    holes = min(holes, length(v - vec2(0.05, 0.045)) - rad * (0.14 + 0.08 * p_lace));
    vec2 q = c + vec2(0.15 * cos(k * 1.7 + travel), 0.12 * sin(k * 2.1 + travel * 2.0));
    pearls = min(pearls, length(p - q) - 0.038 - 0.015 * sin(k * 3.1));
  }
  // Two broken streaks peel off downstream.
  float tailA = max(abs(p.y - 0.24 - 0.10 * sin(p.x * 4.0 - travel * 2.0)) - (0.10 - 0.05 * max(p.x, 0.0)), abs(p.x - 0.56) - 0.24);
  float tailB = max(abs(p.y + 0.17 - 0.08 * sin(p.x * 4.6 - travel * 2.0 + 1.2)) - (0.085 - 0.04 * max(p.x, 0.0)), abs(p.x - 0.70) - 0.20);
  float cut = 0.5 + 0.5 * sin(p.x * 10.0 - travel * 3.0 + p.y * 7.0);
  float tails = max(min(tailA, tailB), 0.045 - 0.11 * cut);
  float d = min(min(max(edge, -holes), pearls), tails);
  float thick = smoothstep(0.0, 0.16, -edge);
  vec3 froth = mix(c1, c0, 0.25 + 0.55 * thick);
  froth = mix(froth, c2, fillw(holes - 0.03, 0.08) * 0.85);
  froth = mix(froth, c0, fillw(pearls - 0.008, 0.05) * 0.9);
  froth = mix(froth, c1, fillw(tails + 0.02, 0.1) * 0.35);
  return vec4(inked(froth, 2.1 * d), fillw(d, 0.35));
}`,
});
