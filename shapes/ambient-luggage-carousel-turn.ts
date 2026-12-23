// Custom shapes for ambient.luggage-carousel-turn: an oblong airport-style carousel belt seen from above,
// a suitcase that rides it and turns with the tangent, and the skid flare that wraps each rounded end.
import { defineShape } from '../core/define.ts';

/**
 * The stadium-shaped carousel belt: a moving slatted belt inside two metal guide rails, with drive chevrons
 * every third slat and rivets along the outer rail.
 * - c0: dark belt body and structural shadow (secondary)
 * - c1: raised slat plates and rail body (primary)
 * - c2: slat edge bars, drive chevrons, rail sheen and rivets (accent)
 */
export const carouselBelt = defineShape({
  name: 'luggage-carousel-belt',
  about: 'An oblong carousel belt seen from above with moving tread slats, chevron drive arrows and metal guide rails.',
  params: { straight: 0.5, bend: 0.29, belt: 0.12, lip: 0.026, phase: 0, slats: 24 },
  glsl: `float stadiumArc(vec2 q, float A, float R) {
  vec2 aq = abs(q);
  if (aq.x <= A) {
    return q.y < 0.0 ? (q.x + A) : (2.0 * A + 3.14159265 * R + (A - q.x));
  }
  if (q.x > 0.0) {
    float th = atan(q.y, q.x - A);
    return 2.0 * A + R * (th + 1.5707963);
  }
  float th = atan(q.y, q.x + A);
  if (th < 1.5707963) th += 6.2831853;
  return 4.0 * A + 3.14159265 * R + R * (th - 1.5707963);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float A = max(p_straight, 0.02);
  float R = max(p_bend, 0.02);
  float wb = max(p_belt, 0.02);
  float lip = max(p_lip, 0.004);
  float P = 4.0 * A + 6.2831853 * R;
  float dx = max(abs(q.x) - A, 0.0);
  float dC = length(vec2(dx, q.y)) - R;
  float s = stadiumArc(q, A, R);
  s = fract((s - p_phase * P) / P) * P;
  float slats = max(floor(p_slats + 0.5), 2.0);
  float pitch = P / slats;
  float cellF = s / pitch;
  float cell = floor(cellF);
  float t = fract(cellF);

  float dBand = abs(dC) - wb;
  float dRailO = abs(dC - (wb + lip * 0.5)) - lip * 0.5;
  float dRailI = abs(dC + (wb + lip * 0.5)) - lip * 0.5;
  float dAll = min(dBand, min(dRailO, dRailI));
  float cov = fillw(dAll, 0.42);
  if (cov <= 0.001) return vec4(0.0);

  // Dark belt body with slightly lighter slat plates.
  float groove = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.90, 1.0, t));
  float across = clamp(dC / wb, -1.0, 1.0);
  float alt = mod(cell, 2.0);
  vec3 grooveMat = mix(c1 * 0.85, c0 * 0.45, 0.35);
  vec3 plateA = mix(c0 * 0.96, c1 * 0.78, 0.16);
  vec3 plateB = mix(c1 * 0.90, c0 * 0.55, 0.22);
  vec3 plateMat = mix(plateA, plateB, alt);
  vec3 paint = mix(grooveMat, plateMat, groove);
  paint = mix(paint, c0 * 0.80, 0.10 * (0.5 + 0.5 * across));

  // Bright leading edge bar on every slat plate.
  float barCov = stroke((t - 0.09) * pitch, max(pitch * 0.030, 0.0025)) * fillw(abs(dC) - wb * 0.90, 0.16);
  paint = mix(paint, mix(c2, c0, 0.30), barCov * 0.90);

  // Drive chevrons pointing along the belt, one every third slat.
  float chevOn = 1.0 - step(0.5, mod(cell, 3.0));
  float along = (t - 0.5) * pitch;
  float chevD = abs(along - 0.42 * wb + 0.85 * abs(dC)) / 1.312;
  float chevCov = stroke(chevD, max(wb * 0.115, 0.004)) * fillw(abs(dC) - wb * 0.72, 0.14) * chevOn;
  paint = mix(paint, mix(c2, c0, 0.10), chevCov);

  // Guide rails on both sides of the belt.
  float railCov = fillw(min(dRailO, dRailI), 0.30);
  float railMid = abs(abs(dC) - (wb + lip * 0.5));
  vec3 railCol = mix(c1, c2, 0.28 + 0.48 * fillw(railMid - lip * 0.17, 0.10));
  paint = mix(paint, railCol, railCov);

  // Rivets along the outer rail, one every two slats.
  float rf = fract(s / (pitch * 2.0)) - 0.5;
  vec2 rv = vec2(rf * pitch * 2.0, dC - (wb + lip * 0.5));
  float rivet = fillw(length(rv) - max(lip * 0.25, 0.003), 0.12) * fillw(abs(dC) - (wb + lip), 0.12);
  paint = mix(paint, mix(c2, c0, 0.15), rivet);

  // Dark seam where the belt meets each rail.
  float seam = stroke(abs(dC) - wb, max(lip * 0.11, 0.002));
  paint = mix(paint, c0 * 0.34, seam);

  return vec4(inked(paint, dAll * 2.0), cov);
}`,
});

