import { defineShape } from '../core/define.ts';

// A pale luminous lane that splits open behind a passing line: the width at each point along the road grows only after
// the light has passed it, and the surface is swept away from the near end to the far end as dissolve reaches 1.
export const paleRoad = defineShape({
  name: 'pale-road',
  about: 'A pale road strip that widens open point by point along its length, with bright rims, broken centre paint and a soft edge glow.',
  params: { head: 0.34, openDur: 0.2, clock: 1, span: 0.62, lanes: 7, phase: 0.15, dissolve: 0, glow: 0.9, edgeW: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  // uv.x -0.8..0.8 is the lane from the near end to the far end; uv.y runs across it.
  float x = clamp((uv.x + 0.8) / 1.6, 0.0, 1.0);
  float ay = abs(uv.y);
  float tPass = x * p_head;
  float a = clamp((p_clock - tPass) / max(p_openDur, 0.001), 0.0, 1.0);
  float o = sqrt(max(0.0, 1.0 - (1.0 - a) * (1.0 - a)));
  float wob = 1.0 + 0.05 * (vnoise(vec2(x * 5.5 + PLAY * 6.0, 2.3)) - 0.5);
  float hw = p_span * o * wob;
  float dEnd = max(-0.8 - uv.x, uv.x - 0.8);
  float d = max(ay - hw, dEnd);
  // Nothing is drawn ahead of the light.
  d = max(d, step(o, 0.004) * 0.6);
  // A wavy front sweeps the road away from the near end to the far end.
  float n = vnoise(vec2(x * 7.0 + PLAY * 7.0, uv.y * 6.0 + PLAY * 3.0 + 1.7));
  float front = -0.12 + p_dissolve * 1.26 + 0.09 * (n - 0.5);
  float er = (front - x) * 1.6;
  float dd = max(d, er);
  // Pale sheen from the rims toward the centre, with fine grain.
  float lane = clamp(ay / max(hw, 1e-3), 0.0, 1.0);
  float grain = vnoise(vec2(uv.x * 70.0, uv.y * 95.0) + PLAY * 13.0);
  vec3 rgb = mix(c1, c0, 0.25 + 0.6 * (1.0 - lane));
  rgb = mix(rgb, c2, 0.14 + 0.20 * (1.0 - lane) * (1.0 - lane) + 0.10 * grain);
  // Bright rims just inside both edges.
  float edgeD = max(abs(ay - hw * 0.9) - p_edgeW, dEnd);
  rgb = mix(rgb, c2, fillw(edgeD, 0.12));
  // A broken centre line, shifted by the seed.
  float dash = (abs(fract(x * p_lanes + p_phase) - 0.5) - 0.30) * 1.6;
  float dashD = max(max(ay - p_edgeW * 0.7, dash), dEnd);
  rgb = mix(rgb, c2, fillw(dashD, 0.12));
  // A soft pale halo around the lane in soft styles, tinting only the glow outside the road.
  float soft = EDGE * p_glow * halo(max(dd, 0.0), 0.10);
  rgb = mix(rgb, mix(c0, c2, 0.6), 0.5 * soft * smoothstep(-0.02, 0.05, dd));
  // The sweeping front catches a line of light.
  rgb = mix(rgb, c2, 0.7 * fillw(abs(er) - 0.05, 0.12) * step(0.02, p_dissolve));
  float body = fillw(dd, 0.22);
  vec3 ink = inked(rgb, dd);
  return vec4(ink, max(body, 0.55 * soft));
}`,
});
