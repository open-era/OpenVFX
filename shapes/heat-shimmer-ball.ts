// Shapes for projectile.heat-shimmer-ball: a hot rolling ball, the drawn heat wisps trailing in its wake, and the
// scene warp that bends the air behind it.
import { defineShape } from '../core/define.ts';

/** A glowing hot ball with mottled surface, bright shoulder and soft heat halo. */
export const hotBall = defineShape({
  name: 'hot-ball',
  about: 'A round glowing ball with hot mottled surface, bright shoulder and soft halo. Animate flare for launch or impact.',
  params: { turn: 0, flare: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float body = 0.58;
  float d = r - body;
  vec2 q = rot2(p_turn) * uv;
  float swirl = 0.5 + 0.5 * sin(q.x * 5.2 + q.y * 3.4 + p_turn * 0.7);
  float mott = vnoise(q * 4.5 + vec2(1.7, 4.3));
  float heat = clamp(0.55 * swirl + 0.55 * mott - 0.08, 0.0, 1.0);
  float shade = smoothstep(0.0, 1.0, 1.0 - r / body);
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.95, shade));
  col = mix(col, c0, heat * (0.35 + 0.5 * shade));
  float spot = 1.0 - smoothstep(0.0, 0.28, length(uv - vec2(-0.2, 0.21)));
  col = mix(col, c0, spot * (0.55 + 0.35 * p_flare));
  float rim = smoothstep(0.32, body, r) * (0.45 + 0.35 * (1.0 - smoothstep(-0.7, 0.2, dot(uv, vec2(0.55, 0.75)))));
  col = mix(col, c2, clamp(rim, 0.0, 0.75));
  vec3 bodyCol = inked(col, d);
  float bodyA = fillw(d, 0.6);
  float haloW = 0.16 + 0.03 * clamp(p_flare, 0.0, 1.0);
  float haloA = EDGE * (0.5 + 0.35 * clamp(p_flare, 0.0, 1.0)) * halo(max(d, 0.0), haloW);
  vec3 haloCol = mix(c1, c0, 0.45);
  return vec4(mix(haloCol, bodyCol, bodyA), clamp(max(bodyA, haloA * 0.9), 0.0, 1.0));
}`,
});

/**
 * Drawn heat wake behind the moving ball: wavy strands that widen toward the tail, undulate, rise, and break into
 * drifting pockets as they cool. uv.x runs from -1 at the tail to +1 behind the ball.
 */
export const heatWakeWisps = defineShape({
  name: 'heat-wake-wisps',
  about: 'Wavy strands of hot air streaming behind a ball, broadening and breaking up toward the tail.',
  params: { waves: 4, curl: 1, thick: 1, drift: 0.8, gain: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float fade = clamp(p_gain, 0.0, 1.0);
  if (fade <= 0.001) return vec4(0.0);
  float xx = uv.x;
  // Wake broadens away from the ball and pinches in behind it.
  float halfW = mix(0.9, 0.4, smoothstep(-1.0, 0.92, xx));
  float yN = uv.y / max(halfW, 0.05);
  float edgeY = 1.0 - smoothstep(0.6, 0.95, abs(yN));
  float along = smoothstep(-0.72, -0.26, xx) * (1.0 - smoothstep(0.54, 0.72, xx));
  float env = along * edgeY;
  if (env <= 0.001) return vec4(0.0);
  float k = max(2.0, floor(p_waves + 0.5));
  float ph = PLAY * 6.2831853;
  float rise = T * p_drift;
  float wob = sin(xx * 4.2 * p_curl + ph - rise * 1.4) * 0.15
            + sin(xx * 8.3 * p_curl + ph * 1.9 - rise * 2.2) * 0.065;
  float v = yN + wob * (0.55 + 0.45 * p_curl) + rise * 0.25;
  float coord = v * k;
  float idx = floor(coord + 0.5);
  float dv = abs(coord - idx) / k;
  float dy = dv * halfW;
  float raw = sin(xx * 4.6 * p_curl - rise * 1.7 + idx * 2.3 + ph) * 0.6
            + cos(xx * 7.9 + idx * 1.1 + ph * 1.7) * 0.4;
  float lo = 0.25 + (1.0 - fade) * 0.55;
  float pocket = smoothstep(lo, lo + 0.45, 0.42 + 0.58 * raw) * smoothstep(0.02, 0.12, fade);
  // One clean colour role per strand, cycling through the three colours.
  float slot = fract((abs(idx) + 0.5) / 3.0);
  vec3 col = c0;
  if (slot >= 0.67) col = c2;
  else if (slot >= 0.34) col = c1;
  float isHard = step(0.5, p_solid);
  float body = env * pocket;
  float g = body * fade;
  // Soft themes: luminous strands with a soft halo and a faint warm veil.
  float wS = p_thick * (0.036 + 0.058 * g) * (0.7 + 0.3 * min(p_curl, 2.0));
  float haloA = EDGE * 0.65 * halo(dy, wS * 3.6 + 0.04);
  float softA = clamp((stroke(dy, wS) * 0.95 + haloA) * g + EDGE * 0.14 * env * fade, 0.0, 1.0);
  // Flat themes: crisp solid bands with an ink rim, breaking into fewer dashes as the wake dissipates.
  float wH = p_thick * (0.07 + 0.05 * body);
  float hardA = stroke(dy, wH) * step(0.26, body);
  vec3 hardCol = inked(col, dy - wH);
  vec3 outCol = mix(col, hardCol, isHard);
  float outA = mix(softA, hardA, isHard);
  return vec4(outCol, outA);
}`,
});

/**
 * Scene warp for the moving ball's wake: bends the picture in a widening band trailing behind the anchor at the ball,
 * in rising, sideways heat waves. Distances are in effect units from the ball; span is the wake's length behind it.
 */
export const heatWakeWarp = defineShape({
  name: 'heat-wake-warp',
  about: 'Rippling refraction in a widening wake behind the anchor at a flying ball.',
  params: { span: 1.2, height: 0.6, amount: 0.08, curl: 1, grain: 0.32, rise: 1.1 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  if (q.x > 0.03) return vec2(0.0);
  float span = max(p_span, 0.05);
  if (q.x < -span) return vec2(0.0);
  float back = clamp(-q.x / span, 0.0, 1.0);
  float along = smoothstep(0.0, 0.1, back) * (1.0 - smoothstep(0.45, 1.0, back));
  if (along <= 0.0005) return vec2(0.0);
  float halfH = max(0.08, p_height) * (0.42 + 0.58 * back);
  float yN = q.y / halfH;
  float mask = along * (1.0 - smoothstep(0.5, 1.0, abs(yN)));
  if (mask <= 0.0005) return vec2(0.0);
  vec2 cell = vec2(q.x * p_curl, q.y - T * p_rise) / max(p_grain, 0.03) + PLAY * 43.0;
  vec2 n = vec2(vnoise(cell), vnoise(cell + vec2(19.3, 7.7))) - 0.5;
  float bands = sin(yN * 5.4 - T * (p_rise * 3.0) + q.x * 3.2 * p_curl + PLAY * 6.2831853);
  vec2 wobble = vec2(n.x * 0.55, n.y * 1.15 + bands * 0.32);
  return wobble * mask * p_amount * UNIT * 0.5;
}`,
});
