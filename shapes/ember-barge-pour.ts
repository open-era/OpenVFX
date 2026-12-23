// Shapes for fire.ember-barge-pour:
// 1. bargeHull: a low river barge in side view with a raked bow and stern deck, a planked flat-bottomed hull and a
//    dark open cargo well whose inner walls and gunwale catch the warm light of the embers pouring in.
// 2. emberPour: the tall concentrated column of falling ember strands around a hot central thread, hot at the mouth
//    and breaking into cooler cinders as it reaches the hold.
// 3. emberHeap: the glowing, fissured mound of hot coals that builds up inside the cargo well.
import { defineShape } from '../core/define.ts';

/** A low river barge. Quad uv spans the hull: c0 is the lit planked hull, c1 the shaded interior and seams. */
export const bargeHull = defineShape({
  name: 'ember-barge-hull',
  about: 'A low river barge in side view with raised raked bow and stern decks, a planked hull and a dark open cargo well lit from within by embers.',
  thin: '',
  params: { warm: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float seedOff = fract(PLAY * 7.31) * 11.0;
  // Hull body with a raked bow on the right and a raised stern deck on the left.
  float bodyD = sdRoundBox(uv - vec2(0.0, -0.04), vec2(0.885, 0.82), 0.09);
  vec2 bq = rot2(-0.16) * (uv - vec2(0.65, 0.78));
  float bowD = sdRoundBox(bq, vec2(0.21, 0.115), 0.05);
  vec2 sq = rot2(0.12) * (uv - vec2(-0.68, 0.775));
  float sternD = sdRoundBox(sq, vec2(0.20, 0.13), 0.05);
  float hullD = min(bodyD, min(bowD, sternD));
  // Dark open cargo well cut into the top middle of the hull.
  float holdD = sdRoundBox(uv - vec2(0.0, 0.435), vec2(0.42, 0.315), 0.035);

  // Plank grain, strake seams and deeper underside in secondary.
  float grain = vnoise(vec2(uv.x * 21.0 + seedOff, uv.y * 3.4 + seedOff * 0.4)) * 0.62
              + vnoise(vec2(uv.x * 8.5 - seedOff, uv.y * 6.8 + 1.3)) * 0.38;
  float row = fract((uv.y + 0.90) * 4.1);
  float seam = 1.0 - smoothstep(0.0, 0.055, min(row, 1.0 - row));
  vec3 hullCol = mix(c1 * 0.68, c0, 0.18 + 0.82 * grain);
  hullCol = mix(hullCol, c1 * 0.55, (1.0 - smoothstep(-0.84, 0.26, uv.y)) * 0.62);
  hullCol = mix(hullCol, c1 * 0.52, seam * 0.50);
  // Raised decks a little brighter, darker where they meet the hull.
  float capMask = 1.0 - smoothstep(-0.11, 0.0, min(bowD, sternD));
  hullCol = mix(hullCol, c0, capMask * 0.45);

  // Cargo well interior: very dark planked wall in shadow under the lip, warming to the embers at the floor.
  float inWall = fill(holdD);
  float wallSeam = abs(fract(uv.x * 13.0 + 0.5) - 0.5);
  vec3 innerCol = mix(c1 * 0.32, c1 * 0.56, smoothstep(0.02, 0.10, wallSeam));
  innerCol *= mix(0.70, 1.0, (1.0 - smoothstep(0.16, 0.74, uv.y)));
  innerCol = mix(innerCol, c0, clamp(p_warm * (1.0 - smoothstep(0.13, 0.46, uv.y)) * 0.55, 0.0, 0.62));
  float lipIn = p_warm * smoothstep(0.55, 0.75, uv.y) * smoothstep(0.30, 0.42, abs(uv.x));
  innerCol = mix(innerCol, c0, clamp(lipIn * 0.45, 0.0, 0.60));
  // Dark shadow hugging the inner lip of the opening.
  float insideLip = smoothstep(-0.06, -0.012, holdD) * (1.0 - smoothstep(-0.008, 0.0, holdD));
  innerCol = mix(innerCol, c1 * 0.24, insideLip * 0.75);

  // Bright hot rim framing the opening and tracing the outer silhouette (c2 catches the ember light).
  float outsideLip = (1.0 - smoothstep(0.0, 0.055, holdD)) * step(0.0, holdD);
  hullCol = mix(hullCol, c2, outsideLip * 0.72);
  float rim = smoothstep(-0.11, -0.045, hullD) * (1.0 - smoothstep(-0.015, 0.0, hullD));
  hullCol = mix(hullCol, c2, rim * clamp(0.52 + 0.34 * p_warm, 0.0, 0.9));
  // Warm ember light spilling over the hull around the hold.
  float nearHold = p_warm * (1.0 - smoothstep(0.28, 1.05, length((uv - vec2(0.0, 0.55)) * vec2(0.95, 1.30))));
  hullCol = mix(hullCol, c0, clamp(nearHold * 0.34, 0.0, 0.55));

  vec3 col = mix(hullCol, innerCol, inWall);
  float a = fill(hullD);
  if (EDGE > 0.2) {
    float edgeFade = smoothstep(0.0, 0.05, 0.94 - abs(uv.x)) * smoothstep(0.0, 0.05, 0.94 - abs(uv.y));
    float rimGlow = halo(max(hullD, 0.0), 0.10) * EDGE * 0.16 * p_warm * edgeFade;
    if (rimGlow > 0.0) {
      col = mix(mix(c0, c1, 0.3), col, clamp(a / max(a + rimGlow, 0.0001), 0.0, 1.0));
      a = clamp(a + rimGlow, 0.0, 1.0);
    }
  }
  return vec4(inked(col, hullD), a);
}`,
});

/** The falling stream. Quad uv is the column: y +1 is the tapered mouth, y -1 the landing at the hold floor. */
export const emberPour = defineShape({
  name: 'ember-pour-stream',
  about: 'A tall concentrated column of falling ember strands around a hot central thread, tapering at the mouth and breaking into cooler cinders at the landing.',
  thin: '',
  params: { width: 0.48, bend: 0, phase: 0, amount: 1, flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_amount < 0.02) return vec4(c0, 0.0);
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float fall = 1.0 - t;
  float seedOff = fract(PLAY * 5.17) * 13.0;
  float cx = p_bend * sin(t * 3.6 + p_phase);
  float profile = 0.58 + 0.42 * fall;
  float pinch = smoothstep(0.0, 0.12, fall);
  float w = max(p_width * p_amount * profile, PIXEL * 1.4) * pinch;
  float dCol = max(abs(uv.x - cx) - w, abs(uv.y) - 0.965);
  float sx = (uv.x - cx) / max(w, 0.001);
  // Hot central thread so the pour reads as one concentrated glowing stream.
  float wCore = w * 0.36;
  float dCore = max(abs(uv.x - cx) - wCore, abs(uv.y) - 0.965);
  // Running cinder strands sliding down the column over time T.
  float n1 = vnoise(vec2(sx * 2.6 + seedOff, (uv.y * 2.4 + T * 3.8 * p_flow) * 1.5));
  float n2 = vnoise(vec2(sx * 6.6 - seedOff, uv.y * 5.2 + T * 7.0 * p_flow));
  float n = n1 * 0.62 + n2 * 0.38;
  // Dense molten strands at the mouth, broken flecks near the landing.
  float cutoff = mix(0.58, 0.34, t) + (1.0 - p_amount) * 0.36;
  float dStrand = max(dCol, (cutoff - n) * 0.12);
  float d = min(dCore, dStrand);
  float across = clamp(1.0 - abs(uv.x - cx) / max(w, 0.001), 0.0, 1.0);
  float hot = clamp(across * 0.45 + (n - 0.30) * 1.15, 0.0, 1.0);
  // c0 primary warm body, c1 core hottest centre, c2 secondary cooling toward the landing.
  vec3 col = mix(c2, c0, smoothstep(0.08, 0.52, hot));
  col = mix(col, c1, smoothstep(0.54, 0.92, hot) * mix(0.35, 1.0, t));
  float coreBand = 1.0 - smoothstep(0.0, 0.40, abs(uv.x - cx) / max(w, 0.001));
  col = mix(col, c1, coreBand * mix(0.62, 0.95, t));
  float a = fill(d);
  if (EDGE > 0.2) {
    float edgeFade = smoothstep(0.0, 0.05, 0.95 - abs(uv.x)) * smoothstep(0.0, 0.05, 0.95 - abs(uv.y));
    float glow = halo(max(dCol, 0.0), 0.16) * EDGE * p_amount * mix(0.20, 0.45, t) * edgeFade;
    if (glow > 0.0) {
      col = mix(mix(c0, c1, 0.35), col, clamp(a / max(a + glow, 0.0001), 0.0, 1.0));
      a = clamp(a + glow, 0.0, 1.0);
    }
  }
  return vec4(col, a);
}`,
});

