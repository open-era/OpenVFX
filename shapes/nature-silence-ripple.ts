import { defineShape } from '../core/define.ts';

/** An expanding silence ripple on the ground: a bright ragged crest with a muted wake trailing inside it. */
export const hushRipple = defineShape({
  name: 'silence-ripple',
  about: 'An expanding ground ripple: a bright ragged crest ring with a soft muted wake trailing behind the front.',
  params: { scale: 4, front: 0, width: 0.34, wobble: 0.16, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float scale = max(p_scale, 0.01);
  float inv = 1.0 / scale;
  float ru = length(uv);
  vec2 q = uv * scale;
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  // Ragged edge wrung around the ring: sampled on a circle so it closes on itself.
  float rag = fbm(dir * 2.4 + vec2(p_salt * 9.0, ru * 0.7 + p_front * 0.12)) - 0.5;
  float fu = p_front * inv;
  float wu = max(p_width, 0.01) * inv;
  float edge = fu + rag * 2.0 * p_wobble * inv;
  float xu = edge - ru;                       // > 0 inside the ripple behind the crest, < 0 ahead of it
  float on = step(0.012, p_width) * step(0.02, p_front);
  if (EDGE > 0.2) {
    // Soft themes: a glowing crest rolling over a mottled muted wake.
    float mott = 0.72 + 0.28 * fbm(q * 1.9 + vec2(p_salt * 6.0, T * 0.35));
    float ridge = exp(-(xu - 0.05 * wu) * (xu - 0.05 * wu) / (0.25 * wu * wu));
    float core = exp(-(xu - 0.02 * wu) * (xu - 0.02 * wu) / (0.034 * wu * wu));
    float haloA = halo(max(abs(xu - 0.05 * wu) - 0.5 * wu, 0.0), wu * 1.3) * 0.34 * EDGE;
    float wake = smoothstep(-0.05 * wu, 0.45 * wu, xu) * (1.0 - smoothstep(1.1 * wu, 3.0 * wu, xu)) * mott * 0.42;
    float aCrest = clamp(ridge + haloA, 0.0, 1.0);
    float a = max(wake, aCrest) * on;
    vec3 crestCol = mix(c0, c1, clamp(core, 0.0, 1.0));
    vec3 col = mix(c2, crestCol, clamp(aCrest / max(a, 1e-3), 0.0, 1.0));
    return vec4(col, a);
  }
  // Flat themes: crisp solid bands, the muted wake trailing as a solid band behind the crest.
  float halfW = max(wu * 0.5, 0.5 * PIXEL);
  float dCrest = abs(xu - 0.02 * wu) - halfW;
  float crest = fill(dCrest) * on;
  float dHot = abs(xu - 0.01 * wu) - max(halfW * 0.42, 0.5 * PIXEL);
  float hotBand = fill(dHot) * on;
  float tailEdge = max(wu * 1.9 * (0.8 + 0.4 * (rag + 0.5)), 0.5 * PIXEL);
  float dWake = max(-xu, xu - tailEdge);
  float wakeBand = fill(dWake) * on;
  vec3 col = c2;
  if (crest > 0.5) col = c1;
  if (hotBand > 0.5 && crest > 0.5) col = c0;
  return vec4(col, max(crest, wakeBand));
}`,
});
