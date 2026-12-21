import { defineShape } from '../core/define.ts';

/** Project one conductor around the cable axis. Split at its two silhouettes so
 * that the front of each turn covers the other conductors, never its own rim. */
export const laidWire = defineShape({
  name: 'laid-wire',
  about: 'One round wire on the near or far side of a rotating three-strand cable.',
  params: { phase: 0, turns: 2.5, nearSide: 0, gauge: 0.3, span: 0.8, aspectRatio: 4, polish: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / p_span;
  float a = x * 3.14159265 * p_turns + p_phase;
  float depth = cos(a);
  float orbit = 0.405 - 0.12 * smoothstep(0.82, 1.0, abs(x));
  float slope = orbit * depth * 3.14159265 * p_turns / (p_span * p_aspectRatio);
  // Limit foreshortening when a very short cable is wound tightly.
  float projected = min(sqrt(1.0 + slope * slope), 1.65);
  float across = (uv.y - orbit * sin(a)) / (p_gauge * projected);
  float d = max((abs(across) - 1.0) * p_gauge, (abs(x) - 1.0) * p_aspectRatio);
  float side = 1.0 - abs(step(0.0, depth) - p_nearSide);
  float roundness = sqrt(max(0.0, 1.0 - across * across));
  float lit = 0.2 + 0.62 * roundness + 0.16 * across;
  float stripe = 1.0 - smoothstep(0.04, 0.27, abs(across - 0.41));
  float rim = 1.0 - smoothstep(0.0, 0.14, abs(across + 0.74));
  float catchLight = 0.3 + 0.7 * smoothstep(-0.1, 0.86, depth);
  vec3 metal = mix(c0 * lit, c1, p_polish * (stripe * catchLight + 0.28 * rim));
  metal *= (0.68 + 0.32 * depth) * (1.0 - 0.34 * smoothstep(0.85, 0.96, abs(x)));
  return vec4(inked(metal, d), side * fillw(d, p_gauge));
}`,
});

export const wireFerrules = defineShape({
  name: 'wire-ferrules',
  about: 'Two crimped cable sleeves with a rolled lip and a rotating row of flutes.',
  params: { span: 0.8, phase: 0, aspectRatio: 4, polish: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float start = p_span - 0.055;
  float width = 0.97 - start;
  float along = (abs(uv.x) - start) / width;
  float y = abs(uv.y);
  float lip = 1.0 - smoothstep(0.14, 0.2, along);
  float neck = smoothstep(0.71, 0.77, along);
  float radius = 0.68 + lip * 0.12 - neck * 0.28;
  float dx = (abs(along - 0.5) - 0.5) * width * p_aspectRatio;
  float d = max(max(dx, y - radius), (dx + y - radius + 0.09) * 0.707);
  float t = clamp(uv.y / radius, -1.0, 1.0);
  float flute = cos(10.0 * (asin(t) - p_phase));
  float band = smoothstep(0.21, 0.25, along) * (1.0 - smoothstep(0.55, 0.60, along));
  float seam = smoothstep(0.025, 0.053, abs(along - 0.63));
  vec3 base = mix(c0, c1, max(lip, neck));
  base *= (0.82 - 0.46 * t * t + 0.12 * t) * (0.85 + 0.15 * flute * band);
  float shine = 1.0 - smoothstep(0.04, 0.24, abs(t - 0.36));
  vec3 metal = mix(base, c2, shine * p_polish) * (0.42 + 0.58 * seam);
  return vec4(inked(metal, d), fillw(d, 0.35));
}`,
});
