import { defineShape } from '../core/define.ts';

/** One dimming front on the ground: a hot crest ridge with a dark, ragged shadow veil trailing inward behind it. */
export const dimWave = defineShape({
  name: 'dim-wave',
  about: 'An expanding ground wave: a bright crest ridge over a dark, ragged shadow veil trailing behind the front.',
  params: { scale: 4, front: 0, width: 0.44, tail: 2.6, life: 1, wobble: 0.3, hot: 1, halo: 1, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float scale = max(p_scale, 0.01);
  float inv = 1.0 / scale;
  float ru = length(uv);
  vec2 q = uv * scale;
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  // Ragged edge wrung around the ring: sampled on a circle so it closes on itself.
  float rag = fbm(dir * 2.4 + vec2(p_salt * 9.0, ru * 0.8 + p_front * 0.2)) - 0.5;
  float edge = p_front + rag * 2.0 * p_wobble;
  float xu = edge * inv - ru;                 // > 0 behind the front, < 0 ahead of it
  float wu = max(p_width, 0.008) * inv;
  float tu = max(p_tail * p_life, 0.001) * inv;
  float on = step(0.008, p_width) * step(0.02, p_life);
  if (EDGE > 0.2) {
    // Soft themes: a glowing crest that rolls over a mottled shadow veil.
    float mott = 0.72 + 0.28 * fbm(q * 2.2 + vec2(p_salt * 7.0, T * 0.38));
    float streak = 0.84 + 0.16 * fbm(vec2(ang * 2.6, ru * 3.2) + vec2(p_salt * 5.0 + 2.3, 1.7));
    float ridge = exp(-(xu - 0.06 * wu) * (xu - 0.06 * wu) / (0.25 * wu * wu));
    float core = exp(-(xu * xu) / (0.032 * wu * wu));
    float haloA = halo(max(abs(xu - 0.06 * wu) - 0.5 * wu, 0.0), wu * 1.4) * 0.42 * p_halo * EDGE;
    float tailMask = smoothstep(-0.15 * wu, 0.35 * wu, xu) * (1.0 - smoothstep(0.6 * tu, tu, xu));
    float aVeil = tailMask * mott * streak * p_life * 0.86;
    vec3 veilCol = mix(c2, c1, 0.1 * mott);
    vec3 crestCol = mix(c1, c0, clamp(core * p_hot, 0.0, 1.0));
    float aCrest = clamp(ridge + haloA, 0.0, 1.0);
    float a = max(aVeil, aCrest) * on;
    vec3 col = mix(veilCol, crestCol, clamp(aCrest / max(a, 1e-3), 0.0, 1.0));
    return vec4(col, a);
  }
  // Flat themes: crisp solid bands, the dark veil shrinking away instead of fading.
  float halfW = max(wu * 0.5, 0.5 * PIXEL);
  float dCrest = abs(xu - 0.02 * wu) - halfW;
  float crest = fill(dCrest) * on;
  float dHot = abs(xu + 0.02 * wu) - max(halfW * 0.42, 0.5 * PIXEL);
  float hotBand = fill(dHot) * step(0.35, p_hot);
  float tailEdge = max(tu * (0.72 + 0.5 * (rag + 0.5)), 0.5 * PIXEL);
  float dVeil = max(-xu - 0.02 * wu, xu - tailEdge);
  float veil = fill(dVeil) * on * step(0.04, p_life);
  vec3 col = c2;
  if (hotBand > 0.5 && crest > 0.5) col = c0;
  else if (crest > 0.5) col = c1;
  return vec4(col, max(crest, veil));
}`,
});

/** The lit patch of stage floor ahead of the dimming front, eaten away as the front reaches it. */
export const stagePool = defineShape({
  name: 'stage-pool',
  about: 'The lit patch of stage floor ahead of an expanding dimming front, swallowed as the front reaches it.',
  params: { scale: 4, front: 0, width: 0.44, reach: 2.4, wobble: 0.3, salt: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float scale = max(p_scale, 0.01);
  float inv = 1.0 / scale;
  float ru = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float rag = fbm(dir * 2.4 + vec2(p_salt * 9.0, ru * 0.8 + p_front * 0.2)) - 0.5;
  float edgeU = (p_front + rag * 2.0 * p_wobble + p_width * 0.45) * inv;
  float reachU = p_reach * inv;
  float span = max(reachU - edgeU, 0.001);
  float heat = 1.0 - clamp((ru - edgeU) / span, 0.0, 1.0);
  if (EDGE > 0.2) {
    float pool = fbm(uv * 3.1 + vec2(p_salt * 5.0, 2.0)) - 0.5;
    float lit = smoothstep(edgeU - 0.006, edgeU + 0.03, ru) * (1.0 - smoothstep(reachU * 0.76, reachU, ru));
    float a = lit * (0.72 + 0.28 * smoothstep(-0.25, 0.25, pool)) * 0.92;
    vec3 col = mix(c0, c1, clamp(heat * 0.85 + pool * 0.25, 0.0, 1.0));
    return vec4(col, a);
  }
  float d = max(edgeU - ru, ru - reachU);
  return vec4(mix(c0, c1, step(0.55, heat)), fill(d));
}`,
});

/** A stage lectern on a stepped dais: tapered pedestal, slanted top slab and a slim microphone. */
export const podium = defineShape({
  name: 'podium',
  about: 'A stage lectern on a stepped dais with a slanted top slab and a slim microphone.',
  params: { slant: 0.11 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.12;
  float x = p.x, y = p.y;
  float dBase = max(abs(x) - 0.86, max(-0.95 - y, y + 0.74));
  float dStep = max(abs(x) - 0.68, max(-0.95 - y, y + 0.58));
  float t = clamp((y + 0.58) / 0.86, 0.0, 1.0);
  float bw = mix(0.36, 0.27, t);
  float dBody = max(abs(x) - bw, max(-0.58 - y, y - 0.28));
  vec2 q = rot2(-p_slant) * vec2(x, y - 0.38);
  float dTop = max(abs(q.x) - 0.47, abs(q.y) - 0.1);
  float dStem = max(abs(x - 0.19) - 0.026, max(0.4 - y, y - 0.86));
  float dHead = length(vec2(x - 0.19, y - 0.9)) - 0.085;
  float d = min(min(min(dBase, dStep), dBody), min(min(dTop, dStem), dHead));
  float lit = clamp(1.0 - (x / max(bw, 0.05)) * 0.42, 0.0, 1.0);
  if (EDGE < 0.2) lit = step(0.45, lit);
  vec3 col = mix(c1, c0, lit);
  if (y < -0.55) col = mix(c1, c0, lit * 0.55);
  if (y > 0.28) col = c2;
  if (dStem <= 0.0) col = c1;
  if (dHead <= 0.0) col = c0;
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
