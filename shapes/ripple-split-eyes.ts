import { defineShape } from '../core/define.ts';

// The upright gaze and the water use the same eye profile. On the ground the
// travelling crest is both a refracting slope and a narrow strip of sky light.
export const rippleGaze = defineShape({
  name: 'ripple-gaze',
  about: 'Slit pupils mirrored in a train of spreading water waves.',
  params: { plane: 0, span: 0.27, spacing: 0.39, tilt: 0.24, slit: 0.12, open: 1, gaze: 0,
    front: 0, gap: 0.2, count: 3, split: 0.1, origin: 0, phase: 0, crest: 0.032 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float cut = 0.0;
  if (p_plane > 0.5) {
    vec2 ray = (uv - vec2(p_origin, 0.04)) * vec2(1.0, 1.48);
    float dist = length(ray) + 0.012 * sin(10.0 * uv.x + 3.0 * uv.y + p_phase);
    float cycle = (p_front - dist) / p_gap;
    float band = fract(cycle + 0.5) - 0.5;
    float train = smoothstep(-0.48, -0.04, cycle) * (1.0 - smoothstep(p_count - 1.0, p_count - 0.44, cycle));
    float energy = train * (1.0 - smoothstep(0.61, 0.93, dist)) * smoothstep(0.0, 0.13, dist);
    float slope = sin(6.2831853 * cycle) * energy;
    float ridge = abs(band) * p_gap;
    if (p_plane > 1.5 && p_plane < 2.5) {
      float glint = 0.5 + 0.5 * sin(14.0 * uv.x + 5.0 * uv.y + p_phase + 2.0 * cycle);
      float width = p_crest * energy * (0.52 + 0.48 * glint);
      float line = stroke(ridge, width) * smoothstep(0.0, 0.008, width);
      float foam = stroke(abs(band - 0.21) * p_gap, width * 0.38) * smoothstep(0.009, 0.022, width);
      vec3 hue = mix(c0, c1, glint);
      hue = mix(hue, c2, smoothstep(0.76, 1.0, glint) * line);
      return vec4(hue, max(line, foam));
    }
    float drift = p_phase + 3.0 * p_front;
    float chop = sin(31.0 * uv.y + drift + 2.0 * uv.x);
    if (p_plane > 2.5) {
      float row = floor((uv.y + 0.71) / 0.165);
      float lane = -0.64 + row * 0.165;
      float h = uv.y - lane + 0.013 * sin(7.0 * uv.x + row + drift);
      float gleam = sin(12.0 * uv.x + 4.2 * row + drift) + 0.42 * cos(19.0 * uv.x - row);
      float bound = length(vec2(uv.x, (uv.y + 0.22) * 1.68));
      float span = smoothstep(0.24, 1.2, gleam) * (1.0 - smoothstep(0.62, 0.94, bound));
      float dash = stroke(h, p_crest * 0.84 * span) * smoothstep(0.08, 0.36, span);
      return vec4(mix(c0, c1, span), dash);
    }
    q.x -= p_split * (slope * (0.57 + 0.48 * ray.x) + 0.15 * chop);
    q.y = -(uv.y + 0.32 + p_split * (1.12 * slope + 0.2 * energy)) * 0.64;
    cut = energy * stroke(ridge, p_crest * 2.1);
  }
  float side = sign(q.x);
  float x = (abs(q.x) - p_spacing) / p_span;
  float y = q.y / p_span - x * p_tilt;
  float arch = 1.0 - x * x;
  float lid = max(y - 0.48 * arch * p_open, -y - 0.36 * arch * p_open);
  float d = max(abs(x) - 1.0, lid) * p_span;
  float dx = x + 0.09 - side * p_gaze;
  float iris = length(vec2(dx, y * 0.93));
  float pupil = (abs(dx) + 0.52 * y * y - p_slit) * p_span;
  float edge = max(d, -pupil);
  vec3 hue = mix(c0, c1, smoothstep(0.34, 0.45, iris));
  hue = mix(hue, c2, 0.86 * (1.0 - smoothstep(0.12, 0.34, iris)));
  float spark = length(vec2(dx + side * 0.18, y - 0.18 * p_open)) - 0.095;
  hue = mix(hue, c2, fillw(spark * p_span, 0.025));
  float body = fillw(edge, 0.12);
  float shine = EDGE * 0.57 * halo(max(d, 0.0), p_span * 0.53) * smoothstep(0.0, 0.045, pupil);
  return vec4(inked(hue, edge * 2.7), max(body, shine) * (1.0 - cut));
}`,
});
