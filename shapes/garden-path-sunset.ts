import { defineShape } from '../core/define.ts';

// All three passes share a ground coordinate system: the sunset catches the same
// bevels that remain visible in the shade, even if a game hides the paving.
export const gardenDusk = defineShape({
  name: 'garden-path-sunset',
  about: 'Split flagstones, a retreating patch of low sunlight and flanking leaf rosettes.',
  params: { breadth: 1, bend: 0.15, rows: 8, spread: 0.86, slant: 0.36, softness: 0.22,
    phase: 1, progress: 0, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.y + 0.9) / 1.8;
  float pathX = uv.x - p_bend * sin(4.8 * t - 1.3);
  float halfPath = p_breadth * (0.43 - 0.25 * t);
  float edge = abs(pathX) - halfPath;
  float row = t * p_rows;
  float rowId = floor(row);
  float split = hash21(vec2(rowId, p_phase)) - 0.5;
  float sunLine = t + p_slant * pathX - 1.5 * p_progress + 0.14;
  float sprig = vnoise(vec2(uv.x * 7.0, (uv.y + uv.x * p_slant) * 15.0 + p_phase));
  float day = smoothstep(-p_softness, p_softness, sunLine + (sprig - 0.5) * 0.21);
  float endLine = t - 1.23 * smoothstep(0.60, 0.95, U) + 0.095 + pathX * p_slant * 0.25;
  float retreat = min(0.0, endLine) * 0.85;
  if (p_layer > 1.5) {
    // Each bed is planted in loose fans; turn the leaves to face the walk.
    float side = step(0.0, pathX);
    float bed = t * 7.0 + side * 0.47;
    float id = floor(bed);
    float r = hash21(vec2(id + 8.0 * side, p_phase));
    vec2 root = vec2(edge - 0.14 + 0.04 * r, (fract(bed) - 0.49) * 0.29);
    float leaf = 1.0;
    float vein = 1.0;
    float tone = 0.0;
    for (int i = 0; i < 5; i++) {
      float turn = hash21(vec2(float(i) + 3.0, r * 14.0));
      float a = float(i) * 1.257 + r * 2.4 + 0.52 * turn;
      vec2 axis = vec2(cos(a), sin(a));
      float len = p_spread * (0.102 + 0.082 * turn) * (1.0 - 0.14 * t);
      vec2 q = vec2(dot(root, axis) - len * 0.48, dot(root, vec2(-axis.y, axis.x)));
      float d = abs(q.y) + 0.55 * abs(q.x) + q.x * q.x / len * 0.38 - len * 0.38;
      if (d < leaf) {
        leaf = d;
        vein = q.y;
        tone = 0.25 + 0.12 * float(i);
      }
    }
    float ld = max(leaf - retreat, abs(uv.y) - 0.91);
    vec3 leafRgb = mix(c0, c1, tone + 0.23 * step(0.0, vein));
    leafRgb = mix(leafRgb * (0.38 + 0.38 * day), c2, day * tone * smoothstep(-0.012, 0.016, vein));
    return vec4(inked(leafRgb, ld * 5.0), fillw(ld, 0.08));
  }
  // A staggered seam and a bevel on the sun-facing lip of each stone.
  float across = pathX - split * halfPath * 0.95;
  float joint = (abs(fract(row) - 0.5) - 0.46) * 1.8 / p_rows;
  float rim = max(edge, 0.009 - abs(across));
  float d = max(max(joint, rim), abs(uv.y) - 0.896) + max(0.0, 0.01 + min(joint, rim)) * 0.58;
  float grain = hash21(vec2(rowId + p_phase, step(0.0, across)));
  float lip = smoothstep(0.8, 0.94, fract(row));
  if (p_layer < 0.5) {
    vec3 stone = mix(c0, c1, 0.14 + 0.33 * grain);
    stone = mix(stone, c2, 0.18 + 0.55 * lip);
    float sd = d - retreat;
    return vec4(inked(stone * (0.26 + 0.28 * day + 0.09 * sprig), sd * 4.0), fillw(sd, 0.12));
  }
  float gap = smoothstep(0.14, 0.88, sprig + 0.29 - abs(pathX) * 1.13);
  float beam = day * (0.28 + 0.72 * gap) * (1.0 - 0.36 * p_progress);
  float openSky = smoothstep(0.15, 0.92, gap * 0.62 + grain * 0.38);
  // The two halves are pitched in opposite directions: one catches direct
  // light, the other reflects the lower sky, with shade from the same leaves.
  float sunFace = mix(step(0.0, across), openSky, 0.28);
  vec3 lightRgb = mix(c1, c0, sunFace) * (0.58 + 0.42 * beam);
  lightRgb = mix(lightRgb, c2, clamp(lip * 0.7 + grain * 0.16 + t * 0.26, 0.0, 1.0));
  float sunD = d + (1.0 - beam) * 0.012;
  float coverage = fillw(sunD, 0.12) * beam;
  if (EDGE < 0.2) coverage = fillw(max(sunD, 0.09 * (0.34 - beam)), 0.05);
  return vec4(lightRgb * (0.6 + 0.4 * beam), coverage);
}`,
});
