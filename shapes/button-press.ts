// Shape for a snappy UI button press circle: fills cleanly with no centre-hole artifact in toon/pixel themes,
// and hollows outward cleanly at full alpha in flat themes so it never leaves a grey ghost or checkerboard.
import { defineShape } from '../core/define.ts';

/**
 * A filled button-press circle shading from c1 at its centre to c0 at its edge.
 * When `hole` is 0 it is a pure solid disc (never inking a dot at the origin). When `hole` grows past 0 in flat
 * themes, it opens cleanly from the centre and cuts out before becoming an all-ink hairline.
 */
export const pressDisc = defineShape({
  name: 'press-disc',
  about: 'A snappy filled circle that pops open and optionally hollows cleanly from the centre without centre-dot or hairline ink artifacts.',
  params: { radius: 0.72, hole: 0, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float on = step(0.012, p_radius);
  float r = length(uv);
  float hasHole = step(0.002, p_hole);
  float wall = p_radius - p_hole * hasHole;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minWall = mix(0.002, max(0.045, 1.15 * px), hasHole);
  float visible = on * step(minWall, wall);

  float dOuter = r - p_radius;
  float dRing = max(dOuter, p_hole - r);
  float d = mix(dOuter, dRing, hasHole);

  float body = fill(d) * visible;
  float border = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * 0.48 * p_bloom * halo(max(d, 0.0), 0.16) * border * visible;

  float rn = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 inner = mix(c1, c0, smoothstep(0.0, 0.48, rn));
  vec3 col = mix(inner, c2, smoothstep(0.42, 0.88, rn));
  // Keep ink outlines crisp when the circle hollows into a thinning ring instead of turning all ink.
  float inkScale = mix(1.0, max(1.0, 0.12 / max(wall * 0.5, 1e-4)), hasHole);
  col = inked(col, d * inkScale);

  float a = max(body, glowA);
  return vec4(col, a);
}`,
});
