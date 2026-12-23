// Custom shapes for impact.anvil-drop-comic-thud: a classic cartoon cast-iron anvil silhouette
// with squash-and-bulge deformation, and symmetrical cartoon creak/squeak sound arcs for the hoist.
import { defineShape } from '../core/define.ts';

/** Classic cartoon cast-iron anvil: tapered horn on left, flat striking face, heel, pinched waist and splayed base. */
export const anvilBody = defineShape({
  name: 'anvil-body',
  about: 'A cast-iron cartoon anvil silhouette: c0 main body, c1 upper bevel and base trim, c2 top specular gleam.',
  params: {
    /** Impact pancake bulge, 0..1: widens the waist and rounds the silhouette when squashed flat. */
    bulge: 0,
    /** Specular comic glint strength along the top face, 0..1. */
    gleam: 0.45,
    /** Visibility of the top hoisting eyelet ring, 0..1. */
    hook: 1,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  // Centre the asymmetric horn-to-heel silhouette cleanly inside the quad.
  vec2 q = uv + vec2(-0.04, 0.04);
  // Subtle cartoon pancake bulge on impact, bowing the middle outward without clipping the quad.
  float mid = 1.0 - clamp(abs(q.y + 0.05) / 0.62, 0.0, 1.0);
  q.x /= 1.0 + 0.18 * p_bulge * mid;

  // Bold, chunky cartoon anvil proportions so it reads clearly even at 96px and in pixel art.
  float dTop = sdRoundBox(q - vec2(0.14, 0.25), vec2(0.42, 0.165), 0.045);
  float dHorn = sdTaper(q, vec2(-0.18, 0.26), vec2(-0.76, 0.35), 0.16, 0.048);
  float dHeel = sdRoundBox(q - vec2(0.55, 0.31), vec2(0.15, 0.105), 0.032);
  float dWaist = sdRoundBox(q - vec2(0.05, -0.09), vec2(0.21, 0.25), 0.04);
  float dBase = sdRoundBox(q - vec2(0.05, -0.42), vec2(0.49, 0.125), 0.045);
  float dNotch = sdRoundBox(q - vec2(0.05, -0.56), vec2(0.16, 0.075), 0.03);

  float dHead = smin(smin(dTop, dHorn, 0.05), dHeel, 0.04);
  float dUpper = smin(dHead, dWaist, 0.11);
  float dBody = smin(dUpper, dBase, 0.10);
  float dAnvil = -smin(-dBody, dNotch, 0.035);

  // Small hoisting ring atop the anvil while hanging on the rope.
  float hookR = 0.10 * clamp(p_hook, 0.0, 1.0);
  float dHook = abs(length(q - vec2(0.04, 0.49)) - max(hookR, 0.01)) - 0.034 * clamp(p_hook, 0.0, 1.0);
  float d = (p_hook > 0.02) ? min(dAnvil, dHook) : dAnvil;

  // Crisp two-tone cartoon cast-iron shading: c0 main cast body, c1 upper bevel & base trim, c2 specular gleam.
  float topBevel = smoothstep(0.14, 0.28, q.y);
  float baseTrim = (1.0 - smoothstep(-0.47, -0.37, q.y)) * 0.65;
  float trimMix = clamp(max(topBevel * 0.88, baseTrim), 0.0, 1.0);
  vec3 col = mix(c0, c1, trimMix);

  // Cartoon under-lip shadow band where the heavy crown overhangs the pinched waist for instant depth.
  float overhangShadow = (1.0 - smoothstep(0.04, 0.16, q.y)) * smoothstep(-0.18, 0.06, q.y);
  col *= 0.84 + 0.16 * smoothstep(-0.52, 0.44, q.y) - 0.14 * overhangShadow;

  // Crisp comic highlight bar running along the horn and top face.
  float dGlint = sdTaper(q, vec2(-0.58, 0.34), vec2(0.48, 0.33), 0.026, 0.036);
  float glintA = fillw(dGlint, 0.12) * clamp(p_gleam, 0.0, 1.0);
  // Extra comic star-gleam flash on the horn tip during the suspended hang beat.
  float dSpark = length((q - vec2(-0.58, 0.36)) * vec2(1.0, 1.7)) - 0.062;
  float sparkA = fillw(dSpark, 0.1) * max(0.0, p_gleam - 0.45) * 1.7;
  col = mix(col, c2, clamp(max(glintA * 0.85, sparkA), 0.0, 1.0));

  // Subtle rim bevel on flat themes so the anvil stays punchy on light and dark backdrops alike.
  float rim = smoothstep(-0.09, -0.015, dAnvil) * (1.0 - smoothstep(-0.015, 0.015, dAnvil));
  col *= 1.0 - 0.10 * rim * (1.0 - EDGE);

  float a = max(fill(d), EDGE * 0.34 * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});

/** Symmetrical cartoon creak / tension sound arcs pulsing beside the hoisting rope. */
export const creakArc = defineShape({
  name: 'creak-arc',
  about: 'Paired comic sound-vibration arcs radiating left and right from a creaking rope or pulley.',
  params: {
    /** Number of nested arc pairs (1..4). */
    arcs: 2,
    /** Radial spread of the outer arc as a fraction of the quad half-size. */
    spread: 0.78,
    /** Stroke width in uv units; 0 draws nothing. */
    width: 0.075,
    /** Half-angle span of each arc in radians. */
    span: 0.7,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.003) return vec4(0.0);
  vec2 p = vec2(abs(uv.x), abs(uv.y));
  float r = length(p);
  float ang = atan(p.y, max(p.x, 1e-4));
  float span = clamp(p_span, 0.2, 1.2);
  float count = clamp(floor(p_arcs + 0.5), 1.0, 4.0);
  float halfW = p_width * 0.5;
  float d = 10.0;
  float band = 0.0;

  // Keep a clear gap around the centre rope so the comic brackets frame it cleanly on both sides.
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = (fi + 1.0) / (count + 0.25);
      float ri = mix(0.34, p_spread, frac);
      vec2 tip = vec2(cos(span), sin(span)) * ri;
      float da = (ang < span) ? abs(r - ri) : length(p - tip);
      float di = da - halfW;
      if (di < d) {
        d = di;
        band = fi / max(count - 1.0, 1.0);
      }
    }
  }

  float a = max(fill(d), EDGE * 0.45 * halo(max(d, 0.0), p_width * 1.35 + 0.02));
  float inkD = d * max(1.0, 0.11 / max(p_width, 1e-4));
  vec3 col = mix(c1, c0, band);
  return vec4(inked(col, inkD), a);
}`,
});
