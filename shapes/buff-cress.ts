// A single cress leaf with an oily shine: the garnish of buff.dining-out.
import { defineShape } from '../core/define.ts';

/**
 * A small three-lobed cress leaf on a short stalk, drawn upright: stalk at the bottom, the big lobe at the top, two
 * smaller lobes at its sides, with veins. `light` (radians) says where on the big lobe the oily shine sits and `glint`
 * (0..1) how strong it is: c2 laid over the leaf as a bright patch with a harder core. c0 is the leaf, c1 its veins and
 * shaded underside, c2 the shine. Place the quad's centre a little above the stalk's foot.
 */
export const cressLeaf = defineShape({
  name: 'cress-leaf',
  about: 'A three-lobed cress leaf on a stalk, with veins and a movable oily shine.',
  params: { light: 0.8, glint: 0.6, curl: 0, bloom: 1 },
  glsl: `float cressSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
float cressSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // A slight bend of the whole leaf sideways, so it can sit curled.
  p.x -= p_curl * 0.25 * (p.y + 0.8) * (p.y + 0.8);
  vec2 top = vec2(0.0, 0.34);
  float big = length(p - top) - 0.4;
  float left = length(p - vec2(-0.4, -0.04)) - 0.27;
  float right = length(p - vec2(0.4, -0.04)) - 0.27;
  float blade = cressSmin(big, cressSmin(left, right, 0.1), 0.1);
  float stalk = cressSeg(p, vec2(0.0, -0.85), vec2(0.0, -0.15)) - 0.05;
  float d = min(blade, stalk);

  // Veins: down the middle and out into the side lobes.
  float vein = min(cressSeg(p, vec2(0.0, -0.1), vec2(0.0, 0.6)),
                   min(cressSeg(p, vec2(0.0, -0.02), vec2(-0.4, -0.04)), cressSeg(p, vec2(0.0, -0.02), vec2(0.4, -0.04))));
  float vw = max(0.028, PIXEL * 0.8);
  float line = fillw(vein - vw, 0.03);

  vec3 leaf = mix(c0, c1, 0.6 * (1.0 - smoothstep(-0.5, 0.35, p.y)));
  leaf = mix(leaf, mix(c1, INK, 0.3), line * 0.8);

  // The oily shine: a bright patch on the big lobe with a hard small core, and a thin rim of it on the edge.
  vec2 spot = top + 0.2 * vec2(cos(p_light), sin(p_light));
  float sd = length(p - spot);
  float spotA = fillw(sd - 0.2, 0.2);
  float core = fillw(sd - 0.08, 0.1);
  float rim = fillw(abs(blade + 0.04) - 0.03, 0.05) * smoothstep(0.1, 0.5, dot(normalize(p - top + vec2(1e-4)), vec2(cos(p_light), sin(p_light))));
  float shine = clamp(max(spotA * 0.7, max(core, rim * 0.8)) * p_glint, 0.0, 1.0);
  leaf = mix(leaf, c2, shine);

  float a = max(fill(d), EDGE * 0.35 * p_bloom * halo(max(d, 0.0), 0.12));
  return vec4(inked(leaf, d), a);
}`,
});