/** The ember heap. Quad uv spans the hold floor; c0 is the glowing coal mass, c1 the charred crust, c2 hot core. */
export const emberHeap = defineShape({
  name: 'ember-pour-heap',
  about: 'A heaped mound of glowing coals inside a hold with dark charred crust chunks, hot fissures and bright peaked embers.',
  thin: '',
  params: { height: 0.94, heat: 1, chunk: 4.2 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_height < 0.04) return vec4(c0, 0.0);
  float base = -0.56;
  float seedOff = fract(PLAY * 3.91) * 9.0;
  float xr = clamp(uv.x / 0.84, -1.0, 1.0);
  float prof = max(0.0, 1.0 - xr * xr);
  float lump = (vnoise(vec2(uv.x * 7.5 + seedOff, 2.3)) - 0.5) * 0.11
             + (vnoise(vec2(uv.x * 16.0 - seedOff, 5.1)) - 0.5) * 0.05;
  float top = base + p_height * (0.18 + 0.82 * prof) + lump * prof * clamp(p_height, 0.0, 1.0);
  float d = max(max(uv.y - top, base - uv.y), abs(uv.x) - 0.84);

  // Charred chunks and hot fissures between them.
  vec2 q = vec2(uv.x * p_chunk, (uv.y - base) * p_chunk * 0.92);
  float n = vnoise(q + seedOff) * 0.56 + vnoise(q * 2.07 - seedOff + 4.1) * 0.30 + vnoise(q * 4.3 + 1.7) * 0.14;
  float crack = 1.0 - smoothstep(0.0, 0.055, abs(n - 0.5));
  float face = smoothstep(0.36, 0.70, n);
  float land = 1.0 - smoothstep(0.0, 0.72, abs(uv.x));
  float depthIn = smoothstep(base, base + max(0.35, p_height * 0.85), uv.y);
  float flick = 0.84 + 0.16 * sin(T * 6.0 + n * 11.0 + PLAY * 6.2831853);
  float h = clamp(p_heat, 0.0, 1.7) * flick;
  float hot = clamp(h * (0.46 + 0.54 * depthIn * (0.66 + 0.34 * land)), 0.0, 1.6);

  vec3 crust = mix(c1 * 0.80, c0 * 0.46, smoothstep(0.18, 0.52, n));
  vec3 col = mix(crust, c0, clamp((0.18 + 0.82 * face) * hot, 0.0, 1.0));
  col = mix(col, c2, clamp(crack * hot * (0.62 + 0.38 * land), 0.0, 0.94));
  col = mix(col, c2, smoothstep(0.74, 0.93, n + 0.10 * depthIn) * clamp(hot * 0.9, 0.0, 0.9));

  float bodyA = fill(d);
  vec3 painted = inked(col, d);
  if (EDGE > 0.2) {
    float edgeFade = smoothstep(0.0, 0.05, 0.95 - abs(uv.x)) * smoothstep(0.0, 0.05, 0.95 - abs(uv.y));
    float haloA = halo(max(d, 0.0), 0.16) * EDGE * 0.48 * clamp(hot, 0.0, 1.2) * edgeFade;
    vec3 hcol = mix(c0, c2, 0.45);
    float cov = clamp(max(bodyA, haloA), 0.0, 1.0);
    vec3 outCol = mix(hcol, painted, clamp(bodyA / max(bodyA + haloA, 0.0001), 0.0, 1.0));
    return vec4(outCol, cov);
  }
  return vec4(painted, bodyA);
}`,
});
