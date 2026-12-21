import { defineShape } from '../core/define.ts';

/** Shared rounded-box signed distance, inlined in each shape's GLSL (positive outside, negative inside). */
const SD_ROUND_BOX = `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}`;

/**
 * The glass tank in elevation: a thick bevelled rim, a tinted back panel and a soft diagonal
 * reflection. Drawn first, behind the liquid and the panes.
 */
export const glassDipTank = defineShape({
  name: 'glass-dip-tank',
  about: 'A rectangular glass tank seen from the front: bevelled rim, shaded back panel and reflection streaks.',
  params: {},
  glsl: `${SD_ROUND_BOX}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float dOut = sdRoundBox(q, vec2(0.94 * ASPECT, 0.94), 0.075);
  float dIn = sdRoundBox(q, vec2(0.85 * ASPECT, 0.85), 0.03);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  // Thick glass rim: bright toward the upper left, with a hot highlight along the top.
  float across = clamp(0.5 + 0.27 * (q.x / (0.94 * ASPECT)) + 0.42 * (q.y / 0.94), 0.0, 1.0);
  vec3 rim = mix(c1, c0, 0.2 + 0.68 * across);
  float topHi = smoothstep(0.25, 0.9, q.y / 0.94) * smoothstep(-0.075, 0.0, dOut + 0.01);
  rim = mix(rim, c2, 0.72 * topHi);
  float innerEdge = smoothstep(-0.045, 0.0, dIn);
  rim = mix(rim, c2, 0.34 * innerEdge * smoothstep(-0.2, 0.85, q.y / 0.94));
  // Back panel: cool glass tint with two diagonal reflection streaks.
  float back = smoothstep(-0.45, 0.85, q.y / 0.94);
  vec3 panel = mix(c1, c0, 0.1 + 0.22 * back);
  float diag = q.x * 0.62 + q.y * 0.78;
  float s1 = 1.0 - smoothstep(0.0, 0.07, abs(diag - 0.15));
  float s2 = 1.0 - smoothstep(0.0, 0.04, abs(diag + 0.42));
  panel = mix(panel, c2, clamp(0.2 * s1 + 0.12 * s2, 0.0, 0.5));
  float cavity = fillw(dIn, 0.09);
  vec3 col = mix(rim, panel, cavity);
  float op = mix(0.94, 0.4, cavity * soft);
  return vec4(inked(col, dOut), fill(dOut) * op);
}`,
});

/**
 * The liquid body inside the tank, with a wavy surface that carries up to four sets of outgoing
 * ripple waves from the panes dipping through it. Same quad and cavity as the tank.
 */
export const glassDipLiquid = defineShape({
  name: 'glass-dip-liquid',
  about: 'Liquid filling the tank to a wavy surface, with travelling ripples from four contact points and a bright surface line.',
  params: {
    level: 0.195,
    amp: 0.01,
    phase: 0,
    r1x: -0.5, r1a: 0, r1p: 0,
    r2x: 0, r2a: 0, r2p: 0,
    r3x: 0.5, r3a: 0, r3p: 0,
    r4x: 0.5, r4a: 0, r4p: 0,
  },
  glsl: `${SD_ROUND_BOX}
float dipWave(float uvx, float cx, float cxAmp, float phase) {
  float dx = abs(uvx - cx);
  return cxAmp * exp(-dx * 5.0) * sin(dx * 42.0 - phase);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float dIn = sdRoundBox(q, vec2(0.85 * ASPECT, 0.85), 0.03);
  float surf = p_level + p_amp * sin(uv.x * 5.2 + p_phase)
    + dipWave(uv.x, p_r1x, p_r1a, p_r1p)
    + dipWave(uv.x, p_r2x, p_r2a, p_r2p)
    + dipWave(uv.x, p_r3x, p_r3a, p_r3p)
    + dipWave(uv.x, p_r4x, p_r4a, p_r4p);
  float below = surf - uv.y;
  float cav = fillw(dIn, 0.085);
  float surfMask = smoothstep(0.0, 0.012, below);
  float cov = cav * surfMask;
  // Depth tint from the lit surface down into the darker body.
  float deep = clamp(below * 0.62, 0.0, 1.0);
  vec3 body = mix(c0, c1, 0.12 + 0.82 * deep);
  // Bright lit band under the surface, and two lighter crest lines that follow the waves below it.
  float band = exp(-max(below, 0.0) * 5.5);
  body = mix(body, c2, 0.5 * band);
  float crest = exp(-abs(below - 0.13) * 13.0);
  body = mix(body, c2, 0.3 * crest * smoothstep(0.0, 0.025, below));
  float echo = exp(-abs(below - 0.27) * 16.0);
  body = mix(body, c2, 0.16 * echo * smoothstep(0.0, 0.03, below));
  // Bright line on the liquid surface itself.
  float line = 1.0 - smoothstep(0.0, 0.07, max(below, 0.0));
  vec3 col = mix(body, c2, 0.92 * line);
  float op = EDGE > 0.2 ? 0.8 : 1.0;
  return vec4(col, cov * op);
}`,
});

