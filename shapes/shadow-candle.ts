// Candle shapes: a brass candlestick seen from the side, the pool of clear wax in its cup, and the black wick.
// All three share one quad (uv -1..1) so they line up when an effect draws them at the same place, size and turn.
// In that quad the stick stands on y = -0.93, its cup opens at y = 0.28 and the wick reaches y = 0.6.
import { defineShape } from '../core/define.ts';

/** A brass candlestick: round foot, stem with a knop, bowl-shaped cup. Its cup opening is left dark for the wax. */
export const candleStick = defineShape({
  name: 'candle-stick',
  about: 'A brass candlestick seen from the side: foot, stem, knop and a cup whose opening shows dark.',
  params: { shine: 1 },
  glsl: `float ell(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
vec4 shape(vec2 uv) {
  float y = uv.y;
  float foot = 1.0 - smoothstep(-0.88, -0.52, y);
  float knop = 0.075 * exp(-pow(abs((y + 0.38) / 0.06), 2.0));
  float w = 0.065 + 0.30 * foot * foot + knop;
  float dStem = max(abs(uv.x) - w, max(y - 0.02, -0.93 - y));
  float dFoot = ell(uv - vec2(0.0, -0.86), vec2(0.5, 0.09));
  float dBowl = max(ell(uv - vec2(0.0, 0.28), vec2(0.56, 0.38)), y - 0.28);
  float dRim = ell(uv - vec2(0.0, 0.28), vec2(0.56, 0.14));
  float d = min(min(dStem, dFoot), min(dBowl, dRim));

  // How wide the metal is at this height, to lay a rounded highlight across it.
  float bowlW = 0.56 * sqrt(max(1.0 - pow(abs((y - 0.28) / 0.38), 2.0), 0.02));
  float hw = y < -0.78 ? 0.5 : (y > -0.1 ? bowlW : max(w, 0.06));
  float ux = clamp(uv.x / hw, -1.0, 1.0);
  float lit = exp(-pow(abs((ux + 0.45) / 0.22), 2.0));
  vec3 col = mix(c0, c1, 0.85 * p_shine * lit);
  col = mix(col, c2, 0.75 * smoothstep(0.2, 1.0, ux));
  col = mix(col, c1, 0.8 * stroke(dRim, 0.014));
  col = mix(col, c2 * 0.45, fill(ell(uv - vec2(0.0, 0.28), vec2(0.5, 0.115))));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The wax pool in the cup: a flat oval of clear wax. Rings spread out from a point that slides along the oval
 * (slosh, -1..1 across the pool); amp is how tall they are (0 is mirror-flat), freq how many fit across the pool
 * and phase moves them outward. A bright glint rides on the sliding side.
 */
export const waxPool = defineShape({
  name: 'shadow-liminal-wax-pool',
  about: 'The oval surface of clear wax in a cup, with ripples spreading from a sliding point and a glint on it.',
  params: { slosh: 0, amp: 1, freq: 2.5, phase: 0, warm: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = (uv - vec2(0.0, 0.28)) / vec2(0.5, 0.115);
  float d = (length(e) - 1.0) * 0.115;
  vec2 from = vec2(p_slosh * 0.55, 0.0);
  float r = length((e - from) * vec2(1.0, 1.7));
  float m = abs(fract(r * p_freq - p_phase) - 0.5);
  float crest = (0.5 - m) / max(p_freq, 0.1);
  float weight = p_amp * (1.0 - 0.55 * smoothstep(0.3, 1.5, r));
  float ring = stroke(crest * 0.115, 0.14 * weight * 0.115) * step(0.01, weight);
  // The surface is a little deeper, so a shade darker, on the side the wax has slid to.
  vec3 col = c0;
  float warm = 1.0 - smoothstep(0.0, 0.6, length((e - vec2(0.0, 0.1)) * vec2(1.0, 1.5)));
  col = mix(col, c2, 0.55 * p_warm * warm);
  col = mix(col, c1, 0.9 * ring);
  float glint = fill(((length((e - vec2(-0.1 + 0.9 * p_slosh, -0.3)) / vec2(0.2, 0.1)) - 1.0) * 0.03));
  col = mix(col, c1, glint);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The black wick standing in the wax, with a bent top. hot lights its tip from c1. */
export const candleWick = defineShape({
  name: 'shadow-liminal-candle-wick',
  about: 'A short black wick with a bent tip standing in a cup; the tip can glow from a lit end.',
  params: { hot: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.y - 0.27) / 0.33, 0.0, 1.0);
  float bend = 0.05 * t * t;
  float d = max(abs(uv.x - bend) - 0.036, max(uv.y - 0.6, 0.27 - uv.y));
  vec3 col = mix(c0, c2, 0.85 * (1.0 - smoothstep(-0.036, -0.012, uv.x - bend)));
  col = mix(col, c1, p_hot * smoothstep(0.55, 1.0, t));
  return vec4(inked(col, d), fill(d));
}`,
});
