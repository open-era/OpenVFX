// Full-frame breathing wash for screen.amber-blue-breath (fx.post, uv spans -1..1 across the screen; uv.y = +1 is
// the top edge). Three passes drawn by `layer`:
//   0 = the breathing body wash that warms to amber at the crest and cools to blue at the dim point,
//   1 = the soft edge shade that deepens in cool blue as the breath sinks, with a warm inner lip,
//   2 = the warm lamp halo swelling at the light centre.
// Colours come only from the layer's roles c0, c1 and c2 so every recolour reaches every pixel.
import { defineShape } from '../core/define.ts';

export const amberBlueBreath = defineShape({
  name: 'amber-blue-breath',
  about:
    'A slow full-screen breathing light: a warm amber wash that cools to blue on every breath, a soft edge shade that deepens as it dims, and a small lamp halo swelling at the light centre.',
  params: {
    /** Which pass this layer draws: 0 body wash, 1 edge shade, 2 lamp halo. */
    layer: 0,
    /** Current warmth 0..1 (1 warm amber at the crest, low cool blue at the dim point). */
    warm: 1,
    /** Current breath level 0..1 (0 dim trough, 1 bright crest). */
    breath: 0.6,
    /** How far the frame dims at the trough, 0..0.95 (0 holds a steady level). */
    swing: 0.52,
    /** How far in from the frame edge the shade reaches at its deepest, 0..1. */
    depth: 0.26,
    /** Radius of the bright lamp opening around the light centre, 0.2..0.9. */
    reach: 0.58,
    /** Softness of the falloff from the lamp opening out into the frame, 0.3..2. */
    soft: 1,
    /** Horizontal place of the light centre, -0.5..0.5. */
    biasX: 0,
    /** Vertical place of the light centre, -0.5..0.5 (positive above the middle). */
    biasY: 0.16,
    /** Size of the warm lamp halo around the light centre, 0.2..1. */
    halo: 0.55,
    /** Per-play random seed 0..1 for the soft unevenness of the light. */
    seed: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_biasX, p_biasY);
  float ell = length(q * vec2(0.9, 1.0));
  float box = pow(pow(abs(q.x), 2.4) + pow(abs(q.y), 2.4), 1.0 / 2.4);
  float d = mix(ell, box, 0.32);
  float soft = clamp(p_soft, 0.3, 2.0);
  float reach = clamp(p_reach, 0.2, 0.9);
  float breath = clamp(p_breath, 0.0, 1.0);
  // Soft unevenness, like lamplight across a quiet street, seeded per play.
  float grain = 0.88 + 0.12 * vnoise(uv * 2.3 + vec2(p_seed * 7.1, p_seed * 3.7 + 0.4));

  if (p_layer < 0.5) {
    // Pass 0: the breathing body wash. Warm amber over the frame at the crest, cool blue at the trough, switching
    // over quickly near the middle of the breath so the two colours do not sit mixed long.
    float core = 1.0 - smoothstep(0.0, reach * 1.02 + 0.28 * soft, d);
    float veil = 1.0 - smoothstep(0.3, 1.32 + 0.28 * soft, d);
    float lift = 1.0 - clamp(p_swing, 0.0, 0.95) * (1.0 - breath);
    float w = smoothstep(0.14, 0.62, p_warm);
    vec3 cool = mix(c1, c1 * 0.58, smoothstep(0.2, 1.25, d));
    vec3 warmCol = mix(c0, c2, 0.78 * core);
    vec3 col = mix(cool, warmCol, w);
    float a = grain * (0.4 + 0.22 * core) * lift * (0.62 + 0.38 * veil);
    return vec4(col, clamp(a, 0.0, 0.95));
  }
  if (p_layer < 1.5) {
    // Pass 1: soft edge shade in the cool role that deepens as the breath sinks, with a warm inner lip.
    float depth = clamp(p_depth, 0.0, 1.0);
    float inner = mix(0.94, 0.4, depth) + 0.05 * reach;
    float edge = smoothstep(inner, inner + 0.34 + 0.4 * soft, d);
    float lip = smoothstep(inner - 0.14, inner + 0.02, d) * (1.0 - smoothstep(inner + 0.02, inner + 0.24 + 0.12 * soft, d));
    vec3 col = mix(c0, c0 * 0.52, smoothstep(inner + 0.1, 1.35, d));
    col = mix(col, mix(c1, c0, 0.45), lip * lip * 0.65);
    float a = edge * (0.34 + 0.55 * depth) * (1.0 - 0.28 * breath) * grain;
    return vec4(col, clamp(a, 0.0, 0.95));
  }
  // Pass 2: the warm lamp halo swelling at the light centre with each breath.
  float haloR = clamp(p_halo, 0.2, 1.0);
  float r = d / max(0.12, haloR * (0.74 + 0.36 * breath));
  float bloom = halo(r, 0.72 + 0.2 * soft);
  float hot = halo(r, 0.32 + 0.09 * soft);
  vec3 col = mix(c0, c1, clamp(hot, 0.0, 1.0));
  float a = bloom * (0.34 + 0.6 * breath) * grain;
  return vec4(col, clamp(a, 0.0, 0.88));
}`,
});
