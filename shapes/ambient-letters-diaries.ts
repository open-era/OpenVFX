// Shapes for the fountain pen: a sheet of paper, an ink thread that thins into dashes, and the nib that draws it.
// Colours come only from c0, c1 and c2 (the layer's colour roles).
import { defineShape } from '../core/define.ts';

/** A sheet of paper with ruled lines and fibres. c0 the paper (lightened), c1 the rules. hw, hh in units; the quad's half-size must equal hw; shrink 0..1 closes it. */
export const paperSheet = defineShape({
  name: 'ambient-letters-diaries-paper-sheet',
  about: 'A rounded sheet with faint ruled lines. c0 the paper, lightened; c1 the rules. hw and hh are its half-size in units; rules is how many lines.',
  params: { hw: 1.8, hh: 1.2, corner: 0.12, rules: 4, shrink: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float S = p_hw;
  vec2 q = uv * S;
  float k = max(p_shrink, 0.001);
  vec2 b = vec2(p_hw, p_hh) * k;
  float cr = max(0.001, min(p_corner * k, min(b.x, b.y) - 0.001));
  vec2 e = abs(q) - (b - cr);
  float d = (length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - cr) / S;
  float ry = abs(fract((q.y / max(b.y, 0.01)) * p_rules * 0.5 + 0.5) - 0.5);
  float rule = (1.0 - smoothstep(0.012, 0.03, ry)) * step(0.5, p_rules) * step(abs(q.x), b.x - 0.2);
  float fibre = vnoise(vec2(q.x * 14.0, q.y * 40.0) + PLAY * 9.0);
  vec3 paper = mix(c0, vec3(1.0), 0.4);
  paper = mix(paper, c1, 0.5 * smoothstep(0.1, 1.0, 0.5 - 0.5 * uv.y * (b.y / max(b.y, 0.01)) + 0.35 * (1.0 - uv.x)));
  vec3 rgb = mix(paper, c1, clamp(rule * 0.45 + smoothstep(0.6, 0.9, fibre) * 0.08, 0.0, 0.6));
  return vec4(inked(rgb, d), fill(d));
}`,
});

/**
 * An ink thread laid along a wavy line from x = -half to +half. It is drawn between tail and head (0..1 along the
 * line), keeps its width until run (0..1), then thins into dashes that shorten toward the end.
 * c0 the ink, c1 the wet sheen, c2 the darker edge of the thread.
 */
export const inkThread = defineShape({
  name: 'ink-thread',
  about: 'A glossy ink line along a wave. head and tail 0..1 along it; width in units; run 0..1 is where the ink runs low and it thins into dashes (1 for never); sheen 0..1 is the gloss. c0 ink, c1 sheen, c2 edge. span is the quad half-size in units.',
  params: { head: 1, tail: 0, run: 0.6, width: 0.1, sheen: 0.7, amp: 0.3, waves: 2, half: 1.5, span: 1.9 },
  glsl: `float wave(float x) {
  float k = p_waves * 3.14159265 / p_half;
  return p_amp * (sin(k * x) + 0.35 * sin(2.3 * k * x + 1.0));
}
float waveSlope(float x) {
  float k = p_waves * 3.14159265 / p_half;
  return p_amp * k * (cos(k * x) + 0.805 * cos(2.3 * k * x + 1.0));
}
vec4 shape(vec2 uv) {
  float S = p_span;
  vec2 q = uv * S;
  float xa = -p_half + p_tail * 2.0 * p_half;
  float xb = -p_half + p_head * 2.0 * p_half;
  float xr = -p_half + p_run * 2.0 * p_half;
  float f = wave(q.x);
  float sl = waveSlope(q.x);
  float dy = (q.y - f) / sqrt(1.0 + sl * sl);
  float dxClip = max(max(xa - q.x, q.x - xb), 0.0);
  // Past the run point the ink runs low: dashes that get shorter and thinner.
  float over = max(q.x - xr, 0.0);
  float span = max(p_half - xr, 0.15);
  float low = clamp(over / span, 0.0, 1.0) * step(p_run, 0.995);
  float per = 0.2;
  float loc = mod(over, per);
  float duty = mix(0.85, 0.2, low) * per;
  float dxDash = step(0.0001, low) * max(0.0, min(loc - duty, per - loc));
  float w = p_width * mix(1.0, 0.6, low);
  float dx = max(dxClip, dxDash);
  float dist = (length(vec2(dx, dy)) - w * 0.5) / S;
  float small = w / S;
  float s = dy / max(w * 0.5, 1e-4);
  float gloss = smoothstep(0.1, 0.3, s) * (1.0 - smoothstep(0.5, 0.75, s));
  float edge = smoothstep(0.7, 1.0, abs(s));
  float wet = (1.0 - smoothstep(0.0, 0.35, xb - q.x));
  vec3 rgb = mix(c0 * 0.55, c2 * 0.45, edge * 0.55);
  rgb = mix(rgb, c1, clamp((gloss * 0.85 + wet * 0.25) * p_sheen, 0.0, 0.95));
  float ink = dist * max(1.0, 0.1 / max(small, 1e-4));
  return vec4(inked(rgb, ink), fillw(dist, small * 2.0) * smoothstep(0.0, 0.08, xb - xa));
}`,
});

/** A fountain pen's nib and barrel, tip at the centre, leaning up and to the right. c0 the nib, c1 the barrel. */
export const penNib = defineShape({
  name: 'pen-nib',
  about: 'A pen with its tip at the centre, leaning toward the upper right by ang radians. c0 the nib, c1 the barrel; len is its length in units.',
  params: { ang: 0.95, len: 0.9, span: 0.9 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
vec4 shape(vec2 uv) {
  float S = p_span;
  vec2 q = uv * S;
  vec2 dir = vec2(cos(p_ang), sin(p_ang));
  float L = p_len;
  float dn = seg(q, vec2(0.0), dir * 0.3 * L, 0.012, 0.075 * L);
  float db = seg(q, dir * 0.28 * L, dir * L, 0.08 * L, 0.115 * L);
  float d = min(dn, db) / S;
  float small = 0.08 * L / S;
  vec3 rgb = dn < db ? c0 : c1;
  float ink = d * max(1.0, 0.1 / max(small, 1e-4));
  return vec4(inked(rgb, ink), fillw(d, small * 2.0));
}`,
});
