// Purifying cleanse shapes: a curved band of light sweeping upward around a character's body (`cleanseBand`)
// and a crisp four-pointed chime sparkle popping at the head to finish the cleanse (`cleanseStar`).
import { defineShape } from '../core/define.ts';

/**
 * A bright curved band of light wrapping across a character as it sweeps upward.
 * c0 is the purifying body colour, c1 the hot leading crest, c2 the deeper trailing wash.
 */
export const cleanseBand = defineShape({
  name: 'cleanse-band',
  about:
    'A bright curved band of purifying light that sweeps up a character: c0 luminous band, c1 hot leading crest, ' +
    'c2 trailing curtain wash. Animate open 0..1..0 to open at the feet and pinch shut cleanly at the head.',
  params: {
    /** Horizontal span of the sweeping band, 0..1. Animate 0 -> 1 -> 0 so flat themes open and shut cleanly. */
    open: 1,
    /** Vertical thickness of the bright crest and trailing wash, in quad half-size units. */
    thick: 0.26,
    /** Wrap-around arc depth: positive curves the band gently around the front of the body. */
    curve: 0.24,
    /** 1 for flat/pixel themes with no see-through paint; 0 for soft glowing themes. */
    solid: 0,
    /** Theme chunkiness (fx.look.chunk), keeping the band legible on stepped and pixel themes. */
    chunk: 1,
  },
  glsl: `
vec4 cleanseOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(c0, 0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float span = 0.82 * op;
  float nx = clamp(uv.x / max(span, 0.01), -1.2, 1.2);
  float arch = clamp(1.0 - nx * nx, 0.0, 1.0);
  // Gentle wrap-around curve so the band hugs the front of the character's torso as it sweeps up.
  float cy = p_curve * (nx * nx - 0.52) + 0.14;
  float dy = uv.y - cy;

  // Main sweeping crest: bold across the front, tapering smoothly into sharp tapered wings at the sides.
  // Kept thick enough on inked/pixel themes that the bright fill reads clearly inside the ink outline.
  float tip = mix(0.06, 0.24, S);
  float bandH = max(p_thick * (0.52 + 0.16 * S) * (tip + (1.0 - tip) * arch), mix(0.016, 1.15 * px, S));
  float xEdge = abs(uv.x) - span;
  float softSide = mix(smoothstep(span, span * 0.56, abs(uv.x)), 1.0, S);
  float dBand = max(abs(dy) - bandH, xEdge * 0.88);
  float bandA = fill(dBand) * softSide;

  // Bright leading rim along the upper crest of the sweeping band.
  float coreH = max(bandH * 0.44, 0.7 * PIXEL);
  float coreA = max(stroke(dy - bandH * 0.2, coreH), (1.0 - S) * EDGE * 0.8 * halo(abs(dy - bandH * 0.2), bandH * 1.4)) * fill(xEdge * 0.94) * softSide;

  // Soft themes: a shimmering translucent purifying curtain with fine vertical light streaks trailing behind the crest.
  float trailLen = max(p_thick * 2.8 * (0.35 + 0.65 * arch), 0.16);
  float behind = clamp(-dy / trailLen, 0.0, 1.0);
  float inTrail = step(0.0, -dy) * (1.0 - smoothstep(0.0, 1.0, behind)) * smoothstep(span * 0.96, span * 0.32, abs(uv.x));
  float streaks = 0.65 + 0.35 * sin(uv.x * 20.0 + U * 8.0) * (0.6 + 0.4 * cos(uv.y * 8.0 - U * 12.0));
  float veilA = (1.0 - S) * inTrail * pow(1.0 - behind, 1.35) * 0.66 * streaks;
  float glowA = (1.0 - S) * EDGE * 0.64 * halo(max(dBand, 0.0), p_thick * 1.2 + 0.06) * (1.0 - smoothstep(0.52, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));

  // Flat/pixel themes: a crisp secondary thin echo arc trailing below the main crest (opaque, zero dither).
  float echoH = max(bandH * 0.38, 0.85 * PIXEL);
  float echoSpan = span * 0.78;
  float dEcho = max(abs(dy + bandH * 2.1) - echoH, (abs(uv.x) - echoSpan) * 0.88);
  float echoA = S * fill(dEcho) * step(0.28, op);

  vec4 col = vec4(mix(c2, c0, 1.0 - behind * 0.65), clamp(max(veilA, glowA), 0.0, 1.0));
  vec3 bandRgb = mix(c0, c1, clamp(coreA * 0.88, 0.0, 1.0));
  col = cleanseOver(vec4(bandRgb, bandA), col);
  col = cleanseOver(vec4(c0, echoA), col);

  // Scale ink distance slightly on the main band so toon's outline stays crisp without swallowing thin tips.
  float inkD = S > 0.5 ? min(dBand * 1.25, echoA > 0.5 ? dEcho * 1.25 : 1.0) : dBand;
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A crisp four-pointed purifying sparkle star popping at the character's head to finish the cleanse.
 * c0 is the tinted outer gleam, c1 the bright white-hot star centre.
 */
export const cleanseStar = defineShape({
  name: 'cleanse-star',
  about:
    'A crisp four-pointed sparkle star: c1 bright core, c0 outer points and soft chime halo. ' +
    'Scale size up and back to 0 for a clean chime finish.',
  params: {
    /** Tip reach of the four star points, as a fraction of the quad half-size. */
    radius: 0.88,
    /** Point sharpness (half-width over tip length): 0.22 is slender and crisp, 0.38 is bold. */
    sharp: 0.26,
    /** Rotation angle in radians. */
    spin: 0,
    /** 1 for flat/pixel themes; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = clamp(p_radius, 0.05, 0.96);
  float sh = clamp(p_sharp, 0.14, 0.5);
  vec2 q = abs(rot2(p_spin) * uv);

  // Exact Euclidean SDF of two crossed slender diamonds forming a razor-sharp 4-point star.
  vec2 nV = normalize(vec2(1.0, sh));
  vec2 nH = normalize(vec2(sh, 1.0));
  float k = r * sh / length(vec2(1.0, sh));
  float dV = dot(q, nV) - k;
  float dH = dot(q, nH) - k;
  float dStar = min(dV, dH);

  // Small secondary diagonal cross rays inside the hub for richer sparkle silhouette.
  vec2 qDiag = abs(rot2(p_spin + 0.785398) * uv);
  float k2 = r * 0.44 * 0.34 / length(vec2(1.0, 0.34));
  float dDiag = min(dot(qDiag, normalize(vec2(1.0, 0.34))) - k2, dot(qDiag, normalize(vec2(0.34, 1.0))) - k2);
  float d = min(dStar, dDiag);

  float body = fill(d);
  float core = fill(length(uv) - r * 0.24);
  float borderFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.68 * halo(max(d, 0.0), 0.22) * borderFade;
  float distNorm = clamp(length(uv) / max(r, 0.01), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.18, 0.72, distNorm));
  rgb = mix(rgb, c1, core * 0.88);
  float a = clamp(max(body, haloA), 0.0, 1.0);
  return vec4(inked(rgb, d * (1.0 + 0.3 * S)), a);
}`,
});
