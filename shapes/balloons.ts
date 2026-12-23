// Balloon shapes: plump buoyant party balloons with tied knots, curved glossy highlights, and thin wavy strings.
// All three shapes share the same deterministic rise, sway, wind and gentle pairwise bumping math so each string
// stays anchored to its knot and each highlight rides on its balloon while remaining independent named parts.
import { defineShape } from '../core/define.ts';

const SHARED_PARAMS = {
  /** Batch index (0 or 1): each draw evaluates up to 8 balloons so up to 16 stay within the 8-step loop cap. */
  batch: 0,
  /** Total balloons in the bunch (4..16). */
  count: 8,
  /** Base balloon radius in quad UV units. */
  radius: 0.135,
  /** Horizontal bunch spread in quad UV units. */
  spread: 0.44,
  /** Vertical rise travel in quad UV units over the 4 s run. */
  rise: 1.28,
  /** Horizontal sway amplitude in quad UV units. */
  sway: 0.14,
  /** Signed gravity multiplier from Styling.gravity (1 normal buoyant rise, 0 nearly still, -1 inverted). */
  grav: 1,
  /** Horizontal wind push in quad UV units from Styling.wind. */
  wind: 0,
  /** 1 in flat themes (solid colours, shrink to leave instead of fading), 0 in soft themes. */
  solid: 0,
};

