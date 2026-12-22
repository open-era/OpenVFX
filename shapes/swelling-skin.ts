import { defineShape } from '../core/index.ts';

// A shallow puddle seen from just above its lip. The same profile drives the
// silhouette and the reflection, so the light rides the stretching skin.
export const swellingSkin = defineShape({
  name: 'swelling-skin',
  about: 'Joined elastic caps, their reflected light and the spreading foot beneath them.',
  params: { count: 3, height: 0.52, breadth: 1, depth: 0.19, swell: 0, lag: 0.15, shine: 1, layer: 0, zScale: 1 },
  glsl: `vec4 shape(vec2 uv) {
    if (p_layer > 3.5) {
      float spanG = 0.82 + 0.018 * sin(PLAY * 6.28 + uv.x * 5.0);
      float ry = p_depth * 1.65;
      float footG = length(uv / vec2(spanG, ry)) - 1.0;
      float lipG = (footG - 0.14) * ry;
      vec3 baseG = mix(c1, c0, smoothstep(-ry, ry * 0.34, uv.y));
      float lineG = stroke(footG * ry - 0.014, 0.028);
      baseG = mix(baseG, c2, lineG * smoothstep(0.1, 0.7, abs(uv.x + 0.15)));
      return vec4(inked(baseG, lipG), fillw(lipG, 0.18));
    }
    vec2 q = uv - vec2(0.0, -0.17);
    float span = 0.82 + 0.018 * sin(PLAY * 6.28 + q.x * 5.0);
    float foot = length(q / vec2(span, p_depth)) - 1.0;
    if (p_layer < 0.5) {
      float lip = (foot - 0.14) * p_depth;
      vec3 base = mix(c1, c0, smoothstep(-0.18, 0.06, q.y));
      float line = stroke(foot * p_depth - 0.012, 0.024);
      base = mix(base, c2, line * smoothstep(0.1, 0.7, abs(q.x + 0.15)));
      return vec4(inked(base, lip), fillw(lip, 0.18));
    }
    if (p_layer > 2.5) {
      float wave = (length(uv / vec2(span, 0.44)) - 1.0 + 0.9 - p_swell * 0.87) * 0.44;
      float arc = stroke(wave, 0.065 * (1.0 - U));
      return vec4(mix(c0, c1, U), arc * (1.0 - smoothstep(0.56, 0.9, U)));
    }
    float d = foot * p_depth;
    float glint = 0.0;
    float light = 0.0;
    float reflected = 0.0;
    float n = p_count;
    float r = 0.9 * p_breadth * p_zScale / (0.95 + 0.72 * n);
    for (int i = 0; i < 5; i++) {
      float index = float(i);
      if (index < n) {
        float place = (index + 0.5) / n - 0.5;
        float phase = PLAY * 6.28 + index * 3.8;
        float delay = abs(place) * p_lag * (1.8 + 0.6 * sin(phase));
        float t = smoothstep(delay, 1.0, p_swell);
        float h = p_height * p_zScale * t * (1.0 - abs(place) * 0.88 + 0.065 * cos(phase));
        float w = r * (0.74 + 0.26 * t) * (1.0 + 0.08 * sin(phase));
        float x = q.x - place * 1.44 - 0.035 * sin(phase) * t;
        float y = q.y - 0.024 * cos(phase) * t;
        vec2 cap = vec2(x / w, y / (p_depth * 0.62 + h));
        float edge = (length(cap) - 1.0) * min(w, p_depth * 0.62 + h);
        edge = max(edge, -y - 0.055);
        float join = 0.083;
        float f = max(join - abs(d - edge), 0.0) / join;
        d = min(d, edge) - f * f * join * 0.25;
        float mask = smoothstep(0.01, 0.23, y) * t;
        float shade = 1.0 - smoothstep(0.18, 1.12, length(cap - vec2(-0.32, 0.49)));
        light = max(light, shade * mask);
        float gl = length(vec2((cap.x + 0.36) * 2.3, (cap.y - 0.69 - 0.45 * cap.x) * 4.4));
        float fleck = length((cap - vec2(0.06, 0.79)) * vec2(1.0, 1.3));
        glint = max(glint, mask * max(fillw((gl - 0.68 * p_shine) * 0.1, 0.11), fillw((fleck - 0.082 * p_shine) * w, 0.07)));
        reflected = max(reflected, mask * stroke(edge + 0.043, 0.026) * smoothstep(0.15, 0.68, cap.x));
      }
    }
    if (p_layer > 1.5) {
      return vec4(mix(c0, c1, reflected), max(glint, reflected) * fillw(d + 0.012, 0.07));
    }
    float facing = smoothstep(-p_depth, 0.09, q.y - 0.032 * sin(q.x * 9.0 + PLAY * 6.28));
    vec3 skin = mix(c1, c0, 0.12 + 0.82 * facing);
    skin = mix(skin, c2, light * 0.92);
    return vec4(inked(skin, d), fillw(d, 0.22));
  }`,
});
