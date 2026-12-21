import { defineShape } from '../core/define.ts';

/**
 * Rear view of the hooded travelling cloak: six gores under a short overmantle and a padded hood.
 * The drawing is one finished colour; each part of the cloak returns that same colour inside its own
 * region so the cloth can stand in several planes in space and still project to one identical picture.
 */
const CLOAK = (tail: string) => `vec4 shape(vec2 uv) {
  float drop = clamp((0.32 - uv.y) / 1.05, 0.0, 1.0);
  float x = uv.x - p_swing * drop * drop;
  float span = 0.385 + p_flare * drop * (0.54 + 0.46 * drop);
  float across = x / span;
  float wave = 18.84956 * across + 0.36 * sin(5.0 * uv.y + 2.0 * across);
  float fold = cos(wave);
  float bottom = uv.y + 0.755 + 0.037 * fold - 0.132 * across * across;
  float shoulder = uv.y - 0.49 + 1.32 * x * x;
  float cape = max(max(abs(x) - span, shoulder), -bottom);
  float groove = smoothstep(-0.98, -0.3, fold);
  float ridge = smoothstep(0.08, 0.99, cos(wave - 0.62));
  vec3 cloth = mix(c1 * 0.28, c1 * 0.72, groove);
  cloth = mix(cloth, c0 * 0.68, ridge * (0.79 - 0.24 * drop));
  cloth *= 0.76 + 0.24 * smoothstep(0.0, 0.35, drop);
  // A short overmantle overlaps the long folds and carries the braid colour across the shoulders.
  float yoke = uv.y - 0.018 - 0.96 * x * x + 0.018 * fold;
  cloth = mix(cloth, c1 * 0.2, fillw(-yoke - 0.035, 0.08));
  cloth = mix(cloth, c2 * (0.46 + 0.28 * groove + 0.21 * ridge), fillw(-yoke, 0.09));
  cloth = mix(cloth, c0, fillw(abs(yoke - 0.046) - 0.014, 0.03));
  float hem = min(bottom, (1.0 - abs(across)) * 0.65);
  float braid = fillw(abs(hem - 0.065) - 0.5 * p_trim, 0.04);
  float piping = fillw(abs(hem - 0.128) - 0.009, 0.02);
  cloth = mix(cloth, c2 * (0.57 + 0.29 * groove), max(braid, piping));
  // Padded crown, tapering point and turned-back lower lip of the hood.
  vec2 h = vec2(uv.x + 0.023 + 0.12 * (uv.y - 0.59), uv.y - 0.59);
  float crown = length(vec2(h.x * (1.02 + 0.68 * h.y), h.y * 1.1)) - 0.306;
  float point = max(abs(h.x) * 0.84 - 0.257 - 0.48 * h.y, h.y);
  float hood = min(crown, point);
  float lip = h.y + 0.23 - 1.42 * h.x * h.x + 0.21 * h.x;
  vec3 cowl = mix(c1 * 0.48, c0 * 0.78, smoothstep(-0.27, 0.16, h.y - h.x * 0.66));
  float tuck = abs(h.x + h.y * 0.24) - 0.12 - 0.36 * h.y;
  cowl *= 1.0 - 0.49 * fillw(abs(tuck) - 0.021, 0.06) * (1.0 - smoothstep(-0.09, 0.18, h.y));
  cowl = mix(cowl, c1 * 0.28, 1.0 - smoothstep(-0.06, 0.02, lip));
  cowl = mix(cowl, c2, fillw(abs(lip) - 0.027, 0.05));
  cowl = mix(cowl, c0, fillw(abs(crown + 0.047) - 0.014, 0.04) * smoothstep(-0.04, 0.12, h.y));
  cloth = mix(cloth, c1 * 0.13, fillw(hood - 0.035, 0.12));
  cloth = mix(cloth, cowl, fillw(hood, 0.10));
  float d = min(cape, hood);
  vec3 col = inked(cloth, d * 1.8);
  float cover = fillw(d, 0.09);
  // Regions of the cloak that sit forward of the long drape: hood, overmantle and hem band. Each region has
  // a margin inside the silhouette and a narrower opening in the drape behind it, so the forward pieces
  // always overlap the opening when the camera turns.
  float inset = fillw(d + 0.075, 0.05);
  float hole = fillw(d + 0.12, 0.04);
  float mHood = smoothstep(0.04, 0.11, -hood) * inset;
  float mYoke = smoothstep(-0.01, 0.06, yoke) * inset;
  float mHem = smoothstep(0.02, 0.09, bottom) * (1.0 - smoothstep(0.25, 0.32, bottom)) * inset;
  ${tail}
}`;

const PARAMS = { swing: 0, flare: 0.36, trim: 0.052 };

/** Long drape of the cloak, with holes where the forward pieces stand on their own planes. */
export const ashCloak = defineShape({
  name: 'ash-cloak',
  about: 'A hooded travelling cloak with a weighted, scalloped braid at the hem.',
  params: PARAMS,
  glsl: CLOAK(`float cut = max(smoothstep(0.16, 0.19, -hood),
                  max(smoothstep(0.11, 0.14, yoke),
                      smoothstep(0.15, 0.18, bottom) * (1.0 - smoothstep(0.20, 0.23, bottom)))) * hole;
  return vec4(col, cover * (1.0 - cut));`),
});

/** Short overmantle carried across the shoulders in front of the long folds. */
export const ashCloakYoke = defineShape({
  name: 'ash-cloak-yoke',
  about: 'The cloak’s short overmantle and shoulder braid, a layer laid over the long folds.',
  params: PARAMS,
  glsl: CLOAK('return vec4(col, cover * mYoke);'),
});

/** Hem band with its woven braid and piping, flaring out from the drape. */
export const ashCloakHem = defineShape({
  name: 'ash-cloak-hem',
  about: 'The cloak’s braided hem band and piping, a layer that flares off the lower folds.',
  params: PARAMS,
  glsl: CLOAK('return vec4(col, cover * mHem);'),
});

/** Padded hood with crown, point and turned-back lip. */
export const ashCloakHood = defineShape({
  name: 'ash-cloak-hood',
  about: 'The cloak’s padded hood with its turned-back lip, a layer raised in front of the shoulders.',
  params: PARAMS,
  glsl: CLOAK('return vec4(col, cover * mHood);'),
});