const BALLOON_MOTION_GLSL = `
struct BalloonPose {
  vec2 pos;
  float rad;
  float tilt;
  float env;
  float used;
  float phase;
  float id;
};

vec2 balloonBasePos(float id, float count, float spread, float rise, float sway, float grav, float wind, float u) {
  float play = fract(PLAY);
  float h0 = hash21(vec2(mod(id, 32.0) * 0.73 + 0.17, play * 13.7 + 0.31));
  float h1 = fract(h0 * 17.31 + 0.37);
  float h2 = fract(h0 * 43.19 + 0.61);

  // Evenly stratified across the bunch width with seeded jitter so balloons cluster without stacking identically.
  float slot = (id + 0.5) / max(count, 1.0) - 0.5;
  float x0 = (slot * 1.85 + (h0 - 0.5) * 0.4) * spread;
  float y0 = -0.72 + (h1 - 0.5) * 0.24;

  // Individual rise speeds and buoyant lift scaled by Styling.gravity (and gentle upward drift at gravity 0).
  float speedVar = 0.78 + 0.44 * h2;
  float delay = h0 * 0.08;
  float t = clamp((u - delay) / max(0.92 - delay, 0.2), 0.0, 1.0);
  float buoy = (0.34 * t + 0.66 * (t * t / (t + 0.28))) * rise * speedVar;
  float climb = buoy * (0.14 + 0.86 * grav);
  float y = clamp(y0 + climb, -0.84, 0.84);

  float freq = 5.2 + 2.6 * h1;
  float phase = h2 * 6.2831853 + play * 6.2831853;
  float driftX = sin(t * freq + phase) * sway * (0.35 + 0.65 * t) + wind * t * t;
  float x = clamp(x0 + driftX, -0.84, 0.84);
  return vec2(x, y);
}

BalloonPose balloonPose(int idx, float batch, float count, float radius, float spread, float rise, float sway, float grav, float wind, float solid) {
  BalloonPose b;
  float id = batch * 8.0 + float(idx);
  b.id = id;
  b.used = step(id, count - 0.5);
  float play = fract(PLAY);
  float h0 = hash21(vec2(mod(id, 32.0) * 0.73 + 0.17, play * 13.7 + 0.31));
  float h1 = fract(h0 * 17.31 + 0.37);
  float h2 = fract(h0 * 43.19 + 0.61);
  b.phase = h2 + play;

  float delay = h0 * 0.08;
  float finish = 0.78 + 0.13 * h1;
  float uLocal = clamp((U - delay) / max(finish - delay, 0.2), 0.0, 1.0);
  float alive = b.used * step(delay, U) * step(U, finish);

  // Quick buoyant pop-in from below and calm exit into the top of the view.
  float inScale = smoothstep(0.0, 0.08, uLocal);
  float outFade = 1.0 - smoothstep(0.76, 1.0, uLocal);
  float sizeScale = inScale * mix(0.72 + 0.28 * outFade, outFade, solid);
  b.rad = radius * (0.88 + 0.24 * h1) * sizeScale;
  b.env = alive * mix(inScale * outFade, step(0.05, sizeScale), solid);

  vec2 pos = balloonBasePos(id, count, spread, rise, sway, grav, wind, U);
  float baseTilt = -cos(uLocal * (5.2 + 2.6 * h1) + b.phase * 6.2831853) * 0.16 * clamp(sway * 5.0, 0.0, 1.4);
  float bumpTilt = 0.0;

  // Gentle pairwise bumping against left and right neighbours in the bunch so balloons nudge and tilt apart.
  float n1 = mod(id + 1.0, max(count, 1.0));
  float n2 = mod(id + max(count - 1.0, 0.0), max(count, 1.0));
  float minSep = radius * 2.3;

  vec2 d1 = pos - balloonBasePos(n1, count, spread, rise, sway, grav, wind, U);
  float len1 = length(d1);
  float push1 = max(0.0, minSep - len1) * 0.48 * step(0.001, len1) * step(1.5, count);
  pos += (d1 / max(len1, 0.001)) * push1;
  bumpTilt += (d1.x / max(len1, 0.001)) * push1 * 2.2;

  vec2 d2 = pos - balloonBasePos(n2, count, spread, rise, sway, grav, wind, U);
  float len2 = length(d2);
  float push2 = max(0.0, minSep - len2) * 0.48 * step(0.001, len2) * step(2.5, count);
  pos += (d2 / max(len2, 0.001)) * push2;
  bumpTilt += (d2.x / max(len2, 0.001)) * push2 * 2.2;

  // Keep each full silhouette, including the tilted knot, inside the clear
  // portion of the quad. Ease into the margin so a bump never pins a balloon.
  float safeX = max(0.2, 0.90 - radius * 1.12 * 1.10);
  float safeHigh = max(0.2, 0.90 - radius * 1.12 * 1.12);
  float safeLow = max(0.2, 0.90 - radius * 1.12 * 1.31);
  vec2 limit = vec2(safeX, pos.y < 0.0 ? safeLow : safeHigh);
  vec2 rim = max(abs(pos) / limit - 0.78, vec2(0.0));
  vec2 inside = min(abs(pos) / limit, vec2(0.78)) + rim / (1.0 + rim / 0.22);
  b.pos = sign(pos) * limit * inside;
  b.tilt = clamp(baseTilt + bumpTilt, -0.38, 0.38);
  return b;
}

// Plump balloon silhouette (rounded dome, subtle lower taper, and tiny tied knot at the base).
float sdBalloonBody(vec2 q, float r) {
  vec2 p = q / max(r, 1e-4);
  float taper = 1.0 - 0.16 * clamp(-p.y, 0.0, 1.2);
  float dBody = length(vec2(p.x / max(taper, 0.55), p.y / 1.14)) - 0.96;
  vec2 kp = vec2(abs(p.x), p.y + 1.14);
  float kW = 0.065 + 0.115 * clamp(-kp.y / 0.1 + 0.5, 0.0, 1.0);
  float dKnot = max(abs(kp.y) - 0.135, kp.x - kW);
  // Overlap the cinched neck with the body so antialiasing keeps the tie attached.
  dKnot = min(dKnot, max(abs(kp.y - 0.12) - 0.15, kp.x - 0.082));
  return min(dBody, dKnot) * r;
}
`;

