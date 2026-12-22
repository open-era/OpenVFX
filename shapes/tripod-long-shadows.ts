import { defineShape } from '../core/define.ts';

/**
 * The long cast shadows of an unfolding tripod on the ground: three legs' shadows fan from the feet of the stand
 * to a single far projected tip, joined by the hub column's shadow, with a penumbra that widens toward the tip.
 * All coordinates and inputs are normalised to the quad half-size, so the quad scales with the play cleanly.
 */
export const tripodCast = defineShape({
  name: 'tripod-cast',
  about: 'Long ground shadows of an unfolding tripod: three leg bands converging on a far tip, a hub shadow and a soft penumbra.',
  params: {
    hubX: 0, hubY: 0, dirX: 1, dirY: 0, reach: 1, foot: 0, az: 0,
    wHub: 0.08, wLeg: 0.05, wFoot: 0.07, wTip: 0.08, soft: 0.06,
  },
  glsl: `float castTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  vec2 hub = vec2(p_hubX, p_hubY);
  vec2 dir = vec2(p_dirX, p_dirY);
  float reach = max(p_reach, 0.0);
  vec2 tip = hub + dir * reach;
  vec2 f0 = hub + p_foot * vec2(cos(p_az), sin(p_az));
  vec2 f1 = hub + p_foot * vec2(cos(p_az + 2.0943951), sin(p_az + 2.0943951));
  vec2 f2 = hub + p_foot * vec2(cos(p_az + 4.1887902), sin(p_az + 4.1887902));
  // Hub column shadow runs from the base to the projected crown at the far tip; each leg's shadow runs from its
  // planted foot to the same projected tip, so the three bands fan wider as the feet spread.
  float d = castTaper(uv, hub, tip, p_wHub, p_wTip * 0.78);
  d = min(d, castTaper(uv, f0, tip, p_wFoot, p_wLeg));
  d = min(d, castTaper(uv, f1, tip, p_wFoot, p_wLeg));
  d = min(d, castTaper(uv, f2, tip, p_wFoot, p_wLeg));
  // The projected crown and the foot of the column.
  d = min(d, length(uv - tip) - p_wTip * 1.12);
  d = min(d, length(uv - hub) - p_wHub * 1.02);
  float along = clamp(dot(uv - hub, dir) / max(reach, 1e-4), 0.0, 1.0);
  float soft = max(p_soft * (0.55 + 1.0 * along), 1e-4);
  // The bands are small inside a large quad, so scale the edge softness to the band's own size.
  float sW = clamp(p_wHub * 2.4, 0.16, 0.6);
  float outer = fillw(d - soft, sW);
  float core = fillw(d, sW * 0.8);
  float f = clamp(d / soft, 0.0, 1.0);
  // Flat styles draw a crisp two-tone fringe; soft styles blend the roles through the penumbra.
  float band = EDGE < 0.2 ? step(0.24, f) : smoothstep(0.02, 0.42, f);
  vec3 fringe = mix(c1, c2, band);
  vec3 rgb = mix(fringe, c0, core);
  return vec4(rgb, outer);
}`,
});

/**
 * The painted two-dimensional projection of the unfolded tripod, used by flat hosts in place of the solid meshes:
 * three splayed legs with clamp collars and foot pads, and the column hub with its crown head. The legs and hub
 * are painted with the same roles as the solids (primary body, secondary hub and collars, accent rim sheen).
 */
export const tripodPainted = defineShape({
  name: 'tripod-painted',
  about: 'The flat projection of an unfolding three-legged tripod: splayed legs with foot pads, clamp collars and a crowned hub.',
  params: { hubY: 0.6, foot: 0.2, az: 0, topY: 0.9, botY: 0.2, legW: 0.03, footR: 0.045, crownW: 0.07 },
  glsl: `float rigCap(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float rigBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 hub = vec2(0.0, p_hubY);
  float wTop = max(p_legW * 0.72, 1e-3);
  float wFoot = max(p_legW * 1.12, 1e-3);
  vec2 f0 = p_foot * vec2(cos(p_az), sin(p_az));
  vec2 f1 = p_foot * vec2(cos(p_az + 2.0943951), sin(p_az + 2.0943951));
  vec2 f2 = p_foot * vec2(cos(p_az + 4.1887902), sin(p_az + 4.1887902));
  float dLeg = min(rigCap(uv, hub, f0, wTop, wFoot), min(rigCap(uv, hub, f1, wTop, wFoot), rigCap(uv, hub, f2, wTop, wFoot)));
  float dPad = min(length(uv - f0) - p_footR, min(length(uv - f1) - p_footR, length(uv - f2) - p_footR));
  float midY = (p_topY + p_botY) * 0.5;
  float halfH = max((p_topY - p_botY) * 0.5, 1e-4);
  float dCol = rigBox(uv - vec2(0.0, midY), vec2(max(p_legW * 1.35, 1e-3), halfH)) - 0.018;
  float dCrown = rigBox(uv - vec2(0.0, p_topY - p_crownW * 0.6), vec2(p_crownW, max(p_crownW * 0.62, 1e-3))) - 0.014;
  vec2 k0 = mix(hub, f0, 0.56), k1 = mix(hub, f1, 0.56), k2 = mix(hub, f2, 0.56);
  float dClamp = min(length(uv - k0), min(length(uv - k1), length(uv - k2))) - max(p_legW * 1.5, 1e-3);
  float dBody = min(dLeg, dPad);
  float dHub = min(dCol, dCrown);
  float dAll = min(min(dBody, dHub), dClamp);
  float covBody = fillw(dBody, 0.15);
  float covHub = fillw(dHub, 0.16);
  float covClamp = fillw(dClamp, 0.15);
  float cover = max(max(covBody, covHub), covClamp);
  float lowY = min(f0.y, min(f1.y, f2.y));
  float along = clamp((uv.y - lowY) / max(p_topY - lowY, 1e-3), 0.0, 1.0);
  vec3 legCol = mix(c0, c2, along * 0.62);
  vec3 hubCol = mix(c1, c2, smoothstep(p_topY - p_crownW * 1.2, p_topY - p_crownW * 0.35, uv.y) * 0.78);
  vec3 col = mix(legCol, hubCol, clamp(max(covHub, covClamp), 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.09 / max(p_legW, 0.01));
  return vec4(inked(col, inkD), cover);
}`,
});
