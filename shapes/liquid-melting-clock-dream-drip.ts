// Shapes for liquid.melting-clock-dream-drip: a sagging mantel clock dial, sliding hour marks with drooping hands,
// and a flat shining molten puddle. All three are WGSL-portable and keep flat themes crisp with zero grey ghosts.
import { defineShape } from '../core/define.ts';

// Shared inverse-domain warp that bulges the clock dial downward into warm wax drip lobes and flattens it into a pool.
const CLOCK_WARP_GLSL = `
vec2 clockWarp(vec2 uv, float melt, float sag, float flatten, float phase) {
  float m = clamp(melt, 0.0, 1.0);
  float sagAmt = m * sag;
  float sinkY = -0.14 * flatten - 0.08 * sagAmt;
  float bottomFactor = (1.0 - smoothstep(-0.78, 0.42, uv.y));
  float topFactor = smoothstep(-0.18, 0.72, uv.y);
  float sx = 1.0 + 0.24 * sagAmt * bottomFactor + 0.36 * flatten;
  float x = uv.x / max(sx, 0.25);
  float lobes = 0.55 * cos(x * 8.2 + phase * 6.2831853) + 0.45 * cos(x * 13.5 - phase * 4.3);
  float dripBulge = sagAmt * bottomFactor * (0.26 + 0.12 * lobes);
  float topSlump = sagAmt * 0.14 * topFactor;
  float sy = max(1.0 - 0.56 * flatten, 0.28);
  float y = (uv.y - sinkY) / sy + dripBulge + topSlump;
  return vec2(x, y);
}`;

/**
 * The round brass bezel and warm wax clock face. As `melt` rises, the outline loses firmness, droops into heavy wax
 * lobes along the bottom rim, and flattens downward into the puddle below.
 */