export const balloonStrings = defineShape({
  name: 'balloon-strings',
  about: 'Thin wavy dangling strings anchored beneath each rising balloon knot.',
  params: {
    ...SHARED_PARAMS,
    /** String length as a multiple of balloon radius (0 for none). */
    stringLen: 1.75,
  },
  glsl: `${BALLOON_MOTION_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.87, 0.96, max(abs(uv.x), abs(uv.y)));
  float sumA = 0.0;
  float flatCover = 0.0;
  float strOn = step(0.00001, p_stringLen);

  for (int i = 0; i < 8; i++) {
    BalloonPose b = balloonPose(i, p_batch, p_count, p_radius, p_spread, p_rise, p_sway, p_grav, p_wind, p_solid);
    // Match the balloon body cutoff so strings disappear on the exact same frame as their balloon.
    float show = b.used * strOn * step(max(px * 1.1, PIXEL * 0.85), b.rad) * step(0.005, b.env);
    vec2 knot = b.pos + rot2(b.tilt) * vec2(0.0, -b.rad * 1.24);
    // Feed the string out beneath the knot as the balloon lifts. Both the
    // curl and the wind offset vanish at the tie and with the string length.
    float len = min(b.rad * p_stringLen, max(0.0, knot.y + 0.915));
    float t = clamp((knot.y - uv.y) / max(len, 0.00001), 0.0, 1.0);
    float amp = min(0.28 * b.rad, 0.22 * len) * (0.45 + 0.55 * clamp(p_sway * 5.0, 0.0, 1.5));
    float arg = t * 5.6 - U * 15.0 + b.phase * 6.2831853;
    float drift = clamp(p_wind * 0.16, -len * 0.45, len * 0.45);
    float sx = knot.x + sin(arg) * amp * t - drift * t * t;
    float sy = knot.y - t * len;
    // The rounded endpoints use their true distance. Projecting past the
    // ends of a nearly horizontal tangent would leave an oversized cap.
    float slope = ((cos(arg) * 5.6 * t + sin(arg)) * amp - 2.0 * drift * t) / max(len, 0.00001);
    float interior = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.9, 1.0, t));
    float dStr = length(uv - vec2(sx, sy)) / sqrt(1.0 + slope * slope * interior);

    if (p_solid >= 0.5) {
      float hw = PIXEL > 0.0 ? 0.45 * PIXEL : max(b.rad * 0.048, px * 0.85);
      float line = stroke(dStr, hw) * show * step(0.45 * px, len);
      flatCover = max(flatCover, line);
    } else {
      float hw = max(b.rad * 0.045, px * 0.9);
      float tailFade = 1.0 - smoothstep(0.68, 1.0, t);
      float line = max(stroke(dStr, hw), EDGE * 0.3 * halo(dStr, hw * 2.4 + 0.008));
      sumA += line * tailFade * b.env * show * 0.82;
    }
  }

  if (p_solid >= 0.5) {
    return vec4(c0, flatCover * step(0.05, border));
  }
  return vec4(mix(c0, c1, 0.25), clamp(sumA, 0.0, 1.0) * border);
}`,
});

export const balloonBodies = defineShape({
  name: 'balloon-bodies',
  about: 'A bunch of up to 8 plump party balloons in primary, secondary and accent roles with 3D shading and knots.',
  params: {
    ...SHARED_PARAMS,
    /** Soft outer glow strength in soft themes. */
    bloom: 0.45,
  },
  glsl: `${BALLOON_MOTION_GLSL}
vec4 balloonOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 col = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(col, a);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.91, 0.99, max(abs(uv.x), abs(uv.y)));
  vec4 acc = vec4(c0 * 0.0, 0.0);

  for (int i = 0; i < 8; i++) {
    BalloonPose b = balloonPose(i, p_batch, p_count, p_radius, p_spread, p_rise, p_sway, p_grav, p_wind, p_solid);
    float show = b.used * step(max(px * 1.1, PIXEL * 0.85), b.rad) * step(0.005, b.env);

    // Cycle roles evenly across primary (c0), secondary (c1), and accent (c2).
    float slot = mod(b.id, 3.0);
    vec3 baseCol = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);

    vec2 q = rot2(-b.tilt) * (uv - b.pos);
    float d = sdBalloonBody(q, max(b.rad, 0.005));
    vec2 p = q / max(b.rad, 0.005);

    if (p_solid >= 0.5) {
      float body = fillw(d, 0.25) * show;
      // Crisp two-tone cel shading with comic ink outline on the outer rim.
      float lit = step(-0.22, dot(p, normalize(vec2(-0.58, 0.68))));
      vec3 shaded = mix(baseCol * 0.78, baseCol, lit);
      vec3 col = inked(shaded, d * max(1.0, 0.13 / max(b.rad, 0.01)));
      acc = balloonOver(vec4(col, body), acc);
    } else {
      float body = fillw(d, 0.28) * b.env * show;
      float glowA = EDGE * p_bloom * 0.4 * halo(max(d, 0.0), b.rad * 0.42 + 0.015) * b.env * show;
      float a = max(body, glowA);
      // Smooth spherical latex lighting: brighter upper-left crown, gentle underside bounce rim.
      float lightD = length(p - vec2(-0.32, 0.36));
      float shade = clamp(1.08 - 0.36 * lightD, 0.66, 1.12);
      float rimBounce = smoothstep(0.62, 0.98, length(p)) * (1.0 - smoothstep(-0.7, 0.2, p.y)) * 0.14;
      vec3 col = baseCol * (shade + rimBounce);
      acc = balloonOver(vec4(col, a), acc);
    }
  }

  float finalA = p_solid >= 0.5 ? acc.a * step(0.05, border) : acc.a * border;
  return vec4(acc.rgb, finalA);
}`,
});

