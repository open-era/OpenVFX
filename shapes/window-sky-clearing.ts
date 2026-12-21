import { defineShape } from '../core/define.ts';

// The negative space between panes leaves the host's window trim visible.
export const windowSky = defineShape({
  name: 'window-sky-clearing',
  about: 'A sunlit sky cut into arched panes, revealed between two receding cloud banks.',
  params: { layer: 0, span: 0.75, arch: 0.45, gap: 0.02, clear: 0, phase: 0, drift: 0,
    lobes: 5, billow: 0.18, sunX: 0.36, sunY: 0.25, radius: 0.13 },
  glsl: `
float cloudEdge(vec2 q, float offset) {
  float pitch = 2.0 / p_lobes;
  float cell = floor((q.x + 1.0) / pitch);
  float edge = 4.0;
  for (int i = -1; i <= 1; i++) {
    float j = cell + float(i);
    float h = hash21(vec2(j + 9.0, offset + p_phase));
    float x = (j + 0.5) * pitch - 1.0;
    float y = p_clear * 1.45 + 0.115 - 0.24 * min(1.0, x*x) + p_billow * (h - 0.5);
    float rad = pitch * (0.58 + 0.13 * h);
    float dx = (q.x - x) / rad;
    float rise = p_billow * (0.75 + h * 0.55) * sqrt(max(0.0, 1.0 - dx*dx));
    edge = min(edge, y - rise - q.y + max(0.0, abs(dx) - 1.0) * pitch);
  }
  return edge;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_span, uv.y);
  float spring = 0.92 - p_arch;
  float arc = length(vec2(q.x, max(q.y - spring, 0.0) / p_arch)) - 1.0;
  float pane = max(arc * p_span, -0.92 - q.y);
  float bars = min(abs(uv.x), abs(uv.y - spring));
  pane = max(pane, p_gap - bars);
  float cover = fillw(pane, 0.15);
  if (p_layer < 0.5) {
    float sky = smoothstep(-0.65, 1.0, q.y);
    vec3 col = mix(c0, c1, 0.12 + 0.82 * sky);
    float haze = EDGE > 0.2 ? 0.65 : 0.24;
    col = mix(col, c2, haze * (1.0 - smoothstep(-1.0, -0.18, q.y)));
    float edge = 1.0 - smoothstep(0.0, 0.065, -pane);
    return vec4(inked(col * (1.0 - edge * 0.22), pane * 3.0), cover);
  }
  if (p_layer < 1.5) {
    float d = length(uv - vec2(p_sunX * p_span, p_sunY)) - p_radius;
    float disc = fillw(d, 0.12);
    float aureole = halo(max(d, 0.0), p_radius * 2.8);
    vec3 sun = mix(c1, c0, disc);
    return vec4(sun, cover * max(disc, EDGE > 0.2 ? aureole * 0.62 : fillw(d - 0.035, 0.1)));
  }
  float top = cloudEdge(vec2(q.x - p_drift, q.y), 1.0);
  float bottom = cloudEdge(vec2(q.x + p_drift, -q.y), 7.0);
  float d = min(top, bottom);
  float light = smoothstep(0.0, 0.55, -d);
  vec3 cloud = mix(c0, c1, 0.16 + 0.32 * light);
  cloud = mix(cloud, c2, 0.65 * smoothstep(0.1, 0.85, -d));
  cloud = mix(cloud, c0, 1.0 - smoothstep(0.01, 0.06, -d));
  return vec4(inked(cloud, pane * 3.0), cover * fillw(d, 0.32));
}`,
});
