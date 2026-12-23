// Shapes for ambient.nail-buff-ripples: a fingertip with its nail, the emery buffer pressed on it, and the
// air ripples each polishing stroke pushes outward.
import { defineShape } from '../core/define.ts';

/** Concentric air ripples from the buffing contact: a bright leading band, fading echoes and a soft swell. */
export const buffRipple = defineShape({
  name: 'nail-buff-ripple',
  about: 'Concentric air ripple rings with a bright forward crest, trailing bands and a wavy, soft-edged rim.',
  params: { radius: 0.72, width: 0.15, rings: 2, wobble: 0.5, focus: 0.55, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_radius <= 0.02) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float phase = PLAY * 6.2831853;
  float wob = (sin(ang * 3.0 + phase) * 0.62 + sin(ang * 5.0 - phase * 1.7) * 0.38) * p_wobble * 0.034 * p_radius;
  float soft = step(0.2, EDGE);
  float minFlat = max(PIXEL * 1.5, 0.032);
  float bestA = 0.0;
  vec3 col = c0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float presence = clamp(p_rings - fi, 0.0, 1.0);
    if (presence > 0.01) {
      float spacing = p_width * 0.95 + 0.085;
      float ri = p_radius - fi * spacing;
      float wi = p_width * (1.0 - fi * 0.16) * (0.55 + 0.45 * presence);
      if (ri > 0.04 && wi > 0.004 && (soft >= 0.5 || wi >= minFlat)) {
        float rMid = ri + wob * (1.0 + fi * 0.45);
        float d = abs(r - rMid) - wi * 0.5;
        float body = fillw(d, max(wi, 0.06));
        float room = max(0.97 - (rMid + wi * 0.5), 0.0);
        float glowR = max(min(wi * 0.6 + 0.035, room), 0.001);
        float glowA = soft * EDGE * 0.55 * p_bloom * halo(max(d, 0.0), glowR);
        float a = max(body, glowA) * presence;
        if (soft >= 0.5 && p_focus > 0.001) {
          float facing = clamp(uv.x / max(r, 0.001), -1.0, 1.0);
          a *= mix(1.0, 0.32 + 0.68 * smoothstep(-0.75, 0.85, facing), p_focus);
        }
        if (a > bestA) {
          bestA = a;
          float across = clamp((r - rMid) / max(wi, 0.001) + 0.5, 0.0, 1.0);
          vec3 bandCol = across >= 0.5
            ? mix(c0, c1, clamp((across - 0.5) * 2.0, 0.0, 1.0))
            : mix(c2, c0, clamp(across * 2.0, 0.0, 1.0));
          if (fi > 0.5) bandCol = mix(bandCol, fi > 1.5 ? c2 : c1, 0.38);
          float inkD = d * clamp(0.22 / max(wi, 0.001), 1.0, 3.0);
          col = inked(bandCol, inkD);
        }
      }
    }
  }
  return vec4(col, clamp(bestA, 0.0, 1.0));
}`,
});

/** A finger coming in from the lower left, rounded at the tip, with a soft top light and a crease at the knuckle. */
export const fingerTip = defineShape({
  name: 'nail-buff-finger',
  about: 'A rounded finger tip pointing right, shaded from the lit top to the underside, with a knuckle crease.',
  params: { radius: 0.24, crown: 0.5, crease: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(-0.72, -0.28);
  vec2 b = vec2(0.44, -0.20);
  vec2 pa = uv - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float d = length(pa - ba * h) - p_radius;
  // Underside darker, body c0, a lit ridge in c1 along the top, a small glint in c2.
  vec3 col = mix(c0 * 0.66, c0, smoothstep(-0.46, -0.10, uv.y));
  float ridge = (1.0 - smoothstep(0.0, 0.085, abs(uv.y + 0.02 + 0.04 * uv.x)));
  col = mix(col, c1, p_crown * ridge * smoothstep(-0.66, -0.30, uv.x) * (1.0 - smoothstep(0.34, 0.58, uv.x)));
  // A soft knuckle crease across the base.
  float crease = (1.0 - smoothstep(0.0, 0.028, abs(uv.x + 0.44 + 0.04 * sin(uv.y * 7.0))));
  col = mix(col, c0 * 0.5, crease * p_crease * (1.0 - smoothstep(0.10, 0.30, abs(uv.y + 0.24))));
  float glint = (1.0 - smoothstep(0.0, 0.04, length((uv - vec2(-0.18, -0.06)) * vec2(1.0, 2.2))));
  col = mix(col, c2, glint * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The polished nail plate: a rounded plate with a cuticle crescent, a lighter free edge and glossy streaks. */
export const nailPlate = defineShape({
  name: 'nail-buff-plate',
  about: 'A glossy rounded fingernail plate with a cuticle, lighter free edge and diagonal shine streaks.',
  params: { halfW: 0.64, halfH: 0.42, corner: 0.26, gloss: 0.7, tilt: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.04);
  q.x += q.y * p_tilt;
  vec2 e = vec2(p_halfW, p_halfH);
  float rr = min(p_corner, min(e.x, e.y));
  vec2 dd = abs(q) - e + rr;
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rr;
  // Body c0, lighter toward the free edge c1, cuticle and gloss in c2.
  vec3 col = mix(c0, c1, smoothstep(0.08, p_halfW * 0.94, q.x));
  float cut = (1.0 - smoothstep(0.0, 0.05, abs(q.x + p_halfW * 0.74 - 0.16 * q.y * q.y)));
  cut *= smoothstep(p_halfH * 0.98, p_halfH * 0.52, abs(q.y));
  col = mix(col, c2, cut * 0.55);
  float g1 = (1.0 - smoothstep(0.0, 0.06, abs(q.x * 0.55 + q.y * 0.84 - 0.05)));
  float g2 = (1.0 - smoothstep(0.0, 0.045, abs(q.x * 0.55 + q.y * 0.84 - 0.32)));
  col = mix(col, c2, clamp(g1 * 0.55 + g2 * 0.32, 0.0, 1.0) * p_gloss);
  float tip = smoothstep(p_halfW * 0.66, p_halfW * 0.96, q.x) * smoothstep(p_halfH * 0.96, p_halfH * 0.55, abs(q.y));
  col = mix(col, c1, tip * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

/** A rounded nail buffer block: a soft foam back over a grainy emery face with a gripping groove. */
export const nailBuffer = defineShape({
  name: 'nail-buff-pad',
  about: 'A rounded nail buffer block with a foam back, a grainy emery face, a top highlight and a grip groove.',
  params: { grit: 0.8, seam: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 e = vec2(0.80, 0.72);
  float rr = 0.24;
  vec2 dd = abs(q) - e + rr;
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rr;
  float line = q.y - p_seam - 0.07 * cos(q.x * 2.4);
  // Emery face below the seam in c0, foam back above in c1, speckles and highlights in c2.
  vec3 col = mix(c0, c1, smoothstep(-0.06, 0.06, line));
  vec2 g = floor(q * vec2(13.0, 9.0) + 3.0);
  float speck = step(0.82, hash21(g)) * (1.0 - smoothstep(-0.06, 0.05, line));
  col = mix(col, c2, speck * p_grit);
  float rim = (1.0 - smoothstep(0.0, 0.09, abs(q.y - 0.52 + 0.05 * cos(q.x * 2.0))));
  col = mix(col, c2, rim * (1.0 - smoothstep(0.44, 0.68, abs(q.x))) * 0.5);
  float groove = (1.0 - smoothstep(0.0, 0.035, abs(q.y - 0.32)));
  col *= 1.0 - 0.35 * groove * (1.0 - smoothstep(0.34, 0.54, abs(q.x)));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A bright diagonal gleam band clipped to the nail plate, swept along the nail by each polishing stroke. */
export const nailGleam = defineShape({
  name: 'nail-buff-gleam',
  about: 'A bright diagonal sheen band that stays inside the nail plate and sweeps across it.',
  params: { pos: -0.6, width: 0.26, halfW: 0.64, halfH: 0.42, corner: 0.26, tilt: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002) return vec4(0.0);
  vec2 q = uv - vec2(0.0, 0.04);
  q.x += q.y * p_tilt;
  vec2 e = vec2(p_halfW, p_halfH);
  float rr = min(p_corner, min(e.x, e.y));
  vec2 dd = abs(q) - e + rr;
  float plate = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rr;
  float along = q.x * 0.55 + q.y * 0.84;
  float delta = along - p_pos;
  float d = max(plate, abs(delta) - p_width * 0.5);
  float body = fillw(d, max(p_width * 0.7, 0.06));
  float band = clamp(delta / max(p_width, 0.001) + 0.5, 0.0, 1.0);
  float mid = 1.0 - abs(band * 2.0 - 1.0);
  vec3 col = mix(c1, c0, mid * mid);
  return vec4(col, body);
}`,
});