export const balloonHighlights = defineShape({
  name: 'balloon-highlights',
  about: 'Glossy curved latex highlights riding the lit upper-left cheek of each rising balloon, occluded by nearer balloons.',
  params: {
    ...SHARED_PARAMS,
    /** Highlight size and brilliance (0 for none). */
    strength: 1,
  },
  glsl: `${BALLOON_MOTION_GLSL}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float border = 1.0 - smoothstep(0.91, 0.99, max(abs(uv.x), abs(uv.y)));
  float hiOn = step(0.01, p_strength);
  float accA = 0.0;
  float accHot = 0.0;

  for (int i = 0; i < 8; i++) {
    BalloonPose b = balloonPose(i, p_batch, p_count, p_radius, p_spread, p_rise, p_sway, p_grav, p_wind, p_solid);
    float show = b.used * hiOn * step(max(px * 1.1, PIXEL * 0.85), b.rad) * step(0.005, b.env);

    vec2 q = rot2(-b.tilt) * (uv - b.pos);
    float dBody = sdBalloonBody(q, max(b.rad, 0.005));
    vec2 p = q / max(b.rad, 0.005);

    // Upper-left curved crescent sheen + small secondary glint dot below it.
    float sc = clamp(0.65 + 0.35 * p_strength, 0.35, 1.35);
    vec2 lp = vec2(p.x, p.y / 1.12);
    float rP = length(lp);
    float ang = atan(lp.y, lp.x + 1e-6);
    float dAng = abs(atan(sin(ang - 2.22), cos(ang - 2.22)));
    float arcHalf = 0.36 * sc;
    float radialD = abs(rP - 0.64) - 0.1 * sc;
    float arcD = max(radialD, (dAng - arcHalf) * 0.64);
    float dotD = length(lp - vec2(-0.52, -0.05)) - 0.085 * sc;
    float dHi = min(arcD, dotD) * b.rad;

    if (p_solid >= 0.5) {
      float bodyMask = fillw(dBody, 0.25) * show;
      float hiMask = (PIXEL > 0.0 ? step(dHi, 0.0) : fillw(dHi, 0.12)) * show * bodyMask;
      // Nearer balloon body occludes highlights of balloons behind it.
      accA = mix(accA, hiMask, bodyMask);
    } else {
      float bodyMask = fillw(dBody, 0.28) * b.env * show;
      float hiCore = fillw(dHi, 0.14);
      float hiSoft = EDGE * 0.45 * halo(max(dHi, 0.0), b.rad * 0.2 + 0.01);
      float hiA = max(hiCore, hiSoft) * bodyMask * clamp(0.68 + 0.22 * p_strength, 0.0, 0.95);
      accA = mix(accA, hiA, bodyMask);
      accHot = mix(accHot, hiCore * bodyMask, bodyMask);
    }
  }

  if (p_solid >= 0.5) {
    return vec4(mix(c0, c1, 0.16), accA * step(0.05, border));
  }
  vec3 col = mix(c1, c0, clamp(0.68 + 0.32 * accHot, 0.0, 1.0));
  return vec4(col, clamp(accA, 0.0, 1.0) * border);
}`,
});
