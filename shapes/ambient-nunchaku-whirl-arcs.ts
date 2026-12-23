// Shapes for ambient.nunchaku-whirl-arcs: a woven training mat, a foam-wrapped practice stick with live grip dent and
// sliding stitch highlight, and a subtle grip-compression contour wave.
import { defineShape } from '../core/define.ts';

/**
 * A cushioned practice mat tile resting under the nunchaku pair, with subtle woven tatami texture, corner seam
 * ticks and a clean stitched trim border. Darkens c0 slightly inside the pad so the bright foam sticks pop cleanly
 * in both soft and flat themes while remaining 100% responsive to recolours.
 * c0 = mat pad base (secondary), c1 = weave texture & grip warmth (primary), c2 = border trim & corner marks (accent).
 */
export const practiceMat = defineShape({
  name: 'practice-mat',
  about: 'A rounded practice mat cushion with woven texture, trim border and compression tint.',
  thin: 'scale',
  params: {
    scale: 1,
    press: 0,
    pressX: 0.14,
    pressY: -0.32,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.0);
  if (sc < 0.05) return vec4(0.0);

  vec2 halfBox = vec2(0.86, 0.74) * sc;
  float r = 0.13 * sc;
  vec2 q = abs(uv) - (halfBox - vec2(r));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;

  // Woven practice mat texture: fine staggered ribs and a slightly deeper recessed interior so sticks pop on top.
  float gx = 0.5 + 0.5 * cos(uv.x * 32.0 / max(sc, 0.3));
  float gy = 0.5 + 0.5 * cos(uv.y * 28.0 / max(sc, 0.3));
  float weave = smoothstep(0.55, 0.96, gx * 0.6 + gy * 0.4);

  // Inner stitched trim border and subtle centre mat seam.
  float trimD = abs(d + 0.085 * sc) - 0.022 * sc;
  float trim = fillw(trimD, 0.07);
  float midSeam = smoothstep(0.018 * sc + PIXEL, 0.004 * sc, abs(uv.y)) * smoothstep(0.74 * sc, 0.56 * sc, abs(uv.x));

  // Soft compression highlight directly under the gripped stick when the hand closes.
  float pDist = length(uv - vec2(p_pressX, p_pressY) * sc);
  float pressGlow = p_press * smoothstep(0.56 * sc, 0.06 * sc, pDist);

  // Darken the mat interior slightly (keeps full recolour hue while creating crisp contrast behind bright foam sticks).
  vec3 padBase = c0 * (EDGE < 0.2 ? 0.62 : 0.48);
  vec3 col = mix(padBase, c1 * 0.82, 0.24 * weave + 0.32 * pressGlow);
  col = mix(col, c2, 0.82 * trim + 0.26 * midSeam + 0.34 * pressGlow * (1.0 - smoothstep(0.18 * sc, 0.50 * sc, pDist)));

  float bodyA = fill(d) * (EDGE < 0.2 ? 1.0 : 0.82);
  float haloA = EDGE * 0.24 * halo(max(d, 0.0), 0.14);
  return vec4(inked(col, d), max(bodyA, haloA));
}`,
});

/**
 * One padded foam-wrapped practice stick oriented along +x: swivel eyelet cap at x = -0.88, padded foam body across
 * [-0.70, +0.76], butt cap at x = +0.86. Supports inward foam compression (`dent`) in the grip zone,
 * matte wear texture (`wear`), dashed longitudinal stitching, and a sliding highlight along the seam (`shinePos`, `shine`).
 * c0 = bright foam wrap (primary), c1 = end caps, grip-wear scuffs & recessed ribs (secondary), c2 = stitched seam & edge highlight (accent).
 */
export const foamStick = defineShape({
  name: 'foam-stick',
  about: 'A padded foam-wrapped practice stick with swivel cap, live grip dent, wear texture and sliding stitch highlight.',
  thin: 'thickness',
  params: {
    thickness: 1,
    dent: 0,
    dentAt: 0.52,
    wear: 0.35,
    shinePos: 0.5,
    shine: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float th = max(p_thickness, 0.0);
  if (th < 0.04) return vec4(0.0);

  // Normalized coordinate along the stick: 0 at swivel tip (-0.88), 1 at butt cap (+0.86).
  float s = clamp((uv.x + 0.88) / 1.74, 0.0, 1.0);

  // Localized foam compression dent where the hand closes around the grip.
  float dg = (s - p_dentAt) / 0.17;
  float dentProfile = exp(-dg * dg) * clamp(p_dent, 0.0, 1.35);
  // Resilient foam bulge flanking the squeezed grip zone.
  float b1 = (s - (p_dentAt - 0.21)) / 0.10;
  float b2 = (s - (p_dentAt + 0.21)) / 0.10;
  float bulge = (exp(-b1 * b1) + exp(-b2 * b2)) * 0.095 * clamp(p_dent, 0.0, 1.35);

  // Swivel eyelet nose (s < 0.08), metal cap neck (0.08..0.14), plush foam sleeve (0.14..0.88), butt cap (0.88..1.0).
  float foamZone = smoothstep(0.11, 0.16, s) * (1.0 - smoothstep(0.87, 0.92, s));
  float eyeZone = (1.0 - smoothstep(0.04, 0.09, s));
  float baseHw = mix(0.24, 0.38, foamZone) * mix(1.0, 0.58, eyeZone) * th;
  float hw = max(0.05, baseHw * (1.0 - 0.36 * dentProfile + bulge));

  // Rounded capsule SDF along [-0.88, +0.86].
  float capR = min(hw * 0.62, 0.11);
  float dx = max(-0.88 + capR - uv.x, uv.x - (0.86 - capR));
  float dy = abs(uv.y) - max(hw - capR, 0.01);
  vec2 q = vec2(max(dx, 0.0), max(dy, 0.0));
  float d = length(q) + min(max(dx, dy), 0.0) - capR;

  // Cylindrical foam shading across the stick width (bright top crown, shaded underside).
  float ny = clamp(uv.y / max(hw, 0.02), -1.0, 1.0);
  float shade = 0.70 + 0.30 * smoothstep(-0.85, 0.65, ny);

  // Tactile padded ribs along the foam wrap.
  float rib = 0.5 + 0.5 * cos(s * 50.0);
  float ribMask = smoothstep(0.16, 0.23, s) * (1.0 - smoothstep(0.79, 0.86, s));

  // Grip-wear scuff patches concentrated around the hand-hold region.
  float nWear = fbm(vec2(s * 8.5 + fract(SEED * 5.7) * 3.0, ny * 4.5 + 1.3));
  float wearZone = smoothstep(0.18, 0.34, s) * (1.0 - smoothstep(0.66, 0.85, s));
  float scuff = smoothstep(0.34, 0.74, nWear) * clamp(p_wear, 0.0, 1.0) * wearZone;

  // Main foam body blended with ribs, palm-dent crease shadows, and grip-wear scuffs.
  float crease = dentProfile * (0.28 + 0.45 * smoothstep(0.22, 0.92, abs(ny)));
  vec3 foam = mix(c0, c1, clamp(0.15 * rib * ribMask + 0.62 * scuff + crease, 0.0, 0.92));
  foam *= shade;

  // Swivel cap (left) & butt cap (right) in c1 with bright c2 collar bands and swivel eyelet highlight.
  float collar1 = (1.0 - smoothstep(0.012, 0.036, abs(s - 0.14)));
  float collar2 = (1.0 - smoothstep(0.012, 0.036, abs(s - 0.89)));
  float isCap = 1.0 - foamZone;
  vec3 col = mix(foam, mix(c1, c0, 0.26 * shade), isCap);
  col = mix(col, c2, 0.88 * max(max(collar1, collar2), eyeZone * 0.75));

  // Longitudinal stitched seam running slightly above center along the foam sleeve.
  float seamY = abs(uv.y - 0.13 * hw);
  float dash = smoothstep(0.10, 0.62, sin(s * 84.0));
  float seamMask = smoothstep(0.17, 0.22, s) * (1.0 - smoothstep(0.80, 0.85, s));
  float seamLine = smoothstep(0.068 * th + PIXEL, 0.014 * th, seamY) * dash * seamMask;
  col = mix(col, c2, 0.92 * seamLine);

  // Sliding specular highlight gliding cleanly along the stitching.
  float shDx = (s - p_shinePos) / (0.12 + 0.05 * clamp(p_shine, 0.0, 2.0));
  float shAlong = exp(-shDx * shDx) * seamMask;
  float shBand = smoothstep(0.28 * hw + PIXEL, 0.0, seamY) * shAlong * clamp(p_shine, 0.0, 2.0);
  col = mix(col, min(c2 * (1.0 + 0.4 * EDGE), vec3(1.0)), clamp(shBand * 0.92, 0.0, 1.0));

  float inkD = d * max(1.0, 0.10 / max(hw, 0.02));
  float bodyA = fill(d);
  float glowA = EDGE * (0.28 + 0.38 * shAlong * clamp(p_shine, 0.0, 2.0)) * halo(max(d, 0.0), 0.15);
  vec3 finalCol = mix(c2, inked(col, inkD), smoothstep(0.0, 0.55, bodyA));
  return vec4(finalCol, max(bodyA, glowA));
}`,
});

