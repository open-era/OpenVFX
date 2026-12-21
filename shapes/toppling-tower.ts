import { defineShape } from '../core/define.ts';

/**
 * The toppling stone tower in 2D, the fallback drawn by hosts that paint shapes but not solid meshes.
 * The quad's +y axis runs along the tower from the foot at uv.y = -1 to the spire tip at uv.y = +1, and uv.x
 * spans the same half-height across, so the tower is centred on the quad's middle. `shaft` is the share of the
 * height taken by the masonry shaft, `crack` climbs a split up the wall, `crumble` breaks the stone into chips.
 */
export const topplingTower = defineShape({
  name: 'toppling-tower',
  about: 'A coursed stone tower with a battered foot, an arched opening, a cornice and a pointed slate spire, tilting and breaking apart.',
  params: { shaft: 0.75, crack: 0, crumble: 0 },
  glsl: `float slab(vec2 q, vec2 halfSize) {
  vec2 d = abs(q) - halfSize;
  return min(max(d.x, d.y), 0.0) + length(max(d, vec2(0.0)));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float s = uv.y;
  float top = -1.0 + 2.0 * p_shaft;
  float w = 0.44 * p_shaft;
  float coneR = 0.22 * (1.0 - s);
  float dShaft = slab(vec2(x, s - 0.5 * (top - 1.0)), vec2(w, 0.5 * (top + 1.0)));
  float dCone = max(abs(x) - coneR, max(-1.0 - s, s - 1.0));
  float d = min(dShaft, dCone);

  // Coursed masonry on the shaft with staggered joints and a little stone grain.
  float rowF = (s + 1.0) * 15.0;
  float row = floor(rowF);
  float grain = vnoise(vec2(x * 17.0, s * 23.0) + SEED * 11.0);
  float courseJoint = 1.0 - smoothstep(0.03, 0.085, abs(fract(rowF) - 0.5));
  float sideJoint = abs(fract((x / max(w, 0.01)) * 2.6 + 0.5 * mod(row, 2.0)) - 0.5);
  float upright = (1.0 - smoothstep(0.03, 0.075, sideJoint)) * step(abs(x), w);
  float side = clamp(x / max(w, 0.01), -1.0, 1.0);
  float lit = clamp(0.6 - 0.3 * side + 0.1 * (grain - 0.5), 0.0, 1.0);
  vec3 stone = mix(c1, c0, lit);
  stone = mix(stone, c1 * 0.72, max(courseJoint, upright) * 0.72);

  // A lancet opening partway up the shaft.
  vec2 a = vec2(x, s - (top - 0.3));
  float lancet = max(length(vec2(a.x, max(a.y, 0.0))) - 0.082 * w / 0.33, -0.17 - a.y);
  stone = mix(stone, c1 * 0.4, fillw(lancet, 0.06));
  float cornice = slab(vec2(x, s - (top - 0.04)), vec2(w * 1.18, 0.04));
  stone = mix(stone, mix(c1, c2, 0.6), fillw(cornice, 0.07));

  // Slate spire with a bright ridge.
  float slate = vnoise(vec2(x * 21.0, s * 15.0) + 3.0);
  vec3 roof = mix(mix(c1, c2, 0.32), c2, clamp(0.34 - 0.35 * x / max(coneR, 0.02) + 0.2 * (slate - 0.5), 0.0, 1.0));
  roof = mix(roof, c0, 0.34 * fillw(abs(x) - 0.03, 0.09));
  vec3 col = mix(roof, stone, fillw(dShaft, 0.04));

  // A crack climbing from the foot through the masonry as the base gives way.
  float crackX = (0.15 * sin(s * 13.0 + 1.2) + 0.075 * sin(s * 31.0)) * w / 0.33;
  float crackY = -1.0 + 2.0 * p_crack;
  float crack = max(abs(x - crackX) - 0.02 * (w / 0.33), s - crackY);
  col = mix(col, c1 * 0.3, fillw(crack, 0.045) * step(0.02, p_crack));

  // The stone breaks into chips as it meets the ground.
  float n = fbm(vec2(x * 2.4 + 3.0, s * 2.4 + 1.0) + SEED * 5.0);
  float thr = 1.06 - p_crumble * 1.42;
  float live = step(n, thr);
  float ember = (1.0 - smoothstep(0.0, 0.1, thr - n)) * step(0.04, p_crumble);
  col = mix(col, c2, ember * 0.82);
  float edge = max(d, (n - thr) * 0.7);
  return vec4(inked(col, edge * 1.4), fillw(d, 0.12) * live);
}`,
});
