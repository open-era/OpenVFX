import { defineShape } from '../core/index.ts';

/**
 * Scattered light in dusty air along a laser ray. Drawn as a quad whose local x runs from the emitter (uv.x -1)
 * to the tip (uv.x +1) and whose local y is the haze thickness. Soft themes get a smooth glow; flat themes get
 * nested solid wedges so no see-through band shows over the scene.
 */
export const beamScatter = defineShape({
  name: 'laser-dust-scatter',
  about: 'A soft wedge of scattered laser light in dusty air, hot along the core and fading out toward the sides.',
  params: { haze: 0.55, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float side = abs(uv.y);
  float taper = 1.0 - smoothstep(0.8, 1.0, t);
  float w = (0.2 + 0.8 * t) * max(0.05, taper) * p_spread;
  if (EDGE < 0.2) {
    // Keep the solid wedges inside the quad: inset both ends so no straight cut shows at the quad border.
    float flatEnd = max((0.05 - t) * 3.2, (t - 0.97) * 3.2);
    float fw = w * 0.52;
    float inner = max(side - 0.34 * fw, flatEnd);
    float mid = max(side - 0.62 * fw, flatEnd);
    float outer = max(side - 0.92 * fw, flatEnd);
    if (side < 0.34 * fw) return vec4(mix(c2, c0, 0.25), fillw(inner, 0.14));
    if (side < 0.62 * fw) return vec4(mix(c0, c2, 0.2), fillw(mid, 0.14));
    return vec4(mix(c1, c0, 0.35), fillw(outer, 0.14));
  }
  float d = side / max(0.001, w);
  float body = pow(clamp(1.0 - d, 0.0, 1.0), 2.1);
  float core = exp(-pow(d / 0.22, 2.0));
  float along = smoothstep(0.04, 0.26, t) * (1.0 - 0.5 * t) * (1.0 - smoothstep(0.8, 0.96, t));
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.75, 1.0 - d));
  col = mix(col, c2, clamp(core, 0.0, 1.0));
  return vec4(col, body * along * (0.55 + 0.45 * core) * p_haze);
}`,
});