export const meltingClockFace = defineShape({
  name: 'melting-clock-face',
  about: 'A mantel clock dial with brass bezel (c0), warm molten interior (c1) and glossy highlight (c2) that sags downward.',
  params: {
    /** Initial round radius of the clock in quad half-size units. */
    radius: 0.56,
    /** Brass bezel thickness in quad half-size units. */
    bezel: 0.095,
    /** Melt progress 0..1. */
    melt: 0,
    /** Sag depth multiplier. */
    sag: 1,
    /** Late-stage vertical flattening 0..1 as the dial sinks into the puddle. */
    flatten: 0,
    /** Per-play random phase 0..1 for organic wax lobes. */
    phase: 0,
  },
  thin: '',
  glsl: `${CLOCK_WARP_GLSL}
vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.001);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  vec2 q = clockWarp(uv, p_melt, p_sag, p_flatten, p_phase);
  float r = length(q);
  float dOuter = r - rad;
  float innerR = max(rad - p_bezel, 0.04);
  float dInner = r - innerR;

  // Hide cleanly once shrunk below 0.08 so flat themes never leave a tiny oval speck in the puddle.
  float vis = step(0.08, p_radius);
  float bodyA = fill(dOuter) * vis;

  // Dial interior: rich c1 (secondary) wax face with a clean c2 highlight so bright c0 (accent) hands stay razor-clear.
  float waxRipple = 0.5 + 0.5 * sin(q.y * 13.0 - p_melt * 4.5 + cos(q.x * 5.0 + p_phase * 6.2831853));
  float dialGrad = clamp(smoothstep(innerR * 0.85, -innerR * 0.72, q.y) * 0.72 + 0.28 * waxRipple * p_melt, 0.0, 1.0);
  float dialHi = (1.0 - smoothstep(0.0, 0.58, length(q - vec2(-innerR * 0.30, innerR * 0.30)) / max(innerR, 0.05)));
  vec3 dialBase = mix(mix(c2, c1, mix(step(0.32, dialGrad), 0.38 + 0.62 * dialGrad, softOn)), c2, dialHi * mix(0.55, 0.32, softOn));
  vec3 dialCol = dialBase * mix(1.0, 0.78, softOn);

  // Brass bezel: main c0 ring with a curved metallic sheen highlight and inner seam.
  float bezelMask = fill(-dInner);
  float bevelHi = smoothstep(0.35, 0.95, dot(normalize(q + vec2(1e-4, 0.0)), normalize(vec2(-0.6, 0.8))));
  vec3 bezelCol = mix(c0, c2, bevelHi * 0.42);
  vec3 col = mix(bezelCol, dialCol, bezelMask);

  // Inner bezel rim line separating brass case from dial face.
  float innerLine = stroke(dInner, max(0.015, 0.7 * PIXEL)) * 0.55;
  col = mix(col, c1, innerLine * (1.0 - softOn * 0.3));

  // Soft outer dream glow only on glowing themes, fading to 0 well before the quad edge.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * 0.34 * halo(max(dOuter, 0.0), 0.14) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c0, inked(col, dOuter), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * Twelve sliding hour marks and drooping hour + minute hands, warped in lockstep with `meltingClockFace`.
 * Painted primarily in c0 (`accent`) so the hands and numerals stand out sharply and recolour cleanly.
 */
export const meltingClockHands = defineShape({
  name: 'melting-clock-hands',
  about: 'Twelve clock hour marks that slide toward the bottom rim and two hands that droop downward as the dial melts.',
  params: {
    /** Matching clock radius in quad half-size units. */
    radius: 0.56,
    /** Matching bezel thickness. */
    bezel: 0.095,
    /** Melt progress 0..1. */
    melt: 0,
    /** Sag depth multiplier (matches meltingClockFace). */
    sag: 1,
    /** Late-stage vertical flattening 0..1 (matches meltingClockFace). */
    flatten: 0,
    /** How far the twelve hour marks slide downhill toward 6 o'clock. */
    slide: 0,
    /** How heavily the hour and minute hands bend downward. */
    droop: 0,
    /** Clockwise time tick advance in radians before melting takes over. */
    tick: 0,
    /** Per-play random phase 0..1 (matches meltingClockFace). */
    phase: 0,
  },
  thin: '',
  glsl: `${CLOCK_WARP_GLSL}
// Distance to a drooping clock hand starting at (0,0) along dir of length len, bending downward by droop * t^2.
float droopHand(vec2 q, vec2 dir, float len, float droop, float wBase, float wTip) {
  float t0 = clamp(dot(q, dir) / max(len, 1e-4), 0.0, 1.0);
  vec2 p0 = dir * (t0 * len) - vec2(0.0, droop * t0 * t0);
  vec2 tang = dir * len - vec2(0.0, 2.0 * droop * t0);
  float dt = dot(q - p0, tang) / max(dot(tang, tang), 1e-4);
  float t1 = clamp(t0 + dt, 0.0, 1.0);
  vec2 p1 = dir * (t1 * len) - vec2(0.0, droop * t1 * t1);
  return length(q - p1) - mix(wBase, wTip, t1);
}

vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.001);
  float innerR = max(rad - p_bezel, 0.05);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.08, p_radius);
  vec2 q = clockWarp(uv, p_melt, p_sag, p_flatten, p_phase);

  // ---- Twelve hour marks sliding smoothly downhill toward 6 o'clock (-PI/2).
  float ang = atan(q.y, q.x);
  // Distance in radians from 6 o'clock (-PI/2), wrapped to [-PI, PI].
  float fromBot = mod(ang + 1.5707963 + 3.1415926, 6.2831853) - 3.1415926;
  float slidePow = 1.0 + 0.85 * max(p_slide, 0.0);
  float absNorm = clamp(abs(fromBot) / 3.1415926, 0.0, 1.0);
  float origNorm = pow(max(absNorm, 1e-4), 1.0 / slidePow);
  float origFromBot = (fromBot < 0.0 ? -1.0 : 1.0) * origNorm * 3.1415926;

  float cell = 0.5235988; // TAU / 12
  float idx = floor(origFromBot / cell + 0.5);
  float markOrig = clamp(idx * cell, -3.1415926, 3.1415926);
  float markSlidNorm = pow(min(abs(markOrig) / 3.1415926, 1.0), slidePow);
  float markA = -1.5707963 + (markOrig < 0.0 ? -1.0 : 1.0) * markSlidNorm * 3.1415926;

  // Marks drift slightly lower toward the bottom rim as they pool downhill.
  float markR = innerR * (0.76 + 0.10 * (1.0 - markSlidNorm) * min(p_slide, 1.0));
  vec2 mDir = vec2(cos(markA), sin(markA));
  vec2 mTan = vec2(-mDir.y, mDir.x);
  vec2 rel = q - mDir * markR;
  float isCard = step(abs(mod(abs(idx) + 0.5, 3.0) - 0.5), 0.25);
  float mLen = mix(0.052, 0.088, isCard) * (innerR / 0.46);
  float mWid = max(mix(0.024, 0.038, isCard) * (innerR / 0.46), 0.85 * PIXEL);
  float dMark = max(abs(dot(rel, mDir)) - mLen, abs(dot(rel, mTan)) - mWid);

  // Inner ornamental chapter ring connecting the hour dial in c0 (accent).
  float chapR = innerR * 0.62;
  float chapW = max(0.024 * (innerR / 0.46), 0.75 * PIXEL);
  float dChapter = abs(length(q) - chapR) - chapW;

  // ---- Hour and minute hands bending over under their own weight.
  float aHour = 2.42 - p_tick * 0.25;
  float aMin = 0.52 - p_tick * 1.15;
  float wScale = max(innerR / 0.46, 0.3);
  float dHour = droopHand(q, vec2(cos(aHour), sin(aHour)), innerR * 0.54, p_droop * innerR * 0.58, max(0.042 * wScale, 0.9 * PIXEL), max(0.025 * wScale, 0.75 * PIXEL));
  float dMin = droopHand(q, vec2(cos(aMin), sin(aMin)), innerR * 0.78, p_droop * innerR * 0.78, max(0.034 * wScale, 0.85 * PIXEL), max(0.018 * wScale, 0.7 * PIXEL));
  float dHub = length(q) - max(0.070 * wScale, 1.2 * PIXEL);

  float dHands = min(min(dHour, dMin), dHub);
  float dMarksAll = min(dMark, dChapter);
  float dAll = min(dMarksAll, dHands);

  // Use fillw so small marks and hands keep crisp readable edges even in soft neon themes.
  float markA_cov = fillw(dMarksAll, 0.16) * vis;
  float handA_cov = fillw(dHands, 0.20) * vis;
  float hubA_cov = fillw(dHub, 0.16) * vis;
  float solidA = max(markA_cov, handA_cov);

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * 0.52 * halo(max(dAll, 0.0), 0.085) * edgeFade * vis;
  float alpha = max(solidA, haloA);

  // Accent (c0) strongly carries the chapter ring, hour marks and hands; hot core (c2) highlights the center pin.
  vec3 handCol = mix(c0, c2, clamp(hubA_cov * 0.65, 0.0, 1.0));
  vec3 markCol = mix(c0, c1, 0.18 * (1.0 - isCard));
  vec3 baseCol = mix(markCol, handCol, clamp(handA_cov / max(solidA, 1e-4), 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.095 / max(mWid, 1e-4));
  vec3 rgb = mix(c0, inked(baseCol, inkD), clamp(solidA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * A flat, shining molten puddle on the floor (`space: 'ground'`) that receives the slumping clock face,
 * displays curved glossy reflection streaks, and contracts cleanly away at the end.
 */
export const meltingPuddle = defineShape({
  name: 'melting-puddle',
  about: 'A flat shining liquid puddle with organic wavy rim (c0/c1) and curved glossy specular streaks (c2).',
  params: {
    /** Pool radius in quad half-size units. */
    radius: 0.76,
    /** Organic wavy edge depth, 0..0.25. */
    wobble: 0.13,
    /** Specular sheen brightness, 0..1.5. */
    gloss: 1,
    /** Per-play random phase 0..1. */
    phase: 0,
    /** Shimmer offset 0..1 animated over life. */
    shimmer: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.001);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.03, p_radius);

  float wave = 0.55 * sin(ang * 3.0 + p_phase * 6.2831853) + 0.45 * cos(ang * 5.0 - p_phase * 4.7);
  float edge = rad * (1.0 + p_wobble * wave);
  float d = r - edge;
  float bodyA = fill(d) * vis;

  // Meniscus rim in c1 (secondary), warm pool interior in c0 (primary).
  float rn = r / max(edge, 0.01);
  float rimBand = mix(step(0.72, rn), smoothstep(0.58, 0.94, rn), softOn);
  vec3 poolCol = mix(c0, c1, rimBand * 0.85);

  // Curved glossy reflection crescents across the flat pool surface in c2 (core).
  float specAng = ang - 2.35 + 0.25 * sin(p_shimmer * 6.2831853);
  float specArc = smoothstep(0.45, 0.96, cos(specAng));
  float specRing = 1.0 - smoothstep(0.06, 0.16, abs(rn - 0.52));
  float specSpot = 1.0 - smoothstep(0.0, 0.34, length(uv / max(rad, 0.01) - vec2(-0.22, 0.18)));
  float glossVal = clamp((specArc * specRing * 0.85 + specSpot * 0.65) * p_gloss, 0.0, 1.0);
  float glossMask = mix(step(0.42, glossVal), glossVal, softOn);
  poolCol = mix(poolCol, c2, glossMask * 0.88);

  // Subtle concentric pool shimmer ring in soft themes.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float haloA = softOn * 0.48 * halo(max(d, 0.0), 0.18) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c0, inked(poolCol, d), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
