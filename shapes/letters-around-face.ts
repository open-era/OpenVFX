import { defineShape } from '../core/define.ts';

/**
 * A calm head-and-shoulders bust: rounded hair framing a softly lit face with two eyes, brows and a small smile.
 * c0 is the lit skin, c1 the hair and garment, c2 the eyes, brows, lips and cheek warmth. `blink` closes the lids and
 * `glance` slides the pupils sideways; `rim` brightens the crown and shoulders.
 */
export const faceBust = defineShape({
  name: 'letters-face-bust',
  about: 'A calm head-and-shoulders bust with rounded hair, two eyes that can blink and glance, brows and a small smile.',
  params: { blink: 0, glance: 0, rim: 0.55 },
  glsl: `float ell(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  // crown, side locks and a soft fringe over the forehead
  float crown = ell(uv, vec2(0.0, 0.18), vec2(0.36, 0.35));
  float lock = ell(q, vec2(0.335, 0.05), vec2(0.125, 0.27));
  float fringe = 0.225 - 0.35 * uv.x * uv.x + 0.04 * q.x;
  float hair = min(max(crown, fringe - uv.y), lock);
  // tapered head, neck and shoulders in a plain garment
  float jaw = 1.0 + 0.28 * max(0.0, -0.02 - uv.y);
  float head = (length(vec2(uv.x * jaw, uv.y - 0.09) / vec2(0.27, 0.335)) - 1.0) * 0.27;
  float neck = max(abs(uv.x) - 0.11, max(uv.y + 0.15, -0.44 - uv.y));
  float bust = ell(uv, vec2(0.0, -0.56), vec2(0.48, 0.155));
  float silhouette = min(min(head, hair), min(neck, bust));

  vec3 skin = mix(c0, c2, 0.07 + 0.20 * smoothstep(0.05, 0.30, q.x - 0.30 * uv.y));
  vec3 hairCol = mix(c1, c0, 0.18 + 0.20 * smoothstep(0.02, 0.40, uv.y) * smoothstep(-0.32, 0.20, uv.x));
  vec3 cloth = mix(c2 * 0.58, c1, 0.30 * smoothstep(0.10, 0.55, q.x));
  vec3 col = mix(hairCol, cloth, fillw(bust, 0.12));
  col = mix(col, mix(skin, c1, 0.22 * (1.0 - smoothstep(-0.40, -0.18, uv.y))), fillw(neck, 0.08));
  col = mix(col, hairCol, fillw(hair, 0.15));
  col = mix(col, skin, fillw(head, 0.20));

  // face: eyes that blink and glance, soft lids, brows, cheek blush and a small smile
  vec2 eye = q - vec2(0.105, 0.085);
  float lidY = 0.030 - 2.4 * eye.x * eye.x - p_blink * 0.068;
  float open = eye.y - lidY;
  float eyeD = max((length(eye / vec2(0.050, 0.056)) - 1.0) * 0.050, open);
  float irisD = max((length((eye - vec2(p_glance, -0.002)) / vec2(0.028, 0.036)) - 1.0) * 0.028, open);
  float glint = length(eye - vec2(p_glance - 0.014, 0.016)) - 0.011;
  float lid = max(abs(eye.y - lidY) - 0.0075, abs(eye.x) - 0.052);
  float browY = 0.166 - 0.18 * eye.x + 0.9 * eye.x * eye.x;
  float brow = max(abs(q.y - browY) - 0.0085, abs(eye.x) - 0.056);
  float smile = max(abs(uv.y - (-0.085 + 2.0 * uv.x * uv.x)) - 0.0085, q.x - 0.058);
  float blush = ell(q, vec2(0.155, -0.045), vec2(0.042, 0.024));
  col = mix(col, c2, 0.36 * fillw(blush, 0.05));
  col = mix(col, mix(c2, c1, 0.25), fillw(eyeD, 0.06));
  col = mix(col, c2, fillw(irisD, 0.045));
  col = mix(col, c0, fillw(glint, 0.025));
  col = mix(col, c2, fillw(lid, 0.03));
  col = mix(col, c1, fillw(brow, 0.03));
  col = mix(col, c2, fillw(smile, 0.03));
  // soft rim light just inside the outline, stronger on the crown
  col += c0 * p_rim * 0.22 * smoothstep(-0.035, 0.0, silhouette) * (0.35 + 0.65 * smoothstep(-0.25, 0.45, uv.y));
  return vec4(inked(col, silhouette * 1.6), fillw(silhouette, 0.12));
}`,
});
