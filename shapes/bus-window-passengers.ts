import { defineShape } from '../core/define.ts';

export const coachWindows = defineShape({
  name: 'coach-windows',
  about: 'A continuous bus beltline with individually lit panes, seated profiles and slanting street reflections.',
  params: { layer: 0, bays: 4, stature: 1, sway: 0.11, roll: 0, travel: 0, seed: 0, flicker: 0.87, glint: 0.12, tone: 0.09 },
  glsl: `float coachBox(vec2 v, vec2 extent, float r) {
  vec2 d = abs(v) - extent + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float coachOval(vec2 v, vec2 radii) {
  return (length(v / radii) - 1.0) * min(radii.x, radii.y);
}
vec4 shape(vec2 uv) {
  // Leave room for filtering and whole art pixels around the outer rails.
  vec2 panel = uv * 1.12;
  float bay = (panel.x / 0.97 + 1.0) * p_bays * 0.5;
  float id = clamp(floor(bay), 0.0, p_bays - 1.0);
  vec2 q = vec2((bay - id) * 2.0 - 1.0, panel.y * 1.24 - 0.05);
  float pane = coachBox(q, vec2(0.905, 0.745), 0.145);
  if (p_layer < 0.5) {
    float hull = coachBox(vec2(panel.x * p_bays, panel.y * 1.24), vec2(0.986 * p_bays, 1.16), 0.24);
    float band = fillw(abs(q.y + 1.012) - 0.097, 0.12);
    float roof = fillw(abs(q.y - 0.968) - 0.064, 0.1);
    float rubber = fillw(pane - 0.061, 0.08);
    vec3 enamel = mix(c0 * 0.54, c1, band);
    enamel = mix(enamel, c2, roof + 0.35 * fillw(abs(q.y + 0.84) - 0.023, 0.04));
    return vec4(inked(enamel * (1.0 - 0.84 * rubber), hull), fillw(hull, 0.25));
  }
  float pick = hash21(vec2(id + 1.0, p_seed));
  float offset = hash21(vec2(p_seed + 3.0, id));
  float t = fract(p_travel - 0.216 * id + 0.08 * pick);
  float pool = smoothstep(0.02, 0.19, t) * (1.0 - smoothstep(0.49, 0.82, t));
  float dip = smoothstep(0.025, 0.095, abs(t - 0.315 - 0.13 * offset));
  float lit = 1.0 - p_flicker * (1.0 - pool * (0.4 + 0.6 * dip));
  float glass = fillw(pane, 0.24);
  if (p_layer < 1.5) {
    float top = smoothstep(-0.68, 0.74, q.y);
    vec3 tint = mix(c1, c0, 0.15 + 0.85 * top);
    vec3 light = mix(tint, c2, lit * (0.14 + 0.32 * top));
    light += tint * lit * (0.18 + 0.18 * top);
    float tube = coachBox(q - vec2(0.0, 0.61), vec2(0.62, 0.039), 0.036);
    light = mix(light, c2, fillw(tube, 0.06));
    light *= 1.0 - 0.43 * fillw(abs(q.x + 0.68) - 0.026, 0.06);
    return vec4(inked(light * (0.22 + 0.78 * lit), pane * 1.8), glass);
  }
  if (p_layer < 2.5) {
    // Anchor the torso to the seat; the head lags behind the suspension.
    float lean = p_sway * sin(p_roll - 0.32 * id + 0.5 * pick);
    float tall = p_stature * (0.87 + 0.18 * pick);
    vec2 b = vec2(q.x + 0.12 - 0.23 * offset, (q.y + 0.75) / tall);
    b.x -= (lean + 0.09) * b.y;
    b.x /= 0.9 + 0.22 * tall;
    vec2 h = b - vec2(0.04, 0.849 + 0.16 * lean);
    h.y *= 1.0 + 0.5 * (tall - 0.92);
    h.y += (offset * 0.45 - 0.08) * h.x;
    float rider = coachOval(h, vec2(0.222, 0.259));
    rider = min(rider, coachBox(h - vec2(0.08, -0.087), vec2(0.119, 0.164), 0.078));
    rider = min(rider, coachOval(h - vec2(0.212, -0.043), vec2(0.069, 0.048)));
    if (mod(id, 3.0) < 0.5) rider = min(rider, coachOval(h + vec2(0.206, -0.104), vec2(0.123, 0.114)));
    if (mod(id, 3.0) > 1.5) rider = min(rider, coachBox(h - vec2(0.091, 0.122), vec2(0.263, 0.035), 0.03));
    rider = min(rider, coachBox(b - vec2(-0.021, 0.595), vec2(0.107, 0.202), 0.04));
    rider = min(rider, coachBox(b - vec2(-0.046, 0.064), vec2(0.285 + 0.085 * offset, 0.42 + 0.064 * pick), 0.213));
    if (mod(id, 2.0) > 0.5) {
      vec2 arm = b - vec2(0.35, 0.154);
      rider = min(rider, coachOval(vec2(arm.x, arm.y - 0.53 * arm.x), vec2(0.218, 0.078)));
      rider = min(rider, coachBox(b - vec2(0.527, 0.322), vec2(0.056, 0.122), 0.025));
    }
    float seat = coachBox(vec2(q.x + 0.46 + 0.12 * q.y, q.y + 0.551), vec2(0.159, 0.444), 0.103);
    float d = min(seat, rider);
    vec3 silhouette = mix(c0, c1, 0.25 * lit) * p_tone;
    silhouette = mix(silhouette, c2 * 0.34, fillw(seat, 0.1) * (1.0 - fillw(rider, 0.12)));
    return vec4(inked(silhouette, d * 2.0), glass * fillw(d, 0.125));
  }
  float streak = q.x - 0.35 * q.y - (t * 3.2 - 1.6);
  float shine = min(abs(streak) - p_glint, abs(streak + p_glint * 1.85) - 0.28 * p_glint);
  float rim = fillw(abs(pane + 0.048) - 0.018, 0.04);
  vec3 sky = mix(c2, c0, smoothstep(-0.6, 0.61, q.y));
  float reflection = 0.1 + 0.39 * smoothstep(0.24, 0.69, q.y);
  return vec4(mix(sky, c1, rim) * (0.52 + 0.48 * lit), glass * max(0.42 * rim, fillw(shine, 0.06) * reflection));
}`,
});
