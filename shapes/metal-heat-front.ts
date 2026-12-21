import { defineShape } from '../core/define.ts';

// Shapes for the metal heat front: a metal bar that carries a travelling heat front, the white-hot head riding
// that front, a ground heat pool beneath the bar, and a wavering plume of rising heat vapour.

export const metalBar = defineShape({
  name: 'metal-bar',
  about: 'A horizontal metal bar bridging cold steel and glowing hot metal across a travelling heat front, with a trembling hot zone.',
  params: { hlen: 1.6, hh: 0.3, front: -1.6, heat: 1, trail: 1.4, shiver: 1, phase: 0, glowR: 0.6, cool: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hh = p_hh;
  float heatK = clamp(p_heat, 0.0, 1.5);
  float cooling = clamp(p_cool, 0.0, 1.0);
  float hotZone = 1.0 - smoothstep(p_front - 0.07, p_front + 0.07, q.x);
  float nearFront = exp(-max(p_front - q.x, 0.0) / max(p_trail, 0.05));
  float hot = clamp(hotZone * heatK, 0.0, 1.6);
  float hotVis = clamp(hot, 0.0, 1.0);
  // The hot metal trembles: a fast shiver that shifts and swells the heated part of the bar.
  float wob = (sin(q.x * 13.0 + p_phase * 5.0) + 0.5 * sin(q.x * 23.5 - p_phase * 8.0)) * p_shiver;
  float shift = 0.022 * wob * hotVis;
  float swell = 1.0 + 0.015 * wob * hotVis;
  vec2 b = vec2(q.x, (q.y - shift) / swell);
  float rc = min(hh * 0.55, 0.16);
  vec2 dd = abs(b) - vec2(max(p_hlen - rc, 0.0), max(hh - rc, 0.0));
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - rc;
  // Cold steel ahead of the front: brushed grain, a pale reflective face and a bright bevel.
  float brush = vnoise(vec2(q.x * 5.0 + PLAY * 3.0, q.y * 30.0 + PLAY * 7.0));
  float face = smoothstep(-hh * 0.85, hh * 0.65, q.y);
  float gloss = smoothstep(0.32, 0.9, brush + 0.5 * face);
  vec3 cold = c2 * (0.32 + 0.26 * face + 0.36 * gloss);
  cold = mix(cold, c1 * 0.52, (1.0 - smoothstep(-hh, -hh * 0.3, q.y)) * 0.6);
  // Hot metal behind the front: deep ember far back, bright and white-hot close to the front.
  float temp = smoothstep(0.0, 0.92, nearFront) * (0.72 + 0.28 * face) * heatK;
  vec3 hotCol = mix(c1, c0, smoothstep(0.05, 0.7, temp));
  hotCol *= (0.8 + 0.32 * nearFront)
    * (1.0 + 0.07 * p_shiver * (sin(q.x * 13.0 - p_phase * 7.0) + 0.5 * sin(q.x * 23.5 + p_phase * 11.0)));
  hotCol = mix(hotCol, c1 * 0.58, cooling);
  vec3 col = mix(cold, hotCol, hotVis);
  float bevel = stroke(q.y - (hh - 0.035), 0.022);
  col = mix(col, c2, bevel * (0.4 - 0.28 * hotVis));
  float body = fillw(d, 0.5);
  float haloA = step(0.2, EDGE) * 0.6 * halo(max(d, 0.0), max(p_glowR, 0.05)) * clamp(hot, 0.0, 1.4) * (1.0 - 0.6 * cooling);
  vec3 rgb = mix(mix(c0, c1, 0.25), inked(col, d), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const heatFront = defineShape({
  name: 'heat-front',
  about: 'A white-hot vertical head riding the leading edge of a heat front with a trembling rim and soft bloom.',
  params: { rx: 0.12, ry: 0.8, bloom: 0.6, phase: 0, jitter: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float pulse = 1.0 + 0.14 * p_jitter * sin(p_phase * 6.0);
  float sway = 0.06 * p_jitter * sin(q.y * 7.0 + p_phase * 8.0);
  float rr = max(p_ry - p_rx, 0.0);
  vec2 c = vec2((q.x - sway) / pulse, max(abs(q.y) - rr, 0.0));
  float len = length(c);
  float d = len - p_rx;
  float core = 1.0 - smoothstep(0.0, max(p_rx, 0.001), len);
  vec3 col = mix(mix(c2, c1, smoothstep(0.0, 0.65, core)), c0, smoothstep(0.4, 1.0, core));
  float body = fillw(d, 0.4);
  float border = (1.0 - smoothstep(0.84, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.84, 1.0, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.85 * halo(max(d, 0.0), max(p_bloom, 0.05)) * border;
  vec3 rgb = mix(c1, inked(col, d), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const heatPool = defineShape({
  name: 'heat-pool',
  about: 'An elliptical pool of warm glow on the ground under metal, reaching only as far as the heat front has passed.',
  params: { front: 2, half: 2, w: 0.68, h: 0.56, heat: 1, bloom: 0.28 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_half;
  float frontD = x - p_front - 0.1;
  vec2 e = vec2(uv.x / max(p_w, 0.01), uv.y / max(p_h, 0.01));
  float r = length(e);
  float dEll = (r - 1.0) * min(p_w, p_h);
  float d = max(dEll, frontD);
  float core = 1.0 - smoothstep(0.0, 0.8, r);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.62, core));
  float body = fillw(d, 0.5);
  float border = (1.0 - smoothstep(0.8, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.8, 0.96, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.6 * halo(max(dEll, 0.0), max(p_bloom, 0.05))
    * (1.0 - smoothstep(-0.18, 0.28, frontD)) * clamp(p_heat, 0.0, 1.0) * border;
  vec3 rgb = mix(c1, col, body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});

export const heatWisp = defineShape({
  name: 'heat-wisp',
  about: 'A wavering plume of rising heat vapour, solid enough for flat themes.',
  params: { width: 0.42, phase: 0, bloom: 0.6, curl: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float sway = (0.26 * sin(h * 5.4 - p_phase) + 0.1 * sin(h * 10.2 + p_phase * 1.7)) * p_curl;
  float cx = sway * h;
  float wav = 0.68 + 0.32 * sin(h * 8.0 + p_phase * 2.1 + uv.x * 2.5);
  float halfw = p_width * (1.0 - 0.72 * h) * wav;
  float d = abs(uv.x - cx) - halfw;
  d = max(d, max(-0.86 - uv.y, uv.y - 0.82));
  float body = fillw(d, 0.35);
  float border = (1.0 - smoothstep(0.8, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.96, abs(uv.y)));
  float haloA = step(0.2, EDGE) * 0.5 * p_bloom * halo(max(d, 0.0), 0.4) * border;
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.62, 1.0 - h));
  col = mix(col, c0, (1.0 - smoothstep(0.0, 0.2, h)) * 0.72);
  vec3 rgb = mix(c2, inked(col, d), body);
  return vec4(rgb, clamp(max(body, haloA), 0.0, 1.0));
}`,
});
