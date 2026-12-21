import { defineShape } from '../core/define.ts';

// All three coats sample the same deformed surface, even after the rows separate.
export const scanlineJelly = defineShape({
  name: 'scanline-jelly',
  about: 'A trembling gel cap sliced into retracting, laterally displaced scanlines.',
  params: { rows: 12, swing: 0.12, phase: 0, sweep: 0.5, slide: 0.5, gap: 0.2, coat: 0, gloss: 1, wing: 0, strip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = U;
  float wave = t * 17.0 + p_phase;
  float spring = p_swing * (1.0 - smoothstep(0.08, 0.78, t));
  float squash = spring * sin(wave);
  float y = (uv.y * 1.55 + 0.70) / (1.0 + squash) - 0.70;
  float row = (0.93 - y) * p_rows / 1.72;
  float index = floor(row);
  float seed = hash21(vec2(index + 5.0, PLAY * 13.0));
  float side = mod(index, 2.0) * 2.0 - 1.0;
  float part = step(0.0, side * p_strip) * step(0.0, uv.x * p_wing);
  float start = 0.12 + clamp(index / (p_rows - 1.0), 0.0, 1.0) * p_sweep + 0.075 * seed;
  float cut = smoothstep(start, start + 0.29, t);
  float scan = smoothstep(start - 0.09, start + 0.06, t);
  float dx = side * p_slide * (1.0 - (1.0 - cut) * (1.0 - cut)) * (0.58 + 0.40 * seed);
  float sway = spring * (y + 0.72) * sin(wave - 1.9 * y) * 0.55;
  float span = (1.0 - 0.76 * squash + spring * sin(wave + 4.0 * y) * 0.35) * (1.0 - cut * cut);
  float x = (uv.x * 1.62 - dx - sway) / max(0.008, span);

  // Round shoulders, a flared skirt and a nearly level foot.
  float w = 0.94 - 0.14 * y;
  vec2 q = vec2(x / w, (y - 0.04) / 0.86);
  float dome = length(vec2(q.x, max(q.y, 0.0))) - 1.0;
  float foot = length(vec2(max(abs(q.x) - 0.65, 0.0), min(q.y + 0.55, 0.0))) - 0.35;
  float skin = max(dome, foot);
  float band = abs(fract(row) - 0.5);
  float thick = 0.5 * (1.0 - scan * p_gap) * (1.0 - cut * cut);
  float stripe = (band - thick) * 1.72 / p_rows;
  float d = max(skin * span, mix(-0.18, stripe, smoothstep(0.0, 0.22, scan)));
  float mask = part * fillw(d, 0.15) * (1.0 - smoothstep(0.955, 0.995, cut));
  float rim = 1.0 - smoothstep(0.01, 0.18, -skin);
  float belly = smoothstep(-0.72, 0.68, y - 0.25 * x);
  float pool = 1.0 - smoothstep(0.0, 0.26, abs(y + 0.53 - 0.25 * x * x));
  if (p_coat < 0.5) {
    vec3 gel = mix(c1, c0, 0.15 + 0.8 * belly);
    gel = mix(gel, c2, 0.62 * pool + 0.25 * rim);
    float density = EDGE > 0.2 ? 0.49 + 0.25 * pool + 0.23 * rim : 1.0;
    return vec4(inked(gel, skin * 1.5), mask * density);
  }
  if (p_coat < 1.5) {
    vec2 shine = vec2(q.x + q.y - 0.08, q.y - q.x - 1.09) * 0.707;
    float fleck = length(vec2(shine.x * 0.39, shine.y + 0.55 * shine.x * shine.x)) - 0.104 * p_gloss;
    fleck = min(fleck, length(q - vec2(-0.76, 0.21)) - 0.062 * p_gloss);
    float arc = abs(skin + 0.086) - 0.026 * p_gloss;
    arc = max(arc, 0.23 - abs(q.x) - 0.32 * q.y);
    float bead = abs(length(q - vec2(0.38, -0.16)) - 0.104) - 0.018 * p_gloss;
    bead = min(bead, length(q - vec2(0.24, 0.02)) - 0.037 * p_gloss);
    float spec = min(min(fleck, bead), arc);
    return vec4(mix(c1, c0, smoothstep(-0.6, 0.48, y - x)), mask * fillw(spec, 0.06));
  }
  float line = abs(fract(row) - 0.5 + thick * 0.68) - 0.24 * thick;
  float ridge = fillw(line * 1.72 / p_rows, 0.045);
  float front = scan * (1.0 - smoothstep(0.16, 0.9, cut));
  float lit = max(ridge * (0.28 + 0.72 * scan), front * 0.59);
  if (EDGE <= 0.2) lit = max(ridge * smoothstep(0.01, 0.3, scan), step(0.82, front));
  return vec4(mix(c0, c1, ridge), mask * lit);
}`,
});