/**
 * One glass pane: a rounded beveled plate with sliding diagonal reflections, a wet tint below the
 * liquid surface and a bright meniscus where it crosses. Drawn over the liquid, so the submerged
 * part looks tinted and the waterline shows on the glass.
 */
export const glassDipPane = defineShape({
  name: 'glass-dip-pane',
  about: 'A rectangular glass pane with bevelled edge, sliding diagonal reflections, wet tint below its waterline and a bright meniscus.',
  params: { s0: 2, sk: 0, gleam: 0, gw: 0.13, sheen: 0 },
  glsl: `${SD_ROUND_BOX}
vec4 shape(vec2 uv) {
  float a = max(ASPECT, 0.05);
  vec2 q = vec2(uv.x * a, uv.y);
  float d = sdRoundBox(q, vec2(0.93 * a, 0.93), 0.05);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float inside = fillw(d, 0.07);
  // Glass body: accent-tinted glass with a diagonal shade, brighter where the pane turns to the light.
  float grad = clamp(0.5 + 0.36 * uv.x - 0.24 * uv.y + 0.34 * p_sheen, 0.0, 1.0);
  vec3 tint = mix(c1, c0, 0.08 + 0.3 * grad);
  // Two parallel diagonal reflection bars slide across the glass as it turns.
  float line = q.x * 0.78 + q.y * 0.62;
  float bar1 = 1.0 - smoothstep(p_gw * 0.3, p_gw, abs(line - p_gleam));
  float bar2 = 1.0 - smoothstep(p_gw * 0.12, p_gw * 0.45, abs(line - p_gleam - 0.36));
  tint = mix(tint, c2, clamp(0.72 * bar1 + 0.4 * bar2, 0.0, 0.9));
  // Wet part below the liquid surface line: takes the liquid's main colour with a soft glow under the surface.
  float sline = p_s0 - p_sk * uv.x;
  float below = sline - uv.y;
  float wet = smoothstep(-0.02, 0.02, below);
  vec3 wetTint = mix(tint, c0, 0.48);
  float under = (1.0 - smoothstep(0.0, 0.16, below)) * step(0.0, below);
  wetTint = mix(wetTint, c2, 0.28 * under);
  vec3 col = mix(tint, wetTint, wet);
  // Bevelled cut rim, bright toward top left, catch light from the sheen.
  float rim = smoothstep(-0.07, 0.0, d);
  float lit = clamp(0.42 + 0.32 * uv.x + 0.42 * uv.y + 0.25 * p_sheen, 0.0, 1.0);
  vec3 rimCol = mix(c1, c2, lit);
  col = mix(col, rimCol, 0.9 * rim);
  // Bright meniscus line where the pane breaks the liquid surface.
  float wave = 0.014 * sin(uv.x * 9.0 + p_gleam * 4.0);
  float men = (1.0 - smoothstep(0.0, 0.055, abs(uv.y - sline - wave))) * smoothstep(-0.12, 0.0, d);
  col = mix(col, c2, 0.95 * men);
  // See-through glass in soft themes; a solid painted plate in flat ones.
  float baseAlpha = mix(0.95, 0.44, soft);
  float wetAlpha = mix(0.95, 0.76, soft);
  float alpha = mix(baseAlpha, wetAlpha, wet);
  alpha = mix(alpha, 0.97, rim);
  alpha = mix(alpha, 1.0, men);
  float op = mix(1.0, alpha, soft);
  return vec4(inked(col, d), inside * op);
}`,
});
