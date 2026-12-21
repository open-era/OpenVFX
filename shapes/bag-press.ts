import { defineShape } from '../core/define.ts';

export const waterPouch = defineShape({
  name: 'water-pouch',
  about: 'A heat-sealed pillow of water with a moving indentation and reflected pressure waves.',
  params: { layer: 0, depth: 0.63, contact: 0.16, press: 0, x: 0, y: 0, spacing: 0.29, front: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float swell = 0.065 * p_press + 0.026 * p_strength * sin(9.0 * p_front);
  vec2 b = vec2(0.81, p_depth) + swell * vec2(0.54, 1.0);
  vec2 st = q / b;
  vec2 wall = q - b + 0.145 * st.yx * st.yx;
  float pleat = sin(33.0 * q.y + 8.0 * q.x + 2.0 * p_press);
  wall.x += 0.018 * pleat * smoothstep(0.17, 0.54, q.y);
  vec2 end = wall + 0.14;
  float skin = length(max(end, vec2(0.0))) + min(max(end.x, end.y), 0.0) - 0.14;
  if (p_layer < 0.5) {
    // Pleated corners pull towards the weld, leaving a crimped strip beyond the liquid.
    float fluting = cos(109.0 * uv.y);
    vec2 edge = q - vec2(0.895 + 0.011 * fluting + 0.04 * st.y * st.y, p_depth - 0.055);
    edge.y += 0.10 * st.x * st.x - 0.17 * smoothstep(0.65, 0.95, q.x) - swell;
    float weld = max(edge.x, edge.y);
    float outline = min(weld, skin - 0.045);
    float crimp = smoothstep(0.79, 0.84, q.x) * (0.52 + 0.37 * fluting);
    float fold = stroke(skin - 0.019, 0.022);
    vec3 film = mix(c0, c1, max(crimp, 0.5 * fold));
    film = mix(film, c2, max(0.74 * fold, 0.65 * stroke(q.x - 0.868, 0.015)));
    return vec4(inked(film, outline * 2.2), fillw(outline, 0.18));
  }
  vec2 d = uv - vec2(p_x, p_y);
  float r = length(d);
  vec2 dir = d / max(0.001, r);
  float dip = r / p_contact;
  float rim = exp(-7.0 * (dip - 1.0) * (dip - 1.0));
  float pit = 1.0 - smoothstep(0.24, 1.22, dip);
  // Mirror the touch across both seals so the reflected fronts can cross each other.
  vec2 back = vec2(length(vec2(1.54 - uv.x - p_x, d.y)), length(vec2(1.54 + uv.x + p_x, d.y)));
  float lead = p_front + p_contact * 0.52;
  float phase = (r - lead + 0.023 * sin(9.0 * uv.x) * sin(7.0 * uv.y)) / p_spacing;
  vec2 echo = (back - lead) / p_spacing;
  float train = smoothstep(-2.75, -0.3, phase) * (1.0 - smoothstep(0.0, 0.48, phase));
  vec2 reflection = 0.8 * exp(-1.6 * echo * echo);
  float wave = p_strength * (cos(6.283 * phase) * train + dot(cos(6.283 * echo), reflection));
  float slope = p_strength * (sin(6.283 * phase) * train - dot(sin(6.283 * echo), reflection));
  vec2 normal = uv / (b * b) * 0.56 - dir * (rim * p_press * 1.52 + slope * 0.75);
  vec3 n = normalize(vec3(normal, 1.0));
  float sun = dot(n, normalize(vec3(-0.56, 0.78, 0.74)));
  float coverage = fillw(skin, 0.18);
  if (p_layer < 1.5) {
    float body = smoothstep(-0.4, 1.07, sun + 0.21 * wave - 0.74 * pit * p_press);
    vec3 water = mix(c1, c0, body);
    float edgeLight = smoothstep(-0.18, -0.01, skin) * (0.5 - 0.46 * uv.y);
    water = mix(water, c2, clamp(edgeLight + 0.47 * max(wave, 0.0) + 0.43 * pit * p_press, 0.0, 1.0));
    return vec4(inked(water, skin * 2.9), coverage);
  }
  float lip = dot(dir, vec2(0.59, -0.81));
  float shine = smoothstep(0.25, 0.95, lip * lip + 0.24 * sin(12.0 * uv.y));
  float peak = max(wave / (1.0 + 0.36 * min(reflection.x, reflection.y)), rim * p_press);
  float crest = fillw((0.56 - 0.35 * shine - peak) * 0.12, 0.12);
  float streak = stroke(skin + 0.062, 0.025) * smoothstep(0.23, 0.39, uv.y - 0.25 * uv.x + 0.11 * sin(11.0 * uv.x));
  vec3 glint = mix(c1, c0, smoothstep(0.16, 0.86, peak + 0.39 * lip));
  glint = mix(glint, c2, smoothstep(0.04, 0.5, -lip) * rim);
  return vec4(mix(glint, c0, streak), max(crest, streak) * coverage);
}`,
});
