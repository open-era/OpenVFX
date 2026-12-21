// Shapes for ambient.chute-heat-ripple: an open slanted chute (its rails, inner walls and cross braces),
// wavy heat-shimmer bands that slide down the channel, and a scene warp that bends the picture inside the trough.
import { defineShape } from '../core/define.ts';

/**
 * The chute itself, drawn in its own rotated frame. All distances are measured in chute half-widths (Y is the
 * across coordinate, X is along the chute in the same units) so edges stay round and art pixels stay square on the
 * long narrow quad. Two rails with a ridge highlight and an inner wall, end lips, and cross braces span the
 * channel; the channel between the walls stays open so the shimmer and the scene show through.
 */
export const chuteBody = defineShape({
  name: 'chute-body',
  about: 'An open slanted chute: two rails, inner walls, end lips and cross braces, with the channel left open.',
  params: {
    /** Cross braces spanning the channel; rounded to a whole number. */
    slats: 4,
    /** Warmth of the ridge highlight over the layer cycle. */
    warm: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ar = SIZE.x / max(SIZE.y, 0.001);
  float ax = abs(uv.x) * ar;
  float ay = abs(uv.y);
  float xr = 0.86 * ar;
  float xc = 0.83 * ar;
  // Rails along the chute and the lips that close its two ends.
  float railD = max(ax - xr, abs(ay - 0.74) - 0.14);
  float capD = max(abs(ax - xc) - 0.075, ay - 0.90);
  float frameD = min(railD, capD);
  // Inner trough wall: a deeper strip inside each rail.
  float wallD = max(ax - xc, abs(ay - 0.52) - 0.08);
  // Cross braces spanning the channel between the rails.
  float k = max(2.0, floor(p_slats + 0.5));
  float s = 1.44 * ar / k;
  float g = (uv.x * ar + 0.72 * ar) / s;
  float rx = abs(fract(g) - 0.5) * s;
  float ribD = max(rx - 0.11, ay - 0.60);
  // Coverage masks.
  float mRail = fillw(frameD, 0.35);
  float mCap = fillw(capD, 0.35);
  float mWall = fillw(wallD, 0.2);
  float mRib = fillw(ribD, 0.2);
  // Ridge highlight along the outer rail, soft shade at the inner edge, accent lips at the two mouths.
  float hiD = max(ax - xr, abs(ay - 0.78) - 0.06);
  float hi = fillw(hiD, 0.12);
  float lowD = max(ax - xc, abs(ay - 0.635) - 0.03);
  float low = fillw(lowD, 0.08);
  vec3 railCol = mix(c0, c1, low * 0.65);
  railCol = mix(railCol, c2, hi * 0.95 * p_warm);
  vec3 ribCol = mix(c0, c1, 0.3);
  vec3 frameCol = mix(railCol, c2, mCap);
  vec3 col = c1;
  col = mix(col, inked(ribCol, ribD), mRib);
  col = mix(col, inked(frameCol, frameD), mRail);
  float cover = max(mRail, max(mWall, mRib));
  return vec4(col, cover);
}`,
});

/**
 * Wavy heat-shimmer bands sliding down the channel, in the same chute frame and measured in chute half-widths so
 * the wavy lines are round and art pixels stay even. Each band is a transverse crest that travels down uv.x, with
 * a finer thread running between the main bands. Soft themes draw glowing lines with a halo, flat themes crisp
 * solid inked arcs. The loop joins seamlessly: the drift is a whole number of three-band groups and every time
 * term runs in whole turns.
 */
export const chuteShimmer = defineShape({
  name: 'chute-shimmer',
  about: 'Wavy heat ripples drifting down an open channel, with fine shimmer threads between the bands.',
  params: {
    /** Main bands along the channel; rounded to a whole number. */
    bands: 5,
    /** Groups of three bands that pass per layer cycle (0 holds still). */
    flow: 2,
    /** Waviness of the bands across the channel. */
    curl: 1,
    /** Half-thickness of each band in chute half-widths. */
    thick: 0.09,
    /** Phase shift in band units. */
    shift: 0,
    /** Strength of the fine shimmer threads between the main bands (0 for none). */
    threads: 1,
    /** 1 to cycle the three roles from band to band, 0 to paint every band with the first role. */
    cycle: 1,
    /** 0 for soft glowing ripples, 1 for crisp solid flat-theme arcs. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float tau = 6.2831853;
  float ar = SIZE.x / max(SIZE.y, 0.001);
  float px = (uv.x + 1.0) * 0.5;
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float endF = 1.0 - smoothstep(0.80, 0.93, ax);
  float sideF = 1.0 - smoothstep(0.33, 0.44, ay);
  float env = endF * sideF;
  float k = max(2.0, floor(p_bands + 0.5));
  float cyc = floor(p_flow + 0.5);
  float seedA = PLAY * tau;
  float seedB = PLAY * 12.56637;
  float sw = sin(uv.y * 2.2 + U * tau + seedA) * 0.6
    + sin(uv.y * 4.0 - U * tau * 2.0 + seedB) * 0.4;
  float b = px * k - U * cyc * 3.0 + p_shift + p_curl * sw * 0.28;
  float idx = floor(b + 0.5);
  float gap = 2.0 * ar / k;
  float d1 = abs(b - idx) * gap;
  float w1 = 0.62 + 0.38 * sin(idx * 2.1 + seedA);
  float weight = env * w1;
  float halfW = p_thick * weight;
  float slot = mod(idx + 300.0, 3.0);
  vec3 cycleCol = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);
  vec3 col = p_cycle > 0.5 ? cycleCol : c0;
  // Fine shimmer threads between the bands.
  float b2 = b * 2.0 + 0.5;
  float idx2 = floor(b2 + 0.5);
  float d2 = abs(b2 - idx2) * gap * 0.5;
  float halfW2 = p_thick * 0.5 * env * p_threads * (0.55 + 0.45 * sin(idx2 * 1.7 + seedB));
  float isHard = step(0.5, p_solid);
  // Soft themes: bright wavy crest with a glowing halo, plus faint threads between bands.
  float core = stroke(d1, halfW * 0.78);
  float glowA = EDGE * 0.7 * halo(d1, halfW * 2.2 + 0.06);
  float softA = clamp((core * 0.95 + glowA) * weight, 0.0, 1.0);
  float tCore = stroke(d2, halfW2 * 0.7);
  float tA = clamp(tCore * 0.62 * step(0.008, halfW2), 0.0, 1.0);
  vec3 softCol = mix(col, c2, clamp(tA * 1.4, 0.0, 1.0));
  float aSoft = clamp(softA + tA * (1.0 - softA), 0.0, 1.0);
  // Flat themes: crisp solid wavy arcs with ink outlines.
  float fw1 = max(halfW * 0.95, 0.55 * PIXEL);
  float aHard1 = stroke(d1, fw1) * step(0.018, halfW * 0.95);
  float ink1 = (d1 - fw1) * max(1.0, 0.14 / max(fw1, 0.0001));
  vec3 colHard1 = inked(col, ink1);
  float fw2 = max(halfW2, 0.55 * PIXEL);
  float aHard2 = stroke(d2, fw2) * step(0.014, halfW2) * step(0.5, p_threads);
  float ink2 = (d2 - fw2) * max(1.0, 0.14 / max(fw2, 0.0001));
  vec3 colHard2 = inked(c2, ink2);
  vec3 aHard = mix(colHard1, colHard2, step(0.01, aHard2) * 0.85);
  float covHard = max(aHard1, aHard2);
  vec3 finalCol = mix(softCol, aHard, isHard);
  float finalA = mix(aSoft, covHard, isHard);
  return vec4(finalCol, finalA);
}`,
});

