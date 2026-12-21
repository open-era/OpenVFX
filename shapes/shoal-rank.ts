import { defineShape } from '../core/index.ts';

// The three ranks follow offset ellipses. Each swimmer follows the tangent
// of its own lane, so the change of heading rolls from nose to tail.
export const shoalRank = defineShape({
  name: 'shoal-rank',
  about: 'A rank of banking fish with forked tails and a traveling reflection on their sides.',
  params: {
    lane: 0, count: 5, reach: 0.36, height: 0.2, spacing: 0.27, length: 0.14,
    lag: 0.39, beat: 0.1, sheen: 0.7, cross: 0, pulse: 0.2, calm: 0, first: 0, last: 8,
  },
  glsl: `vec4 shape(vec2 uv) {
    float cycle = 6.2831853 * U;
    float lane = p_lane;
    float offset = 3.14159265 * p_cross * step(0.5, lane);
    float bank = p_pulse * (0.5 + 0.5 * cos(2.0 * cycle - 0.6));
    vec4 result = vec4(0.0);
    for (int j = 0; j < 8; j++) {
      float index = float(j);
      float visible = 1.0 - step(p_count, index);
      // Draw only this rank's share of fish: each slice of a rank sits on its own
      // depth layer, so one school bends through space.
      visible *= step(p_first - 0.5, index) * (1.0 - step(p_last + 0.5, index));
      float slot = index - 0.5 * (p_count - 1.0);
      float phase = hash21(vec2(index + 3.0 * lane, PLAY + 0.47)) * 6.2831853;
      float t = cycle + offset - p_lag * (slot + 0.38 * abs(lane)) + 0.04 * sin(phase);
      float wave = sin(6.0 * cycle + phase);
      float depth = 1.0 + 0.09 * cos(phase) - 0.1 * abs(lane);
      float r = p_length * depth * (1.0 + 0.12 * bank);
      float breadth = p_reach - 0.025 * lane;
      vec2 pos = vec2(breadth * sin(t), -p_height * cos(t));
      pos.x -= slot * p_spacing * 0.91;
      pos.y += lane * p_spacing + 0.028 * sin(2.0 * t + phase) + slot * 0.022 + 0.054 * (1.0 - 2.0 * mod(index, 2.0));
      pos.y -= p_cross * lane * (0.76 * p_spacing + 0.23 * sin(t - offset));
      vec2 still = vec2(-slot * p_spacing * 1.15, lane * p_spacing + 0.04 * sin(t + phase));
      pos = mix(pos, still, p_calm);
      vec2 dir = normalize(mix(vec2(breadth * cos(t), p_height * sin(t) - p_cross * lane * 0.23 * cos(t - offset)), vec2(1.0, 0.09 * sin(t)), p_calm));
      vec2 delta = (uv - pos) / r;
      vec2 q = vec2(dot(delta, dir), dot(delta, vec2(-dir.y, dir.x)));
      q.y -= p_beat * wave * pow(max(0.0, -q.x), 2.0);
      float x = q.x;
      float y = q.y;
      // Rounded brow, tapered caudal peduncle, two swept tail lobes.
      float body = (length(vec2((x - 0.15) / 0.79, y / (0.31 + 0.1 * clamp(x, -0.6, 0.8)))) - 1.0) * 0.31;
      float tail = max(max(x + 0.43, abs(y) - 0.13 + (x + 0.54) * 0.8), -x - 0.78 - abs(y) * 0.76);
      tail = max(tail, -1.04 - x);
      float fin = max(abs(x + 0.06 + y * 0.52) * 0.84 + abs(y - 0.22) - 0.28, -y);
      float d = min(body, min(tail, fin));
      float roll = 0.5 + 0.5 * cos(2.0 * t + lane * 0.55);
      float stripe = 1.0 - smoothstep(0.02, 0.13, abs(y + 0.055 - x * 0.055));
      float gleam = 1.0 - smoothstep(0.04, 0.29, abs(x + 0.35 * y - 2.25 * sin(2.0 * t + lane * 0.52)));
      vec3 col = mix(c0, c1, smoothstep(-0.23, 0.2, y));
      col = mix(col, c2, clamp(stripe * (0.38 + 0.56 * roll) + p_sheen * gleam + bank * 0.42, 0.0, 1.0));
      float eye = length(q - vec2(0.58, 0.055));
      col = mix(col, c2, 1.0 - smoothstep(0.105, 0.135, eye));
      col = mix(col, c1, 1.0 - smoothstep(0.05, 0.085, eye));
      float a = fillw(d * r, r * 0.3);
      vec3 paint = inked(col, d * 0.68);
      if (EDGE > 0.2) {
        float aura = halo(max(0.0, d * r), r * (0.3 + bank * 0.52)) * (0.12 + 0.52 * bank);
        paint = mix(c0, paint, a);
        a = max(a, aura);
      }
      a *= visible;
      result = vec4(mix(result.rgb, paint, a / max(0.0001, a + result.a * (1.0 - a))), a + result.a * (1.0 - a));
    }
    return result;
  }`,
});
