import { defineShape } from '../core/define.ts';

// Three passes share the same aperture. The droplets stay put on the glass while
// the vapour moves behind them and bunches against the retreating wet edge.
export const cursorMist = defineShape({
  name: 'cursor-mist',
  about: 'A seeded mist film, condensation and wet lip around a pointer-centred rectangular opening.',
  params: { layer: 0, width: 1.55, ridge: 0.095, grain: 3.2, beads: 8, seed: 0, progress: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 metric = vec2(ASPECT, 1.0);
  vec2 pos = (uv - ANCHOR) * metric;
  vec2 glass = uv * metric;
  vec2 farSide = (vec2(1.0) + abs(ANCHOR)) * metric;
  float t = p_progress;
  vec2 ratio = vec2(p_width, 1.0);
  float shortAxis = min(farSide.x / ratio.x, farSide.y);
  vec2 halfBox = ratio * shortAxis * t;
  halfBox += (farSide - ratio * shortAxis + vec2(0.095)) * smoothstep(0.38, 1.0, t);
  vec2 q = abs(pos) - halfBox;
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
  float activeEdge = smoothstep(0.0, 0.045, t);
  float outside = mix(1.0, fillw(-d, 0.08), activeEdge);
  if (p_layer < 0.5) {
    vec2 st = glass * p_grain + vec2(p_seed, p_drift);
    float fold = fbm(st * vec2(0.42, 0.7) + vec2(p_drift, 0.0));
    float plume = fbm(st * vec2(0.71, 1.27) + vec2(fold * 1.8, -p_drift));
    float vapour = smoothstep(0.13, 0.84, 0.58 * fold + 0.42 * plume);
    if (EDGE < 0.2) vapour = floor(vapour * 5.0 + 0.5) / 5.0;
    vec3 body = mix(c1, c0, smoothstep(0.05, 0.68, vapour));
    body = mix(body, c2, 0.12 + 0.66 * smoothstep(0.39, 0.91, vapour));
    return vec4(body, outside * (0.54 + 0.46 * vapour));
  }
  if (p_layer < 1.5) {
    vec2 grid = mat2(0.932, 0.362, -0.362, 0.932) * glass * p_beads + vec2(p_seed);
    grid.x += 0.5 * floor(grid.y);
    vec2 cell = floor(grid);
    float r = hash21(cell);
    vec2 centre = vec2(hash21(cell + 4.1), hash21(cell - 3.7));
    vec2 bead = fract(grid) - (0.23 + 0.54 * centre);
    bead = mat2(0.932, -0.362, 0.362, 0.932) * bead;
    bead.y *= 0.76 + 0.22 * r;
    float radius = 0.035 + 0.16 * r * r;
    float drop = (length(bead) - radius) / p_beads;
    float shine = fillw((length(bead - vec2(-0.31, 0.32) * radius) - radius * 0.36) / p_beads, 0.007);
    vec3 dew = mix(c1, c0, smoothstep(-radius, radius, -bead.y));
    dew = mix(dew, c2, max(shine, 0.7 * smoothstep(0.53, 0.95, -bead.y / radius)));
    return vec4(dew, outside * fillw(drop, 0.013) * (0.48 + 0.52 * r));
  }
  float curl = vnoise(glass * vec2(17.0, 14.0) + vec2(p_seed, p_drift));
  float bank = p_ridge * (0.48 + 0.94 * curl);
  float lip = stroke(d - 0.08 * bank, 0.14 * bank) * smoothstep(0.24, 0.74, curl);
  float foam = halo(max(d, 0.0), bank * 1.45) * outside;
  vec3 wet = mix(c0, c1, curl);
  return vec4(mix(wet, c2, lip), activeEdge * max(0.78 * foam, lip));
}`,
});
