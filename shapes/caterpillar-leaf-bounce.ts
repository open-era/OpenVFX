import { defineShape } from '../core/index.ts';

/** One plump ringed segment of a caterpillar: body, darker side band, top gloss and a little proleg. */
export const caterpillarSegment = defineShape({
  name: 'caterpillar-segment',
  about: 'A rounded caterpillar body segment with a darker band, a soft top highlight and one small foot.',
  params: { band: 0.2, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float body = (length(q / vec2(0.87, 0.78)) - 1.0) * 0.77;
  float foot = min(length(q - vec2(-0.34, -0.78)) - 0.16, length(q - vec2(0.30, -0.78)) - 0.16);
  float d = min(body, foot);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.44, 0.24, body)));
  float stripe = abs(q.x - 0.04 + 0.16 * q.y) - p_band;
  col = mix(col, c1, fillw(stripe, 0.10) * fill(body + 0.12));
  vec2 hi = q - vec2(-0.34, 0.32);
  float gloss = (length(hi / vec2(0.25, 0.17)) - 1.0) * 0.17;
  col = mix(col, c2, fillw(gloss, 0.10) * p_gloss * fill(body + 0.16));
  col = mix(col, c1, fill(foot) * (1.0 - fill(body + 0.10)));
  return vec4(inked(col, d), fill(d));
}`,
});

/** A rounded caterpillar head with a face plate, a bright eye and two short antennae. */
export const caterpillarHead = defineShape({
  name: 'caterpillar-head',
  about: 'A round caterpillar head with a lighter face plate, a bright eye and two stubby antennae.',
  params: { antenna: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.14;
  float stalkL = max(abs(q.x + 0.28 + 0.20 * (q.y - 0.56)) - 0.07, abs(q.y - 0.60) - 0.25 * p_antenna);
  float stalkR = max(abs(q.x - 0.30 - 0.16 * (q.y - 0.56)) - 0.07, abs(q.y - 0.60) - 0.25 * p_antenna);
  float tipL = length(q - vec2(-0.40, 0.86)) - 0.11;
  float tipR = length(q - vec2(0.36, 0.86)) - 0.11;
  float ant = min(min(stalkL, stalkR), min(tipL, tipR));
  float head = (length((q - vec2(0.0, -0.04)) / vec2(0.80, 0.77)) - 1.0) * 0.77;
  float d = min(ant, head);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(-0.44, 0.26, head)));
  vec2 fq = q - vec2(0.10, -0.16);
  float plate = (length(fq / vec2(0.47, 0.42)) - 1.0) * 0.44;
  col = mix(col, c1, fillw(plate, 0.12) * fill(head + 0.12));
  vec2 eq = q - vec2(0.28, 0.16);
  float eye = length(eq / vec2(0.17, 0.17)) - 1.0;
  col = mix(col, c2, fillw(eye * 0.17, 0.08) * fill(head + 0.12));
  col = mix(col, c0, fill(ant) * (1.0 - fill(head + 0.04)));
  return vec4(inked(col, d), fill(d));
}`,
});
