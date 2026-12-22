import { defineShape } from '../core/define.ts';

/** The knitted band tied around the post: ribbed knit panels, big V stitches and a twisted cable in the middle. */
export const scarfKnot = defineShape({
  name: 'scarf-knot',
  about: 'A rounded band of ribbed knitted wool with V stitches and a central cable braid.',
  params: { ribs: 3, rows: 2.2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(vec2(uv.x, uv.y * 1.06)) - vec2(0.70, 0.55);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.25;
  float ribs = max(p_ribs, 1.0);
  float t = (uv.y * 0.5 + 0.5) * ribs;
  float ci = floor(t);
  float tc = fract(t);
  float ax = abs(tc - 0.5) * 2.0;
  float alt = step(0.5, fract(ci * 0.5) * 2.0);
  float tr = fract(uv.x * p_rows + p_phase);
  float armD = abs(tr - (0.16 + ax * 0.72));
  float yarn = 1.0 - smoothstep(0.20, 0.50, armD);
  float valley = smoothstep(0.62, 1.0, ax);
  vec3 base = mix(c0, c1, alt * 0.80);
  vec3 col = mix(base, mix(base, c1, 0.55), valley * 0.80);
  col = mix(col, mix(base, c0, 0.62), yarn * 0.90);
  float centre = ribs * 0.5;
  float cable = 1.0 - smoothstep(0.36, 0.52, abs(t - centre));
  float rope = abs(fract(uv.x * p_rows * 0.5 + (t - centre) * 0.42 + p_phase) - 0.5) * 2.0;
  vec3 cableCol = mix(c2, c1, smoothstep(0.30, 0.80, rope));
  col = mix(col, cableCol, cable * 0.95);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Loose tassel strands at the free end of the scarf, swaying in the breeze. uv.x runs root (-1) to tip (+1). */
export const scarfFringe = defineShape({
  name: 'scarf-fringe',
  about: 'A row of chunky yarn tassel strands streaming out from a knitted scarf end.',
  params: { strands: 7, phase: 0, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float tx = (uv.x + 1.0) * 0.5;
  float txc = clamp(tx, 0.0, 1.0);
  float strands = max(p_strands, 2.0);
  float st = (uv.y * 0.5 + 0.5) * strands;
  float si = floor(st);
  float sl = fract(st) - 0.5;
  sl -= (0.03 + 0.17 * txc) * sin(6.2831853 * (2.0 * U) + si * 1.7 + p_phase) * p_sway;
  float lenK = 0.80 + 0.20 * sin(si * 2.3 + p_phase * 2.0);
  float hwSt = 0.30 * (1.0 - 0.55 * txc);
  float dSu = (abs(sl) - hwSt) / (0.5 * strands);
  float dEnd = 2.0 * (tx - lenK);
  float d = max(max(dSu, dEnd), -1.0 - uv.x);
  vec3 col = mix(c0, c1, step(0.5, fract(si * 0.5) * 2.0));
  col = mix(col, c1, 0.30 * (1.0 - smoothstep(-0.25, 0.25, sl)));
  return vec4(col, fill(d));
}`,
});

/**
 * The shadow the post and the streaming scarf leave on the floor: a soft oval under the post at p_postU and a
 * tapering band across the floor that follows the scarf's depth curve (p_zbow, p_zcurl) as it sways in the breeze.
 */
export const scarfShadow = defineShape({
  name: 'scarf-shadow',
  about: 'A soft ground shadow: an oval under a post and a tapering wavy band under a scarf, swaying with the wind.',
  params: { postU: -0.88, postRx: 0.09, postRy: 0.22, x0: -0.88, x1: 0.65, thick: 0.22, zbow: 0.56, zcurl: 0.26, cycles: 2, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp((uv.x - p_x0) / max(p_x1 - p_x0, 1e-3), 0.0, 1.0);
  float inside = step(0.0, uv.x - p_x0) * step(uv.x - p_x1, 0.0);
  float zc = (p_zbow * (0.35 + 0.65 * s) * sin(3.14159265 * s * 0.9)
    + p_zcurl * sin(6.2831853 * (p_cycles * U - 1.2 * s) + p_phase)) * s;
  float halfW = p_thick * pow(max(sin(3.14159265 * s), 0.0), 0.45) * (0.75 + 0.25 * s);
  float band = fill(abs(uv.y + zc) - halfW) * inside;
  vec2 dp = (uv - vec2(p_postU, 0.0)) / vec2(max(p_postRx, 0.02), max(p_postRy, 0.02));
  float post = fill((length(dp) - 1.0) * min(p_postRx, p_postRy)) * step(0.002, p_postRx);
  return vec4(c0, max(band, post));
}`,
});
