import { defineShape } from '../core/define.ts';

export const lunarPane = defineShape({
  name: 'shelf-lunar-pane', about: 'Arched shaft of night light, crescent and pinpricks of starlight.',
  params: { phase: 0, moon: 0.135, drift: 0, sky: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 m = uv - vec2(-0.12 + p_drift, 0.732 - 0.17 * p_drift);
    float r = length(m);
    if (p_sky > 0.5) {
      float crescent = max(r - p_moon, 0.89 * p_moon - length(m - vec2(0.45, 0.29) * p_moon));
      vec2 grid = vec2(uv.x * 5.0, (uv.y - 0.51) * 6.5);
      vec2 cell = floor(grid);
      vec2 star = abs(fract(grid) - 0.5 - 0.39 * (hash21(cell + p_phase) - 0.5));
      float ray = (min(star.x, star.y) * 3.0 + max(star.x, star.y) - 0.155) * 0.17;
      float stars = max(ray, max(abs(uv.x) - 0.52, max(0.5 - uv.y, length(uv - vec2(0.0,0.17)) - 0.68)));
      stars = max(stars, p_moon * 1.4 - r);
      vec3 silver = max(c0, max(c1, c2));
      return vec4(mix(silver, mix(c2, silver, 0.55), step(stars, crescent)), fillw(min(stars, crescent), 0.07));
    }
    vec2 q = uv - vec2(0.02 + 0.28 * p_drift - uv.y * 0.065, 0.16);
    float arch = max(length(vec2(q.x, max(0.0, q.y))) - 0.78, -uv.y - 0.91);
    float band = uv.x + uv.y * 0.53 - p_drift;
    float beam = 1.0 - smoothstep(0.16, 0.57, abs(band + 0.06));
    float light = 0.22 + 0.38 * beam + 0.23 * uv.y;
    vec3 wall = mix(c1, c0, clamp(light, 0.0, 1.0)) * (0.43 + 0.23 * beam + 0.14 * uv.y);
    float shaft = 1.0 - smoothstep(0.085, 0.28, abs(band - 0.17));
    wall = mix(wall, c2, 0.32 * shaft * (0.85 + 0.15 * uv.y));
    wall = mix(wall, c2, 0.43 * (1.0 - smoothstep(p_moon, p_moon + 0.32, r)));
    wall *= 0.82 + 0.18 * smoothstep(0.016, 0.035, abs(band - 0.39));
    float reveal = 1.0 - smoothstep(0.046, 0.068, abs(arch + 0.066));
    wall = mix(wall, c1 * (0.71 + 0.24 * beam), reveal);
    wall += c0 * 0.35 * stroke(arch + 0.117, 0.011);
    return vec4(inked(wall, arch), fillw(arch, 0.23));
  }`,
});

export const shelfCast = defineShape({
  name: 'shelf-cast', about: 'A sheared plank projection with a widening penumbra and two bracket tips.',
  params: { side: 1, span: 0.54, spacing: 0.56, length: 0.44, lean: 0.46, softness: 0.045, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float down = p_side * p_spacing * 0.5 - 0.03 - uv.y;
    float x = uv.x + 0.12 - p_lean * down;
    float t = clamp(down / p_length, 0.0, 1.0);
    float plank = max(abs(x) - p_span, down - p_length);
    float brace = max(abs(abs(x) - 0.74 * p_span) - 0.048, down - 1.13 * p_length);
    float d = max(-down, min(plank, brace));
    float blur = p_softness * (0.1 + 0.9 * t);
    vec3 shade = mix(c0, c1, 0.16 * t) * (0.065 + 0.12 * t);
    shade = mix(shade, mix(c0, c2, 0.24) * 0.56, smoothstep(-1.6 * blur, 0.0, d));
    float coverage = 1.0 - smoothstep(-blur, blur, d);
    if (EDGE < 0.2) coverage = fillw(d, 0.12);
    vec2 q = uv - vec2(0.02 + 0.28 * p_drift - uv.y * 0.065, 0.16);
    float boundary = max(length(vec2(q.x, max(0.0, q.y))) - 0.776, -uv.y - 0.906);
    return vec4(shade, coverage * fillw(boundary, 0.1));
  }`,
});

export const wallShelf = defineShape({
  name: 'moonlit-wall-shelf', about: 'Bevelled floating shelf with two tapered supports and a row of gilt spines.',
  params: { side: 1, span: 0.54, spacing: 0.56, count: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(-0.12, p_side * p_spacing * 0.5);
    if (p_count > 0.5) {
      float pitch = min(0.092, 0.225 * p_span);
      float slot = (q.x * p_side + 0.8 * p_span) / pitch;
      float i = floor(slot);
      float h = 0.132 + 0.105 * hash21(vec2(i, p_phase));
      float y = q.y - 0.032;
      float x = (fract(slot) - 0.5) * pitch;
      float d = max(abs(x) - 0.445 * pitch, max(-y, y - h));
      d = max(d, max(-slot, slot - p_count) * pitch);
      vec3 spine = mix(c0, c1, 0.76 * mod(i, 2.0));
      spine *= 0.45 + 0.33 * smoothstep(-0.42, 0.22, x / pitch);
      float trim = min(abs(y - 0.028), abs(y - h + 0.022));
      spine = mix(spine, c2, 0.74 * fillw(trim - 0.006, 0.02));
      return vec4(spine, fillw(d, 0.05));
    }
    float board = max(abs(q.x) - p_span, abs(q.y) - 0.036);
    float leg = abs(abs(q.x) - p_span * 0.74);
    float bracket = max(leg - 0.069 - 0.29 * q.y, abs(q.y + 0.077) - 0.064);
    vec3 wood = mix(c0 * 0.41, c1, 0.58 * smoothstep(-0.036, 0.03, q.y));
    wood = mix(wood, c2, 0.82 * smoothstep(0.012, 0.024, q.y));
    wood += c1 * 0.42 * fillw(length(vec2(leg, q.y + 0.082)) - 0.014, 0.02);
    return vec4(wood, fillw(min(board, bracket), 0.07));
  }`,
});
