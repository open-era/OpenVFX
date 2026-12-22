import { defineShape } from '../core/define.ts';

/**
 * The cast shadow of the hanging basket on the floor: a woven oval body, a braided arched handle loop
 * standing out of it and the thin cord shadow trailing beyond. c0 is the umbra, c1 the penumbra and wicker
 * highlight, c2 the braided handle band. p_skew shears the handle loop with the swing.
 */
export const basketCast = defineShape({
  name: 'basket-cast',
  about: 'A woven basket shadow with a braided handle loop and cord trail, feathered or two-tone by theme.',
  params: { soft: 0.45, weave: 0.75, dense: 0.72, skew: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float softTheme = smoothstep(0.2, 0.21, EDGE);

  // The swung handle loop is sheared sideways with the pendulum.
  vec2 qr = (vec2(q.x + p_skew * q.y, q.y) - vec2(0.04, 0.0)) / vec2(0.46, 0.42);
  float ell = length(qr);
  float ringD = abs(ell - 1.0) * 0.42 - 0.062;

  // Body: a wide woven oval under the rim.
  vec2 qb = (q - vec2(-0.36, 0.0)) / vec2(0.36, 0.44);
  float bodyD = (length(qb) - 1.0) * 0.36;

  // Cord: a tapering capsule trailing from the far side of the loop.
  float cx = clamp(q.x, 0.48, 0.72);
  float cy = 0.035 * sin((cx - 0.48) * 7.0 + p_skew * 1.4);
  float cw = mix(0.036, 0.012, (cx - 0.48) / 0.24);
  float cordD = length(vec2(q.x - cx, q.y - cy)) - cw;

  float d = min(min(bodyD, ringD), cordD);

  // Wicker weave: two crossing diagonal families.
  float k = 3.6;
  float wa = abs(fract((q.x + q.y) * k + 0.25) - 0.5) / (k * 1.4142);
  float wb = abs(fract((q.x - q.y) * k + 0.25) - 0.5) / (k * 1.4142);
  float weaveMask = max(stroke(wa, 0.028), stroke(wb, 0.028)) * p_weave;

  float ringIn = fillw(ringD, 0.35);
  float cordIn = fillw(cordD, 0.2);
  vec3 bodyCol = mix(c0, c1, 0.7 * weaveMask);
  vec3 ringCol = mix(mix(c0, c2, 0.55), c2, 0.5 * weaveMask);
  vec3 cordCol = mix(c1, c2, 0.5);
  vec3 col = mix(bodyCol, ringCol, ringIn);
  col = mix(col, cordCol, cordIn);

  float haloR = 0.04 + 0.22 * p_soft;
  float fringe = 1.0 - smoothstep(0.0, haloR, d);
  vec3 fringeCol = mix(c0, c1, 0.38);

  if (softTheme > 0.5) {
    float core = fillw(d, 0.8);
    float dens = mix(0.62, 0.95, p_dense);
    float alpha = core * dens + (1.0 - core) * fringe * mix(0.12, 0.38, p_dense);
    vec3 outCol = mix(fringeCol, col, core);
    return vec4(outCol, clamp(alpha, 0.0, 1.0));
  }
  float coreF = fillw(d, 0.7);
  float rimF = fillw(d - haloR * 0.5, 0.6);
  vec3 flatCol = mix(mix(c0, c1, 0.5), col, coreF);
  return vec4(flatCol, rimF);
}`,
});

/**
 * A warm pool of lamplight on the floor under the hanging basket: a feathered glow in soft styles and two
 * nested opaque discs in flat ones. c0 is the cool rim, c1 the hot centre.
 */
export const basketPool = defineShape({
  name: 'basket-pool',
  about: 'A warm pool of lamplight on the floor: a feathered glow in soft styles, nested discs in flat ones.',
  params: { radius: 0.97, power: 1.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float x = clamp(1.0 - r / p_radius, 0.0, 1.0);
  vec3 col = mix(c0, c1, x * x);
  if (softTheme > 0.5) return vec4(col, 0.78 * pow(x, p_power));
  float inner = fillw(r - 0.36, 0.9);
  float outer = fillw(r - 0.62, 0.9);
  vec3 flatCol = mix(c0, mix(c0, c1, 0.24), inner);
  return vec4(flatCol, outer);
}`,
});
