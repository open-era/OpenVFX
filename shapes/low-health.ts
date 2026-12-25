// Screen-edge low-health heartbeat vignette (`lowHealthVignette`).
// Designed for fx.post (uv in -1..1 across the screen): keeps the centre of the screen clear while pulsing
// softly at the edges in three separable passes (`body`, `rim`, `veins`) so a game can restyle or switch off each part.
import { defineShape } from '../core/define.ts';

export const lowHealthVignette = defineShape({
  name: 'low-health-vignette',
  about:
    'A pulsing low-health screen-edge vignette: c0 main danger colour (bad), c1 companion shade, c2 inner highlight. ' +
    'Keeps the screen centre clear; draw with body, rim or veins to separate parts.',
  params: {
    /** How far inward from the edges the vignette reaches, 0.2..0.85. Higher narrows the clear centre. */
    reach: 0.52,
    /** Live heartbeat swell 0..1 (lub-dub wave driven from the effect). */
    beat: 0.5,
    /** Overall low-health severity 0..1 (0 at/above startLevel, 1 at zero health). */
    severity: 0.65,
    /** Feather softness of the inner edge on soft themes, 0.35..2. */
    softness: 1,
    /** Strength of the main edge vignette pass (0 or 1). */
    body: 1,
    /** Strength of the inward-surging heartbeat pulse wave pass (0 or 1). */
    rim: 0,
    /** Strength of the organic corner capillary tendrils pass (0..1.5). */
    veins: 0,
    /** Per-play random variation for organic corner vein placement, 0..1. */
    phase: 0,
    /** 1 for flat/stepped themes (graphic banded edge), 0 for velvet-soft glowing themes. */
    flat: 0,
    /** Theme art pixel size (fx.look.theme.pixel) for crisp pixel-stepped bands in pixel themes. */
    px: 0,
  },
  glsl: `
// Organic branching corner tendrils creeping inward from the four corners of the viewport.
float lhVeins(vec2 uv, float ph, float beat) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float n1 = fbm(uv * 2.8 + vec2(ph * 7.3, ph * 11.1));
  float n2 = vnoise(uv * 6.0 - vec2(ph * 4.7, ph * 9.3));
  float a1 = ang + (n1 - 0.5) * 0.48;
  float a2 = ang - (n2 - 0.5) * 0.38;
  // Diagonal corner-anchored trunks (4 corners) + finer secondary forks.
  float trunk = abs(sin(a1 * 2.0 + 0.7854 + (ph - 0.5) * 0.35));
  float branch = abs(sin(a2 * 6.0 + 0.35 + ph * 2.1));
  // Thicker in the corners, tapering organically to delicate filaments inward.
  float cornerBoost = smoothstep(0.62, 1.38, r);
  float w1 = 0.065 + 0.11 * cornerBoost + 0.02 * beat;
  float w2 = 0.035 + 0.06 * cornerBoost;
  float v1 = 1.0 - smoothstep(w1 * 0.15, w1, trunk * max(r, 0.35));
  float v2 = (1.0 - smoothstep(w2 * 0.15, w2, branch * max(r, 0.35))) * 0.72;
  // Confine tendrils organically to the four corner zones so edge midpoints stay clean and uncluttered.
  float cornerProd = abs(uv.x) * abs(uv.y);
  float cornerMask = smoothstep(0.08, 0.42, cornerProd);
  float mottle = 0.65 + 0.55 * n1;
  return clamp(max(v1, v2) * cornerMask * mottle, 0.0, 1.0);
}

vec4 shape(vec2 uv) {
  float sev = clamp(p_severity, 0.0, 1.0);
  if (sev <= 0.002) return vec4(c0, 0.0);
  float beat = clamp(p_beat, 0.0, 1.0);
  float reach = clamp(p_reach, 0.2, 0.85);
  float soft = clamp(p_softness, 0.35, 2.0);
  float flatMode = clamp(p_flat, 0.0, 1.0);
  float isPixel = step(0.5, p_px);

  // Soft natural peripheral vignette shape: primarily elliptical with a slight corner hug (never a rigid TV bezel).
  vec2 auv = abs(uv);
  float ellip = length(uv * vec2(0.9, 1.0));
  float boxD = pow(pow(auv.x, 2.4) + pow(auv.y, 2.4), 1.0 / 2.4);
  float dist = mix(ellip, boxD, 0.18);

  // Subtle organic breathing ripple along the peripheral boundary.
  float ang = atan(uv.y, uv.x);
  float wave = (0.02 + 0.022 * beat) * sin(ang * 4.0 + p_phase * 6.2831853)
    + 0.022 * (vnoise(uv * 2.8 + p_phase * 9.7) - 0.5);
  float d = dist + wave;

  // Inner clear radius stays strictly clear in the screen centre, creeping gently inward with severity and beat.
  float inner = clamp(1.04 - reach * (0.48 + 0.3 * sev) - 0.14 * beat * (0.45 + 0.55 * sev), 0.36, 0.96);
  float feather = mix(0.26, 0.64, clamp((soft - 0.35) / 1.65, 0.0, 1.0));
  float edge = smoothstep(inner, inner + feather, d);

  // On flat/toon and pixel themes, hint at layered comic/pixel contour steps while keeping the centre 0. Only a hint:
  // strong steps this wide read as solid bars across the play area.
  float bands = mix(4.0, 3.0, isPixel);
  float edgeStepped = floor(edge * bands + 0.22) / bands * step(0.08, edge);
  float edgeMix = mix(edge, mix(edge, edgeStepped, 0.25), flatMode);

  // ---- Pass 1: Main peripheral vignette body in vivid c0 (bad), deepening smoothly toward the far corners.
  float cornerShade = smoothstep(0.42, 1.0, edgeMix);
  vec3 bodyRgb = mix(c0, c1, cornerShade * 0.72);
  bodyRgb = mix(bodyRgb, c2, (1.0 - cornerShade) * 0.65) * (1.0 - 0.22 * cornerShade);
  float bodyA = p_body * edgeMix * (0.44 + 0.32 * sev + 0.18 * beat * (0.4 + 0.6 * sev));

  // ---- Pass 2: Inward-surging heartbeat pressure wave in rich vivid c0 (never a pale cream ring).
  // Swells inward from the outer screen border on every lub-dub beat, carrying rich crimson warmth.
  float pulseInner = clamp(inner - 0.08 * beat, 0.34, 0.96);
  float pulseEdge = smoothstep(pulseInner, pulseInner + feather * 0.85, d);
  float pulseBand = pulseEdge * (0.55 + 0.45 * smoothstep(pulseInner, 1.3, d));
  float pulseStepped = floor(pulseBand * bands + 0.25) / bands * step(0.1, pulseBand);
  float pulseMask = mix(pulseBand, mix(pulseBand, pulseStepped, 0.25), flatMode);
  // Subtle hot crimson lift on soft themes at peak beat, pure rich c0 on flat themes so toon/pixel stay vivid red.
  vec3 rimRgb = mix(c0, mix(c0, c1, 0.22 * (1.0 - flatMode)), beat);
  float rimA = p_rim * pulseMask * (0.14 + 0.56 * beat) * (0.45 + 0.55 * sev);

  // ---- Pass 3: Organic corner tendrils creeping in from the four corners and throbbing with each beat.
  float vField = p_veins > 0.01 ? lhVeins(uv, p_phase, beat) : 0.0;
  float veinReach = smoothstep(inner - 0.02, inner + feather * 0.58, d);
  float veinMask = vField * veinReach;
  veinMask = mix(veinMask, smoothstep(0.18, 0.42, veinMask), flatMode * 0.72);
  vec3 veinRgb = mix(c0 * 0.58, mix(c0, c1, 0.3), 0.35 + 0.45 * beat);
  float veinA = clamp(p_veins, 0.0, 1.5) * veinMask * (0.34 + 0.38 * sev + 0.28 * beat);

  float a = clamp(bodyA + rimA + veinA, 0.0, 1.0);
  vec3 rgb = (bodyRgb * bodyA + rimRgb * rimA + veinRgb * veinA) / max(bodyA + rimA + veinA, 1e-4);
  return vec4(rgb, a);
}`,
});
