// Shapes for static-electricity auras: a thin shimmering body rim, short flicking arcs around a character's
// silhouette and shoulders, and a crisp jagged discharge bolt for floor strikes and release jumps.
import { defineShape } from '../core/define.ts';

/**
 * A thin, shimmering static rim hugging an upright character silhouette (slightly broader at the shoulders,
 * tapered at the feet). Place the quad at the body's midpoint with size [hw, hh] and pass the same hw, hh,
 * body half-width rx and half-height ry in world units. Uses U with integer frequencies so looping layers
 * close with zero seam. c0 is the hot core line, c1 the main rim, c2 the outer glow.
 */
export const staticRim = defineShape({
  name: 'static-rim',
  about: 'A thin shimmering electric outline around a standing character silhouette.',
  params: { opening: 0.16, tint: 0, hw: 1.2, hh: 1.4, rx: 0.5, ry: 0.88, width: 0.04, shimmer: 0.025, halo: 0.14, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.002, p_width);
  // Grow the silhouette on its own clock, even when retimed mid-play.
  float back = clamp(T / max(p_opening, 0.001), 0.0, 1.0) - 1.0;
  float grow = 1.0 + step(0.001, p_opening) * 0.45 * back * back * (2.7 * back + 1.7);
  vec2 p = uv * vec2(p_hw, p_hh) / grow;
  float yn = clamp(p.y / max(p_ry, 0.01), -1.0, 1.0);
  // Subtle character silhouette taper: fuller across chest/shoulders, gently narrower near feet and crown.
  float taper = 1.0 + 0.16 * sin(yn * 1.65) - 0.10 * smoothstep(0.55, 1.0, yn);
  vec2 q = vec2(p.x / max(p_rx * taper, 0.01), p.y / max(p_ry, 0.01));
  float r = length(q);
  float ang = atan(q.y, q.x);
  float ph = U * 6.2831853;
  float rip = sin(ang * 5.0 - ph * 2.0 + PLAY * 6.283) * 0.50
            + sin(ang * 11.0 + ph * 3.0 - PLAY * 11.3) * 0.32
            + sin(ang * 17.0 - ph * 5.0 + PLAY * 19.7) * 0.18;
  float d = (r - 1.0) * min(p_rx, p_ry) + rip * p_shimmer;
  // Travelling bright knots along the rim so it reads as living static rather than a rigid oval.
  float knot = 0.78 + 0.28 * sin(ang * 3.0 + ph * 2.0 - PLAY * 5.0) * sin(ang * 2.0 - ph * 1.0 + PLAY * 9.0);

  float K = 1.0 / max(p_hh, 0.01);
  float unitPx = PIXEL * p_hh;
  float hw = max(p_width * 0.5 * knot, max(0.72 * unitPx, 0.81 * fwidth(p.y) * step(EDGE, 0.2)) / grow);
  float ad = abs(d);
  float dLine = ad - hw;

  // Tight edge softening keeps the rim a thin crisp electric line in soft themes instead of a wide blur.
  float body = fillw(dLine * K, 0.14) * on;
  float core = fillw((ad - hw * 0.46) * K, 0.10) * on;

  // Fade outer glow cleanly to zero well inside the quad border.
  float border = (1.0 - smoothstep(0.82, 1.0, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_glow * 0.56 * halo(max(dLine * K, 0.0), p_halo * K) * border * on;
  float innerA = EDGE * p_glow * 0.10 * smoothstep(-p_rx * 0.45, 0.0, d) * (1.0 - smoothstep(0.0, hw * 1.5, d)) * border * on;

  float b = max(body, 1e-4);
  // A very fine inked line may not contain a full core sample.
  float coreShare = clamp(core / b, 0.0, 1.0);
  vec3 hot = mix(c1, c0, mix(coreShare, 0.38 + 0.42 * coreShare, p_tint));
  // Keep ink strictly on the outer ~24% of the line so flat cartoon themes stay vivid instead of turning dark.
  float inkD = (dLine * K) * max(1.0, 0.14 / max(hw * K, 1e-4));
  hot = inked(hot, inkD);

  float outA = max(glowA, innerA);
  vec3 outRgb = mix(c2, c1, clamp(glowA * 1.6, 0.0, 1.0));
  float a = body + outA * (1.0 - body);
  vec3 rgb = (hot * body + outRgb * outA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Up to six short, jagged electric arcs flicking across a character's body outline and between points above
 * the shoulders and head. Each arc holds for one slot (out of `slots` integer hops per loop period) with a
 * staggered phase so three to six arcs are alive at any moment and the loop closes seamlessly.
 * c0 is the white-hot core, c1 the main arc colour, c2 the outer glow and accent edge.
 */
export const staticArcs = defineShape({
  name: 'static-arcs',
  about: 'Three to six short jagged arcs flicking over a body outline and above the shoulders and head.',
  params: {
    hw: 1.6, hh: 1.7, rx: 0.5, ry: 0.88, reach: 1.0, count: 5, slots: 8, width: 0.036, jag: 0.18,
    halo: 0.13, glow: 1,
  },
  glsl: `// Returns vec2(distance to segment, parameter t along segment 0..1).
vec2 arcSegT(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return vec2(length(pa - ba * t), t);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float K = 1.0 / max(p_hh, 0.01);
  float unitPx = PIXEL * p_hh;
  float border = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float slots = max(floor(p_slots + 0.5), 1.0);

  float body = 0.0;
  float core = 0.0;
  float glowA = 0.0;
  float minInkD = 9.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float live = step(fi + 0.5, p_count) * step(0.002, p_width);
    float phOff = hash21(vec2(fi * 3.7 + 1.3, mod(PLAY * 53.0, 89.0)));
    float raw = U * slots + phOff;
    float slot = mod(floor(raw), slots);
    float loc = fract(raw);
    float env = smoothstep(0.0, 0.10, loc) * (1.0 - smoothstep(0.74, 0.96, loc));
    float on = live * step(0.10, env);

    float s = mod(PLAY * 71.0 + fi * 13.7 + slot * 5.9, 97.0);
    float r0 = hash21(vec2(s, 1.3));
    float r1 = hash21(vec2(s, 4.7));
    float r2 = hash21(vec2(s, 8.1));
    float r3 = hash21(vec2(s, 11.9));
    float r4 = hash21(vec2(s, 15.2));
    float r5 = hash21(vec2(s, 19.6));

    // Arcs 0..2 crackle across and along the body outline; arcs 3..5 bridge between points above the shoulders and head.
    vec2 A;
    vec2 B;
    if (i < 3) {
      float a0 = r0 * 6.2831853;
      float da = (r1 > 0.5 ? 1.0 : -1.0) * (0.95 + 1.15 * r2);
      float radA = 0.84 + 0.30 * r3;
      float radB = 0.88 + 0.34 * r4;
      A = vec2(cos(a0) * (p_rx + p_reach * 0.10) * radA, sin(a0) * p_ry * radA);
      B = vec2(cos(a0 + da) * (p_rx + p_reach * 0.24) * radB, sin(a0 + da) * p_ry * radB);
    } else {
      // Three distinct upper-body bridges: left shoulder -> crown, crown -> right shoulder, or shoulder <-> shoulder over head.
      float side = r0 > 0.5 ? 1.0 : -1.0;
      if (i == 5) {
        // High crown bridge spanning across above the head between shoulder-side points.
        A = vec2(-p_rx * (0.55 + 0.55 * r1) - p_reach * 0.16 * r2, p_ry * (0.55 + 0.35 * r3));
        B = vec2(p_rx * (0.55 + 0.55 * r4) + p_reach * 0.16 * r5, p_ry * (0.55 + 0.35 * r2));
      } else {
        // Shoulder-to-head / above-head arc bridging inward and upward across the upper outline.
        A = vec2(side * (p_rx * (0.75 + 0.40 * r1) + p_reach * 0.18 * r2), p_ry * (0.28 + 0.38 * r3));
        B = vec2(
          side * (p_rx * (-0.35 + 0.70 * r4)),
          p_ry * (0.92 + 0.20 * r5) + p_reach * (0.14 + 0.24 * r1)
        );
      }
    }

    vec2 lim = vec2(p_hw, p_hh) * 0.78;
    A = clamp(A, -lim, lim);
    B = clamp(B, -lim, lim);

    vec2 ab = B - A;
    float len = max(length(ab), 0.12);
    vec2 perp = vec2(-ab.y, ab.x) / len;
    float bow = p_jag * (0.78 + 0.45 * r5);
    float k1 = (hash21(vec2(s, 23.1)) * 2.0 - 1.0) * bow;
    float k2 = (hash21(vec2(s, 27.4)) * 2.0 - 1.0) * bow * 1.30;
    float k3 = (hash21(vec2(s, 31.7)) * 2.0 - 1.0) * bow;
    // Upper bridges bow upward above the head; body arcs bow slightly outward from centre.
    vec2 midOut = (i == 5) ? vec2(0.0, 1.0) : normalize((A + B) * 0.5 + vec2(0.0, 0.04));
    vec2 P1 = mix(A, B, 0.25) + perp * k1 + midOut * (bow * 0.28);
    vec2 P2 = mix(A, B, 0.50) + perp * k2 + midOut * (bow * 0.50);
    vec2 P3 = mix(A, B, 0.75) + perp * k3 + midOut * (bow * 0.28);

    vec2 s0 = arcSegT(p, A, P1);
    vec2 s1 = arcSegT(p, P1, P2);
    vec2 s2 = arcSegT(p, P2, P3);
    vec2 s3 = arcSegT(p, P3, B);
    float d = s0.x;
    float along = s0.y * 0.25;
    if (s1.x < d) { d = s1.x; along = 0.25 + s1.y * 0.25; }
    if (s2.x < d) { d = s2.x; along = 0.50 + s2.y * 0.25; }
    if (s3.x < d) { d = s3.x; along = 0.75 + s3.y * 0.25; }

    // Taper smoothly toward the arc tips so each flick reads like a sharp electric spark.
    float tip = 0.48 + 0.52 * sin(along * 3.14159265);
    float w = max(p_width * tip * (0.58 + 0.42 * env), unitPx * 0.74);
    float rim = d - w;

    body = max(body, fillw(rim * K, 0.12) * on);
    core = max(core, fillw((d - w * 0.48) * K, 0.09) * on);
    glowA = max(glowA, halo(max(rim * K, 0.0), p_halo * K) * on * env);
    float inkThis = (rim * K) * max(1.0, 0.14 / max(w * K, 1e-4));
    minInkD = min(minInkD, inkThis + (1.0 - on) * 9.0);
  }

  float b = max(body, 1e-4);
  vec3 hot = mix(c1, c0, clamp(core / b, 0.0, 1.0));
  hot = inked(hot, minInkD);

  float outA = EDGE * p_glow * 0.78 * glowA * border;
  vec3 outRgb = mix(c2, c1, clamp(glowA * 1.5, 0.0, 1.0));
  float a = body + outA * (1.0 - body);
  vec3 rgb = (hot * body + outRgb * outA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A single crisp jagged electric discharge bolt from (ax, ay) to (bx, by) in quad-local world units, with
 * one short side fork. Used both for occasional grounding arcs reaching down to the floor and for the final
 * upward discharge arc when the aura stops. c0 is the core, c1 the main bolt, c2 the outer glow.
 */
export const staticBolt = defineShape({
  name: 'static-bolt',
  about: 'A jagged electric discharge bolt between two points with a short side fork.',
  params: {
    hw: 1.6, hh: 1.6, ax: 0, ay: 0, bx: 0, by: 1, width: 0.05, jag: 0.22, reach: 1, fork: 1, seed: 1,
    halo: 0.16, glow: 1,
  },
  glsl: `float boltSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float on = step(0.002, p_width) * step(0.01, p_reach);
  vec2 p = uv * vec2(p_hw, p_hh);
  float K = 1.0 / max(p_hh, 0.01);
  float unitPx = PIXEL * p_hh;
  float border = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));

  vec2 A = vec2(p_ax, p_ay);
  vec2 B = vec2(p_bx, p_by);
  vec2 ab = B - A;
  float len = max(length(ab), 0.08);
  vec2 dir = ab / len;
  vec2 perp = vec2(-dir.y, dir.x);
  float s = mod(PLAY * 61.0 + p_seed * 17.3, 97.0);

  float dMain = 9.0;
  float tMain = 0.0;
  vec2 prev = A;
  vec2 forkRoot = mix(A, B, 0.45);
  for (int j = 1; j <= 6; j++) {
    float fj = float(j);
    float t1 = fj / 6.0;
    float t0 = (fj - 1.0) / 6.0;
    float kink = (j == 6) ? 0.0 : (hash21(vec2(s, fj * 4.3 + 2.1)) * 2.0 - 1.0) * p_jag;
    vec2 cur = mix(A, B, t1) + perp * kink;
    if (j == 3) forkRoot = cur;
    float segLive = step(t0, p_reach);
    float segFrac = clamp((p_reach - t0) / (t1 - t0), 0.0, 1.0);
    vec2 segEnd = mix(prev, cur, segFrac);
    float ds = boltSeg(p, prev, segEnd) + (1.0 - segLive) * 9.0;
    if (ds < dMain) { dMain = ds; tMain = mix(t0, t1, 0.5); }
    prev = cur;
  }

  // One short jagged side branch springing off the middle of the bolt, tracking distance & progress to taper its tip.
  float fSide = hash21(vec2(s, 33.7)) > 0.5 ? 1.0 : -1.0;
  vec2 fDir = normalize(dir * 0.70 + perp * fSide * 0.71);
  vec2 fPerp = vec2(-fDir.y, fDir.x);
  float fLen = len * (0.36 + 0.16 * hash21(vec2(s, 37.9))) * clamp(p_fork, 0.0, 1.0);
  vec2 f1 = forkRoot + fDir * (fLen * 0.36) + fPerp * ((hash21(vec2(s, 41.3)) * 2.0 - 1.0) * p_jag * 0.60);
  vec2 f2 = forkRoot + fDir * (fLen * 0.72) + fPerp * ((hash21(vec2(s, 45.1)) * 2.0 - 1.0) * p_jag * 0.60);
  vec2 f3 = forkRoot + fDir * fLen;
  float forkOn = on * step(0.42, p_reach) * step(0.08, p_fork);
  float df0 = boltSeg(p, forkRoot, f1);
  float df1 = boltSeg(p, f1, f2);
  float df2 = boltSeg(p, f2, f3);
  float dFork = df0;
  float tFork = 0.2;
  if (df1 < dFork) { dFork = df1; tFork = 0.55; }
  if (df2 < dFork) { dFork = df2; tFork = 0.9; }
  dFork += (1.0 - forkOn) * 9.0;

  // Taper toward the far tips so bolts end in sharp electric points instead of blunt rounded tubes.
  float taper = 1.0 - 0.58 * tMain * tMain;
  float forkTaper = 1.0 - 0.55 * tFork;
  float wMain = max(p_width * taper, unitPx * 0.80);
  float wFork = max(p_width * 0.68 * forkTaper, unitPx * 0.70);
  float body = max(fillw((dMain - wMain) * K, 0.12) * on, fillw((dFork - wFork) * K, 0.12) * forkOn);
  float core = max(fillw((dMain - wMain * 0.48) * K, 0.09) * on, fillw((dFork - wFork * 0.44) * K, 0.09) * forkOn);

  float rimMain = dMain - wMain + (1.0 - on) * 9.0;
  float rimFork = dFork - wFork + (1.0 - forkOn) * 9.0;
  float rim = min(rimMain, rimFork);
  float glowA = EDGE * p_glow * 0.85 * halo(max(rim * K, 0.0), p_halo * K) * border * on;

  float b = max(body, 1e-4);
  vec3 hot = mix(c1, c0, clamp(core / b, 0.0, 1.0));
  float inkMain = (rimMain * K) * max(1.0, 0.14 / max(wMain * K, 1e-4));
  float inkFork = (rimFork * K) * max(1.0, 0.14 / max(wFork * K, 1e-4));
  hot = inked(hot, min(inkMain, inkFork));

  vec3 outRgb = mix(c2, c1, clamp(glowA * 1.5, 0.0, 1.0));
  float a = body + glowA * (1.0 - body);
  vec3 rgb = (hot * body + outRgb * glowA * (1.0 - body)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
