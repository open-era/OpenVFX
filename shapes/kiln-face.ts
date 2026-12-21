import { defineShape } from '../core/define.ts';

// The three passes share their coordinates so heat stays registered to the bed joints.
export const kilnFace = defineShape({
  name: 'kiln-face',
  about: 'Staggered courses of fired clay, with advancing heat in the faces and joints.',
  params: { course: 7, bond: 2.15, gap: 0.06, grain: 0.6, salt: 1, front: 0, reach: 1, pass: 0, ash: 0, heat: 1, soak: 0.2, painted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.76);
  vec2 s = q * p_course * 0.68;
  vec2 key = vec2(p_salt, 3.7 + p_salt * 0.31);
  float grit = vnoise(s * 13.0 + key);
  float clump = vnoise(s * 3.2 + key);
  float gritEdge = (grit - 0.5) + 1.4 * (clump - 0.5);
  float row = floor(s.y + 0.5);
  float shift = 0.5 * mod(row, 2.0) + 0.04 * (hash21(key + row) - 0.5);
  vec2 cell = vec2(s.x / p_bond + shift, s.y) + 0.5;
  vec2 tile = floor(cell);
  float clay = hash21(tile + key);
  vec2 local = (fract(cell) - 0.5) * vec2(p_bond, 1.0);
  vec2 centre = (tile - vec2(shift, 0.0)) * vec2(p_bond, 1.0) / (p_course * 0.68);
  vec2 side = vec2(0.5 * p_bond, 0.5) - abs(local);
  float joint = min(side.x, side.y) - p_grain * 0.036 * gritEdge;
  joint -= 0.34 * max(0.0, 0.21 - max(side.x, side.y));
  float edge = length(q * vec2(0.95, 1.25)) + 0.05 * gritEdge;
  // Convex chamfered masonry field: the solid 3D bricks clip to this same outline, so the
  // patch silhouette stays convex and the painted face matches the relief in every view.
  float ax = abs(q.x), ay = abs(q.y);
  float boundary = max(max(ax - 0.92, 1.3333 * ay - 0.92), 0.6288 * ax + 0.7775 * ay - 0.825);
  float route = length(q) * 0.64 + 0.36 * length(centre) + (clay - 0.5) * 0.105;
  if (p_ash > 0.5) {
    // Two scales of split ash: broad winding furrows and fine tributaries.
    vec2 bent = s + 0.31 * vec2(clump, vnoise(s * 2.8 - key));
    float vein = abs(vnoise(bent * 0.93 + key) - 0.5);
    float fork = abs(vnoise(bent * 1.83 - key) - 0.48);
    joint = min(vein * 2.6, fork * 4.2 + 0.028) + 0.016 * gritEdge;
    boundary = length(q * vec2(0.95, 1.38)) - 0.84 + 0.12 * (clump - 0.5) + 0.04 * gritEdge;
    clay = vnoise(s * 1.8 + key);
    route = length(q) + 0.14 * (clay - 0.5) + 0.05 * gritEdge;
  }
  float mask = fillw(boundary, 0.085);
  float width = max(p_gap, PIXEL * p_course * 0.39);
  float face = smoothstep(width * 0.6, width * 1.5, joint);
  float lip = 1.0 - smoothstep(width, width + 0.085, joint);
  float grain = 1.0 + p_grain * (0.32 * gritEdge + 0.18 * (grit - 0.5));
  if (p_pass < 0.5) {
    vec3 base = mix(c0, c1, (0.18 + 0.44 * clay) * (1.0 - p_painted));
    float grey = (base.r + base.g + base.b) / 3.0;
    base = mix(base, vec3(grey), mix(0.52 * (1.0 - p_painted), 0.94, p_ash));
    float bevel = mix(0.64, 1.55, smoothstep(-0.27, 0.3, local.y - 0.3 * local.x));
    float tone = (0.25 + 0.27 * clay + 0.36 * p_painted * (1.0 - p_ash)) * mix(1.0, bevel, lip) * grain;
    return vec4(inked(base * mix(0.105, tone, face), boundary * 4.0), mask);
  }
  float age = p_front - route;
  float caught = smoothstep(-0.07, 0.08, age);
  float crest = 1.0 - smoothstep(0.0, p_soak + 0.16, abs(age - 0.055));
  float pool = 1.0 - smoothstep(0.0, p_soak + 0.15, max(0.0, joint - width));
  float fadeOut = 1.0 - smoothstep(p_reach - 0.25, p_reach + 0.05, edge);
  float hot = caught * fadeOut * p_heat;
  if (p_pass < 1.5) {
    float depth = mix(0.17 + 0.27 * clay, 1.0, pool * (1.0 - 0.32 * face * smoothstep(0.15, 0.42, joint)));
    float strength = hot * depth * (0.58 + 0.47 * crest) * grain;
    vec3 fire = mix(c0, c1, 1.0 - smoothstep(width, width + 0.105, joint));
    fire = mix(fire, c2, 0.24 * (1.0 - pool));
    if (EDGE < 0.2) return vec4(fire * (0.18 + 0.79 * strength), mask * step(0.35, strength));
    return vec4(fire, mask * min(1.0, strength));
  }
  float d = (joint - width * (0.68 + 0.55 * crest)) / (0.68 * p_course);
  float seam = fillw(d, 0.023);
  vec3 radiant = mix(c0, c1, (0.12 + 0.44 * crest) * (0.4 + 0.6 * grit));
  float line = EDGE < 0.2 ? step(0.32, hot) : min(hot, 1.0);
  return vec4(radiant, mask * seam * line);
}`,
});
