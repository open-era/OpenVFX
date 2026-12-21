import { defineShape } from '../core/define.ts';

/** The mask rides a twisting column. The same drifting noise sculpts its edges and eats it away. */
export const mistCreature = defineShape({
  name: 'mist-creature',
  about: 'A swept pair of horns, a luminous stare and shoulders unravelling into vapour.',
  params: { phase: 0, curl: 0.15, horns: 1, gaze: 1, fray: 0, drift: 1 },
  glsl: `float mistJoin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float mistSpur(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - a - ab * t) - mix(ra, rb, t);
}
vec4 shape(vec2 uv) {
  float clock = U * p_drift;
  vec2 q = uv;
  float veil = 1.0 - smoothstep(-0.64, 0.21, q.y);
  q.x -= p_curl * (0.22 + 0.78 * veil) * sin(6.8 * q.y - 6.0 * clock + p_phase);
  vec2 air = vec2(q.x * 3.8 + p_phase, q.y * 3.1 - 4.2 * clock);
  float fog = vnoise(air) * 0.68 + vnoise(air * 2.35 + vec2(1.8, clock)) * 0.32;
  float rag = (fog - 0.5) * (0.18 + 0.24 * veil);
  vec2 p = vec2(abs(q.x), q.y);
  float head = length((p - vec2(0.0, 0.31)) * vec2(0.86, 1.0)) - 0.304;
  float jaw = mistSpur(p, vec2(0.0, 0.25), vec2(0.0, -0.028), 0.275, 0.102);
  float crest = clamp((p.y - 0.41) / (0.39 * p_horns), 0.0, 1.0);
  float hx = 0.229 + 0.27 * crest + 0.072 * sin(3.14 * crest);
  float horn = length(vec2(p.x - hx, p.y - 0.41 - 0.39 * p_horns * crest)) - mix(0.138, 0.003, crest);
  float mask = mistJoin(min(head, jaw), horn, 0.065);
  float neck = mistSpur(p, vec2(0.0, 0.035), vec2(0.0, -0.76), 0.36, 0.096);
  float arm = mistSpur(p, vec2(0.22, 0.015), vec2(0.61, -0.14), 0.22, 0.146);
  float wisp = mistSpur(p, vec2(0.61, -0.135), vec2(0.775, -0.485), 0.146, 0.01);
  float body = mistJoin(neck, mistJoin(arm, wisp, 0.052), 0.14);
  float d = mistJoin(mask, body, 0.06) + rag * (0.25 + 0.75 * smoothstep(0.0, 0.14, mask));
  float erosion = p_fray * 1.35 - 0.47 - fog - q.y * 0.26;
  d = max(d, erosion);
  float ridge = smoothstep(0.36, 0.76, fog + 0.13 * sin(15.0 * q.x + 7.0 * q.y + clock * 5.0));
  float hood = length(vec2(p.x * 0.92, (p.y - 0.245) * 1.16)) - 0.266;
  float rim = smoothstep(-0.153, -0.015, d);
  vec3 vapour = mix(c1, c0, 0.26 + 0.69 * ridge);
  vapour = mix(vapour, c1, 1.0 - smoothstep(-0.02, 0.052, hood));
  float bands = sin(q.y * 22.0 - 9.0 * clock + q.x * 6.0 + 4.0 * fog);
  vapour = mix(vapour, c2, 0.43 * smoothstep(0.56, 1.0, bands) * smoothstep(0.08, 0.42, -q.y));
  vapour = mix(vapour, c2, rim * (0.54 + 0.43 * ridge));
  vec2 eye = p - vec2(0.147, 0.306);
  eye.y -= eye.x * 0.41;
  float slit = abs(eye.x) * 0.54 + abs(eye.y) - 0.068 * p_gaze;
  float stare = fillw(slit, 0.085) * smoothstep(0.0, 0.24, p_gaze);
  vec3 paint = mix(inked(vapour, d * 1.8), c2, max(stare, 0.45 * EDGE * halo(max(slit, 0.0), 0.085)));
  float a = fillw(d, 0.46);
  return vec4(paint, a * (1.0 - EDGE * veil * (0.55 - 0.43 * ridge)));
}`,
});