/**
 * A long suitcase lying flat, seen from above, with its handle at the leading end: rounded shell, inner lid
 * panel, dark rim, two straps with buckles, a hanging tag and a sheen that sweeps as the case rounds a bend.
 * - c0: case shell and lid colour (primary)
 * - c1: lid shading, rim, straps and hardware shadow (secondary)
 * - c2: handle, buckles, tag, sheen and edge catch-light (accent)
 */
export const suitcase = defineShape({
  name: 'luggage-carousel-suitcase',
  about: 'A long suitcase lying flat seen from above: rounded shell, lid panel, two straps and buckles, a handle, a tag and a sweeping sheen.',
  params: { glint: 0.6 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_glint, 0.0, 1.0);

  float dBody = sdRoundBox(uv, vec2(0.76, 0.42), 0.14);
  float dGripOut = sdRoundBox(uv - vec2(0.83, 0.0), vec2(0.065, 0.21), 0.055);
  float dPostOut1 = sdRoundBox(uv - vec2(0.79, 0.16), vec2(0.055, 0.055), 0.04);
  float dPostOut2 = sdRoundBox(uv - vec2(0.79, -0.16), vec2(0.055, 0.055), 0.04);
  float dHandleOut = min(dGripOut, min(dPostOut1, dPostOut2));
  float dGrip = sdRoundBox(uv - vec2(0.83, 0.0), vec2(0.044, 0.185), 0.036);
  float dPost1 = sdRoundBox(uv - vec2(0.79, 0.16), vec2(0.034, 0.034), 0.02);
  float dPost2 = sdRoundBox(uv - vec2(0.79, -0.16), vec2(0.034, 0.034), 0.02);
  float dHandle = min(dGrip, min(dPost1, dPost2));
  float dStrap1 = sdRoundBox(uv - vec2(-0.27, 0.0), vec2(0.046, 0.395), 0.03);
  float dStrap2 = sdRoundBox(uv - vec2(0.27, 0.0), vec2(0.046, 0.395), 0.03);
  float dStraps = min(dStrap1, dStrap2);
  float dBuckle = min(sdRoundBox(uv - vec2(-0.27, 0.12), vec2(0.072, 0.082), 0.03),
                      sdRoundBox(uv - vec2(0.27, 0.12), vec2(0.072, 0.082), 0.03));
  float dSlot = min(sdRoundBox(uv - vec2(-0.27, 0.12), vec2(0.024, 0.040), 0.014),
                    sdRoundBox(uv - vec2(0.27, 0.12), vec2(0.024, 0.040), 0.014));
  vec2 tg = uv - vec2(-0.48, -0.25);
  vec2 tr = vec2(0.78 * tg.x + 0.62 * tg.y, -0.62 * tg.x + 0.78 * tg.y);
  float dTagOut = sdRoundBox(tr, vec2(0.132, 0.086), 0.035);
  float dTag = sdRoundBox(tr, vec2(0.108, 0.064), 0.026);
  float dHole = length(tr - vec2(-0.048, 0.0)) - 0.019;

  float cov = fillw(min(min(dBody, dHandleOut), min(dTagOut, min(dStraps, dBuckle))), 0.35);
  float shA = 0.0;
  vec3 shadowCol = mix(vec3(0.0), c1, 0.22);
  if (EDGE > 0.2) {
    float dSh = sdRoundBox(uv - vec2(0.05, -0.055), vec2(0.76, 0.42), 0.14);
    shA = halo(max(dSh, 0.0), 0.14) * 0.52;
  }
  float alpha = max(cov, shA);
  if (alpha <= 0.002) return vec4(0.0);

  // Case shell: bright body gradient with a dark rim and an edge catch-light.
  vec3 rimCol = mix(c0, c1, 0.55) * 0.52;
  vec3 paint = mix(c0, c1, 0.12 + 0.26 * smoothstep(-0.42, 0.42, uv.y));
  paint = mix(paint, rimCol, fillw(abs(dBody + 0.060) - 0.048, 0.16));
  paint = mix(paint, mix(c0, c2, 0.55), 0.50 * fillw(abs(dBody + 0.018) - 0.014, 0.10));

  // Lid panel seam and the sheen sweeping across the lid with the glint.
  float dPanel = sdRoundBox(uv, vec2(0.64, 0.31), 0.10);
  paint = mix(paint, rimCol, stroke(dPanel, 0.011));
  float sheenPos = mix(-0.9, 0.9, g) + 0.45 * uv.y;
  float sheen = exp(-pow(abs((uv.x - sheenPos) / 0.22), 2.0));
  paint = mix(paint, mix(c0, c2, 0.78), 0.82 * sheen * g * fillw(dPanel - 0.02, 0.18));

  // Straps with bright stitched edges.
  float strapCov = fillw(dStraps, 0.28);
  paint = mix(paint, mix(c1, c0, 0.35) * 0.58, strapCov);
  float strapEdge = stroke(abs(abs(uv.x) - 0.27) - 0.040, 0.009);
  paint = mix(paint, mix(c1, c2, 0.55), strapEdge * strapCov * 0.80);

  // Buckles with a dark slot.
  float buckleCov = fillw(dBuckle, 0.25);
  paint = mix(paint, mix(c2, c1, 0.16), buckleCov);
  paint = mix(paint, mix(c1, c0, 0.55) * 0.60, fillw(dSlot, 0.15));

  // Handle: dark outline, bright grip, highlight.
  paint = mix(paint, mix(c0, c1, 0.55) * 0.42, fillw(dHandleOut, 0.30));
  float handleCov = fillw(dHandle, 0.28);
  paint = mix(paint, mix(c2, c1, 0.18), handleCov);
  paint = mix(paint, c2, fillw(abs(dGrip + 0.015) - 0.018, 0.15) * 0.65 * handleCov);

  // Luggage tag with dark outline, hole and printed rule.
  float tagOutCov = fillw(dTagOut, 0.28);
  paint = mix(paint, mix(c0, c1, 0.55) * 0.42, tagOutCov);
  float tagCov = fillw(dTag, 0.26);
  paint = mix(paint, mix(c2, c0, 0.16), tagCov);
  paint = mix(paint, mix(c1, c0, 0.55) * 0.60, fillw(dHole, 0.15) * tagCov);
  paint = mix(paint, c1, stroke(tr.y + 0.010, 0.009) * fillw(abs(tr.x) - 0.055, 0.12) * tagCov);

  // Bold ink outline around the wide shell only; handle and tag carry their own dark edge.
  vec3 inkedPaint = inked(paint, dBody * 0.50);
  return vec4(mix(shadowCol, inkedPaint, clamp(cov, 0.0, 1.0)), alpha);
}`,
});

/**
 * The turn flare at a rounded end: a skidding arc that blooms around the bend with bright end knobs and short
 * radial sparks fanning outward.
 * - c0: inner skid band and halo tint (accent)
 * - c1: hot core and outward ray tips (core)
 * - c2: knobs and outer ray shafts (primary)
 */
export const turnFlare = defineShape({
  name: 'luggage-carousel-turn-flare',
  about: 'A skidding light arc with bright end knobs and short radial sparks wrapping the outer rim as a case rounds the bend.',
  params: { rim: 0.78, pulse: 0 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float p = clamp(p_pulse, 0.0, 1.6);
  if (p <= 0.001) return vec4(0.0);
  float rim = clamp(p_rim, 0.1, 0.9);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float halfA = 0.28 + 0.86 * p;
  float rMid = rim + 0.018 * p;
  float thick = 0.014 + 0.052 * p;
  float radialD = abs(r - rMid) - thick;
  float angD = (abs(ang) - halfA) * rMid;
  float dArc = max(radialD, angD);
  vec2 e1 = vec2(cos(halfA), sin(halfA)) * rMid;
  vec2 e2 = vec2(cos(halfA), -sin(halfA)) * rMid;
  float dKnob = min(length(uv - e1), length(uv - e2)) - (0.016 + 0.042 * p);
  float dRay = 1.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i) - 2.0;
    float ra = fi * 0.23;
    float len = mix(0.30, 1.0, 1.0 - abs(fi) * 0.30) * (0.026 + 0.088 * p);
    vec2 dir = vec2(cos(ra), sin(ra));
    float start = rim + 0.045 + 0.030 * p;
    float end = min(start + len, 0.885);
    float seg = segDist(uv, dir * start, dir * end) - (0.008 + 0.015 * p) * (1.0 - 0.22 * abs(fi));
    dRay = min(dRay, seg);
  }
  float dCore = length(uv - vec2(rim + 0.02, 0.0)) - (0.028 + 0.052 * p);
  float dGeo = min(min(dArc, dKnob), min(dRay, dCore));
  float cov = fillw(dGeo, 0.28);
  float gl = 0.0;
  if (EDGE > 0.2) {
    float dh = max(min(dArc, min(dKnob, dCore)), 0.0);
    gl = min(p, 1.4) * 0.78 * halo(dh, 0.15) * (1.0 - smoothstep(0.86, 0.96, r));
  }
  float alpha = clamp(max(cov, gl), 0.0, 1.0);
  if (alpha <= 0.002) return vec4(0.0);
  vec3 paint = mix(c2, c1, smoothstep(rim, 0.92, r));
  paint = mix(paint, c1, fillw(dCore - 0.004, 0.15));
  paint = mix(paint, c2, fillw(dRay, 0.20) * 0.55);
  paint = mix(paint, c0, fillw(dArc, 0.22) * 0.55);
  vec3 finalC = inked(paint, dGeo * 2.2);
  finalC = mix(mix(c0, c1, 0.5), finalC, clamp(cov / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalC, alpha);
}`,
});