/**
 * Scene warp inside the chute: bends the picture behind the channel sideways across the trough in travelling
 * wavy ripples, strongest in the channel centre and zero outside it. Whole-turn timing keeps the loop seamless.
 */
export const chuteWarp = defineShape({
  name: 'chute-warp',
  about: 'Heat-shimmer scene warp inside a slanted chute: the picture behind the channel wavers in travelling ripples.',
  params: {
    /** Rotation of the chute frame in radians. */
    turn: -0.46365,
    /** Half-length of the chute in effect units. */
    span: 2.5,
    /** Half-width of the chute in effect units. */
    gauge: 0.62,
    /** Bend amplitude in effect units. */
    strength: 0.11,
    /** Ripple bands along the channel; rounded to a whole number. */
    bands: 5,
    /** Groups of three bands that pass per layer cycle. */
    flow: 2,
    /** Waviness multiplier. */
    curl: 1,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float ca = cos(p_turn);
  float sa = sin(p_turn);
  float lx = q.x * ca + q.y * sa;
  float ly = -q.x * sa + q.y * ca;
  float nx = lx / max(p_span, 0.01);
  float ny = ly / max(p_gauge, 0.01);
  float env = (1.0 - smoothstep(0.76, 0.93, abs(nx))) * (1.0 - smoothstep(0.30, 0.44, abs(ny)));
  if (env <= 0.0005) return vec2(0.0);
  float tau = 6.2831853;
  float k = max(2.0, floor(p_bands + 0.5));
  float cyc = floor(p_flow + 0.5);
  float px = (nx + 1.0) * 0.5;
  float b = px * k - U * cyc * 3.0 + PLAY * 3.0;
  float w1 = sin(b * tau + ny * 2.2);
  float w2 = sin(b * tau * 2.0 - U * tau * 2.0 + ny * 4.6 + PLAY * 6.2831853);
  float w3 = cos(b * tau + ny * 3.4 + U * tau * 2.0);
  float wob = w1 * 0.55 + w2 * 0.30 + w3 * 0.15;
  float amp = p_strength * p_curl * env * wob;
  vec2 across = vec2(-sa, ca);
  vec2 along = vec2(ca, sa);
  return (across * amp + along * (amp * 0.3)) * UNIT * 0.5;
}`,
});