/**
 * Tactile grip-compression arc pair flanking the pinched foam as a hand closes around the stick.
 * Draws two clean opposing curved pressure brackets above and below the grip along +/-y.
 */
export const gripPressureWave = defineShape({
  name: 'grip-pressure-wave',
  about: 'Opposing curved pressure ripples expanding gently from a squeezed foam grip.',
  params: {
    spread: 0.45,
    width: 0.12,
    span: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (w < 0.75 * px || w < 0.005) return vec4(0.0);

  float xNorm = clamp(abs(uv.x) / max(p_span, 0.12), 0.0, 1.0);
  float taper = (1.0 - xNorm * xNorm) * (1.0 - smoothstep(0.72, 1.0, xNorm));
  float curveY = p_spread - 0.24 * (uv.x * uv.x);

  float dy = abs(abs(uv.y) - curveY);
  float hw = w * 0.5 * taper;
  float d = max(dy - hw, abs(uv.x) - p_span);

  float inkD = d * max(1.0, 0.11 / max(w * 0.5, 0.01));
  float bodyA = fill(d);
  float glowA = EDGE * 0.52 * halo(max(d, 0.0), w * 1.4 + 0.04) * taper;
  vec3 col = mix(c0, c1, 0.58 * smoothstep(hw, 0.0, dy) * taper);
  return vec4(inked(col, inkD), max(bodyA, glowA));
}`,
});
