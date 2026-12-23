// Shapes for footstep.dust: a directional curling dust plume kicked backward (-x) and a ground heel scuff smear.
// Every colour comes from c0, c1 and c2 so themes, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** Curling multi-lobe dust puff kicked backward toward -x and rising slightly as it swells. */
export const dustPlume = defineShape({
  name: 'dust-plume',
  about: 'A cohesive three-lobed dust puff kicked toward -x that curls upward, shades from c1 top to c2 underside and shrinks cleanly.',
  params: {
    /** Overall puff scale 0..1; shrink to 0 at the end so flat themes leave no ghost. */
    shrink: 1,
    /** Lobe plumpness 0.5..1.5. */
    billow: 1,
    /** Upward curl progress 0..1 over the puff's life. */
    curl: 0.35,
  },
  glsl: `float dustSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));
  float s = fract(PLAY * 19.73) * 17.0;
  float jx = (hash21(vec2(s, 1.3)) - 0.5) * 0.07;
  float jy = (hash21(vec2(s, 3.7)) - 0.5) * 0.07;

  // Keep all three lobes clustered proportionally with sc so the puff shrinks as one cohesive cloud.
  float k = clamp(p_billow, 0.45, 1.45);
  float c = clamp(p_curl, 0.0, 1.0);
  vec2 p1 = vec2(-0.18 + jx, 0.03 + 0.14 * c + jy) * sc;
  vec2 p2 = vec2(0.06 - jx * 0.5, 0.14 + 0.08 * c - jy * 0.5) * sc;
  vec2 p3 = vec2(0.22, -0.05 + 0.04 * c) * sc;

  float r1 = 0.36 * sc * (0.74 + 0.26 * k);
  float r2 = 0.28 * sc * (0.76 + 0.24 * k);
  float r3 = 0.21 * sc * (0.78 + 0.22 * k);

  float d1 = length(uv - p1) - r1;
  float d2 = length(uv - p2) - r2;
  float d3 = length(uv - p3) - r3;
  float d = dustSmin(dustSmin(d1, d2, 0.16 * sc), d3, 0.14 * sc);

  // Subtle organic cloud edge perturbation.
  float n = vnoise(uv * 4.0 + vec2(s, s * 0.6)) - 0.5;
  d += n * 0.06 * sc;

  float bodyA = fill(d);
  float softHalo = EDGE * 0.45 * halo(max(d, 0.0), 0.16 * sc);
  float a = clamp(max(bodyA, softHalo), 0.0, 1.0) * edgeFade;

  // Soft directional cloud shading: airy crest on top-left (c1/c0), grounded shade underneath (c2).
  float topLight = clamp(0.54 + uv.y * 0.95 - uv.x * 0.3 + n * 0.35, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.14, 0.72, topLight));
  col = mix(col, c1, smoothstep(0.62, 0.98, topLight) * 0.55);
  col = inked(col, d);
  return vec4(col, a);
}`,
});

/** Brief tapered ground skid/scuff smear lying flat on the floor behind the heel push-off (-x). */
export const dustScuff = defineShape({
  name: 'dust-scuff',
  about: 'A short tapered ground dust skid stretching backward along -x where a foot pushes off.',
  params: {
    /** Half-length of the skid along x in uv units. */
    length: 0.68,
    /** Half-width of the skid along y in uv units. */
    width: 0.2,
    /** Shrink factor 0..1 so flat themes close solid with no ghost. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  // Teardrop skid: fuller near the heel (+x) and tapering cleanly into a kicked dust tail toward -x.
  float L = p_length * sc;
  float t = clamp((uv.x + L) / max(2.0 * L, 1e-4), 0.0, 1.0);
  float cx = clamp(uv.x, -L * 0.72, L * 0.55);
  float w = max(p_width * sc * (0.28 + 0.72 * sqrt(t)), PIXEL * 1.15);
  float d = length(vec2(uv.x - cx, uv.y * (L / max(w, 0.02)) * 0.42)) - w;

  float bodyA = fillw(d, 0.35);
  float a = clamp(max(bodyA, EDGE * 0.45 * halo(max(d, 0.0), 0.14 * sc)), 0.0, 1.0) * edgeFade;
  vec3 col = mix(c2, c0, 0.35 + 0.65 * t);
  col = mix(col, c1, smoothstep(0.65, 1.0, t) * 0.35);
  col = inked(col, d);
  return vec4(col, a);
}`,
});
