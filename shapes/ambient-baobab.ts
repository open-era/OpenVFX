// A baobab seen from the side: a fat bottle trunk and a flat crown of bare branches. Used by ambient.madagascar.
import { defineShape } from '../core/define.ts';

/**
 * One baobab standing on the bottom edge of its quad. The trunk swells low and narrows toward the top, where a few
 * branches fan out to flat pads of leaves. `lit` is how much of the evening sun the tree has caught, 0 to 1: the sun
 * stands to the left, so the left side of the trunk warms first. c0 is the sunlit trunk, c1 the trunk in shade and c2
 * the crown. The ink outline of flat themes follows the whole tree.
 */
export const baobab = defineShape({
  name: 'baobab',
  about: 'A bottle-trunked baobab with a flat crown, standing on the bottom of its quad: c0 sunlit trunk, c1 shaded trunk, c2 crown. lit warms it from the left.',
  params: { lit: 0.5, bulge: 1, crown: 1, width: 1 },
  glsl: `float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x / p_width, uv.y);
  float ty = clamp((p.y + 1.0) / 1.1, 0.0, 1.0);
  float w = 0.08 + (0.12 + 0.2 * p_bulge) * exp(-pow(abs((ty - 0.3) / 0.34), 2.0));
  float dTrunk = max(abs(p.x) - w, max(-0.9 - p.y, p.y - 0.12));
  float dBranch = 10.0;
  float dCrown = 10.0;
  for (int k = 0; k < 5; k++) {
    float s = float(k) - 2.0;
    vec2 pad = vec2(s * 0.3 * p_crown, 0.5 + 0.14 * (1.0 - abs(s) * 0.5));
    dBranch = min(dBranch, segDist(p, vec2(s * 0.05, 0.08), pad + vec2(0.0, -0.04)) - 0.04);
    vec2 q = (p - pad) / vec2(0.3 * p_crown, 0.17);
    dCrown = min(dCrown, (length(q) - 1.0) * 0.17);
  }
  float dWood = min(dTrunk, dBranch);
  float d = min(dWood, dCrown);
  // The left of the trunk faces the sun and warms first; the right stays in shade.
  float face = clamp(0.55 - p.x / max(w, 0.05) * 0.45, 0.0, 1.0);
  vec3 wood = mix(c1, c0, p_lit * face);
  // A thin rim of light on the sunward edge.
  float rim = (1.0 - smoothstep(0.0, 0.1, p.x + w)) * p_lit;
  wood = mix(wood, c0, rim);
  vec3 rgb = mix(wood, c2, step(dCrown, dWood));
  // Darken the crown a little on its right, away from the sun.
  rgb *= 1.0 - 0.18 * step(dCrown, dWood) * (1.0 - p_lit * clamp(0.6 - p.x, 0.0, 1.0));
  return vec4(inked(rgb, d), fill(d));
}`,
});
