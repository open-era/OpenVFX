// A theatre mask seen from the front, for the swap of one mask for another.
import { defineShape } from '../core/define.ts';

/**
 * A stage mask: an oval face that narrows to the chin, a rim in c2, slanted eyes, brows, a long nose and a mouth.
 * The face shades from c0 at the brow to c1 at the chin; the features are a dark shade of c1. The numbers set its
 * character, so one shape gives a leering mask, a sly one, a gloating one and a brute.
 */
export const stageMask = defineShape({
  name: 'stage-mask',
  about: 'A front-on theatre mask: c0 the face, c1 its shading and features, c2 the rim and the sheen. brow tilts the brows (up and fierce at 1), eye narrows the eye slits, nose lengthens the nose, grin curves the mouth (a frown below 0).',
  params: { brow: 0.4, eye: 0.5, nose: 0.6, grin: 0.5 },
  glsl: `vec2 segd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return vec2(length(pa - ba * t), t);
}

vec4 shape(vec2 uv) {
  // The face: an oval that narrows towards the chin.
  float lower = max(-uv.y, 0.0);
  vec2 e = vec2(uv.x / (0.62 - 0.16 * lower), uv.y / 0.86);
  float d = (length(e) - 1.0) * 0.55;
  vec3 face = mix(c0, c1, (1.0 - smoothstep(-0.95, 0.35, uv.y)) * 0.55);
  // A forehead sheen in the rim colour.
  float sheen = exp(-dot((uv - vec2(-0.12, 0.5)) * vec2(2.2, 4.0), (uv - vec2(-0.12, 0.5)) * vec2(2.2, 4.0)));
  face = mix(face, c2, 0.3 * sheen);
  vec3 dark = c1 * 0.22;
  float ax = abs(uv.x);
  // Eyes: slits that slant down towards the nose when the brow is fierce.
  vec2 eq = vec2(ax - 0.27, uv.y - 0.14);
  float slant = p_brow * 0.5;
  eq = vec2(eq.x * cos(slant) - eq.y * sin(slant), eq.x * sin(slant) + eq.y * cos(slant));
  float eyeH = 0.15 * (1.0 - 0.78 * p_eye) + 0.02;
  float eyeD = (length(eq / vec2(0.17, eyeH)) - 1.0) * eyeH;
  // Brows: from the nose out to the temple, the outer end higher when fierce.
  vec2 bs = segd(vec2(ax, uv.y), vec2(0.08, 0.40 - 0.13 * p_brow), vec2(0.45, 0.40 + 0.13 * p_brow));
  float browD = bs.x - (0.05 - 0.015 * bs.y);
  // Nose: a ridge running down from between the eyes, thinning to its tip.
  vec2 ns = segd(uv, vec2(0.0, 0.24), vec2(0.04, -0.06 - 0.34 * p_nose));
  float noseD = ns.x - (0.085 - 0.04 * ns.y);
  // Mouth: a curve that turns up into a grin, or down into a frown.
  float k = p_grin * 1.5;
  float mouthY = -0.56 + k * (uv.x * uv.x - 0.04);
  float slope = sqrt(1.0 + 4.0 * k * k * uv.x * uv.x);
  float mouthD = abs(uv.y - mouthY) / slope - (0.03 + 0.02 * abs(p_grin));
  mouthD = max(mouthD, ax - 0.36);
  float rimD = abs(d + 0.07) - 0.018;
  vec3 col = face;
  col = mix(col, mix(face, c1, 0.55), fillw(noseD, 0.25));
  col = mix(col, c2, fillw(rimD, 0.12) * 0.9);
  col = mix(col, dark, fillw(eyeD, 0.2));
  col = mix(col, dark, fillw(browD, 0.2));
  col = mix(col, dark, fillw(mouthD, 0.2));
  return vec4(inked(col, d), fill(d));
}`,
});
