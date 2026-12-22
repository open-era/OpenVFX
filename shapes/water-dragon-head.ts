// Shape for water.waterfall-dragon-spiral: the stylised head of a water dragon facing along +x, with a bright
// frothing mouth that pours between its jaws, swept-back horns and fins, two trailing barbels and a lit eye.
// Drawn as a billboard in space at the head of the coiled water body, turned along the fall's tangent.
import { defineShape } from '../core/define.ts';

/** Tapered capsule from a (radius ra) to b (radius rb). */
const SEG = `float sdSegW(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sminW(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}`;

export const waterDragonHead = defineShape({
  name: 'water-dragon-head',
  about:
    'A stylised water dragon head in profile: rounded skull and snout, open jaw with bright froth pouring out, ' +
    'swept-back horns and fins in c2, trailing barbels, and a glowing eye, outlined with the theme ink.',
  params: {
    /** How far the jaw hangs open, 0 to 1. */
    open: 0.7,
    /** Pulse of the froth pouring from the mouth, 0 to 1. */
    froth: 0.5,
    /** Extra glow inside the eye and mouth on soft themes, 0 to 1. */
    bloom: 0.5,
  },
  glsl: `${SEG}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float pulse = 0.5 + 0.5 * sin(6.2831853 * (U * 2.0) + PLAY * 6.2831853);
  float froth = clamp(p_froth, 0.0, 1.0) * (0.55 + 0.45 * pulse);
  float jaw = 0.34 * open;

  // Trailing barbels from the cheek and upper lip.
  float dW1 = min(sdSegW(q, vec2(0.34, 0.16), vec2(0.02, 0.40), 0.055, 0.030),
                  sdSegW(q, vec2(0.02, 0.40), vec2(-0.80, 0.50), 0.030, 0.012));
  float dW2 = min(sdSegW(q, vec2(0.30, -0.10), vec2(-0.10, -0.36), 0.052, 0.028),
                  sdSegW(q, vec2(-0.10, -0.36), vec2(-0.86, -0.50), 0.028, 0.012));
  float dWhisk = min(dW1, dW2);

  // Swept-back horns and back fins.
  float dHorn = min(
    min(sdSegW(q, vec2(-0.14, 0.34), vec2(-0.92, 0.86), 0.150, 0.028),
        sdSegW(q, vec2(-0.30, 0.24), vec2(-0.98, 0.44), 0.120, 0.026)),
    min(sdSegW(q, vec2(-0.40, 0.06), vec2(-0.90, -0.08), 0.095, 0.022),
        sdSegW(q, vec2(-0.38, -0.14), vec2(-0.80, -0.36), 0.085, 0.022)));

  // Froth and droplets pouring from the mouth.
  float dMouth = sdSegW(q, vec2(0.10, -0.02), vec2(0.82, -0.16 - 2.0 * jaw), 0.185, 0.055);
  float dDrop = min(length(q - vec2(0.92, -0.40 - 1.8 * jaw)) - 0.055,
                    length(q - vec2(0.76, -0.58 - 1.6 * jaw)) - 0.040);

  // Skull, snout and lower jaw.
  float dUpper = sminW(sdSegW(q, vec2(-0.10, 0.10), vec2(0.02, 0.10), 0.42, 0.42),
                       sdSegW(q, vec2(0.06, 0.11), vec2(0.64, 0.03), 0.25, 0.12), 0.10);
  dUpper = sminW(dUpper, length(q - vec2(0.76, 0.09)) - 0.13, 0.06);
  float dJaw = sminW(sdSegW(q, vec2(-0.02, -0.16), vec2(0.50, -0.16 - 2.1 * jaw), 0.22, 0.09),
                     length(q - vec2(0.54, -0.18 - 2.1 * jaw)) - 0.095, 0.05);
  float dBody = min(dUpper, dJaw);

  // Lit eye with a brow and a dark slit pupil.
  float dEye = sdSegW(q, vec2(0.02, 0.27), vec2(0.24, 0.24), 0.085, 0.065);
  float dPupil = sdSegW(q, vec2(0.10, 0.32), vec2(0.13, 0.19), 0.028, 0.021);
  float dBrow = sdSegW(q, vec2(-0.06, 0.38), vec2(0.28, 0.35), 0.050, 0.032);

  // Layers, back to front.
  float a = fillw(dWhisk, 0.30);
  vec3 col = c2;

  float covMouth = max(fill(dMouth), fill(dDrop));
  vec3 colMouth = mix(c1, c0, 0.18 + 0.16 * froth);
  col = mix(col, colMouth, covMouth);
  a = covMouth + a * (1.0 - covMouth);

  float covHorn = fill(dHorn);
  vec3 colHorn = inked(c2, dHorn);
  col = mix(col, colHorn, covHorn);
  a = covHorn + a * (1.0 - covHorn);

  float covBrow = fillw(dBrow, 0.35);
  vec3 colBrow = inked(c2, dBrow);
  col = mix(col, colBrow, covBrow);
  a = covBrow + a * (1.0 - covBrow);

  float covBody = fill(dBody);
  float hl = smoothstep(0.12, 0.52, q.y - 0.22 * q.x);
  vec3 colBody = inked(mix(c0, c1, 0.62 * hl + 0.10), dBody);
  col = mix(col, colBody, covBody);
  a = covBody + a * (1.0 - covBody);

  float covEye = fillw(dEye, 0.35);
  vec3 colEye = mix(c2, c1, 0.25 - 0.15 * clamp(p_bloom, 0.0, 1.0));
  col = mix(col, inked(colEye, dEye), covEye);
  a = covEye + a * (1.0 - covEye);

  float covPupil = fillw(dPupil, 0.30);
  col = mix(col, mix(c0, INK, 0.78), covPupil);

  // Soft inner glow in the froth on soft themes (never a colour of its own).
  if (EDGE > 0.2) {
    a = max(a, covMouth * 0.92);
  }
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
