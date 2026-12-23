import { defineShape } from '../core/define.ts';

/** The dark wine surface inside the rim: a deep basin shading lighter toward the edge with a slow sheen crescent. */
export const wineSurface = defineShape({
  name: 'wine-surface',
  about: 'A round pool of dark wine shading from deep at the centre to brighter at the edge, with a turning sheen and a bright meniscus.',
  params: { sheen: 1, swirl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.93;
  float depth = smoothstep(0.0, 0.9, r);
  vec3 deep = c1 * 0.56;
  vec3 rimCol = mix(c1, c0, 0.34);
  vec3 body = mix(deep, rimCol, 0.12 + 0.74 * depth);
  float ang = atan(uv.y, uv.x) + p_swirl * 0.7;
  vec2 dir = vec2(cos(ang), sin(ang));
  float eddy = vnoise(dir * 2.4 + r * 5.0 + SEED * 9.0);
  float ripple = 0.5 + 0.5 * sin(r * 22.0 - p_swirl * 2.0 + eddy * 3.4);
  body = mix(body, mix(c1, c0, 0.55), 0.14 * ripple * smoothstep(0.2, 0.85, r));
  float a0 = p_swirl * 0.22 + 2.35;
  vec2 ld = vec2(cos(a0), sin(a0));
  float lit = smoothstep(0.05, 0.95, dot(uv / 0.93, ld));
  float crescent = halo(abs(r - 0.64), 0.15) * lit;
  float meniscus = halo(abs(r - 0.87), 0.045);
  float glint = 1.0 - smoothstep(0.04, 0.13, length(uv - ld * 0.40));
  float s = clamp(p_sheen, 0.0, 2.0);
  float shine = clamp(s * (0.78 * crescent + 0.78 * meniscus + 0.62 * glint), 0.0, 1.0);
  vec3 col = mix(body, c2, 0.9 * shine);
  if (EDGE < 0.2) {
    col = mix(c1 * 0.66, mix(c1, c0, 0.34), step(0.52, depth + 0.10 * ripple));
    col = mix(col, c2, step(0.46, shine));
  }
  return vec4(inked(col, d * 1.2), fillw(d, 0.35));
}`,
});

/** The thick glass rim seen from above: a ring with a bright curved highlight, darker inner wall and bright edges. */
export const glassRim = defineShape({
  name: 'glass-rim',
  about: 'A round glass rim lying flat: a bright lip, a curved sheen along the upper left and a darker inner wall.',
  params: { sheen: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float inner = 0.8;
  float outer = 0.96;
  float d = max(inner - r, r - outer);
  float t = clamp((r - inner) / (outer - inner), 0.0, 1.0);
  float theta = atan(uv.y, uv.x) + p_phase;
  vec2 dir = vec2(cos(theta), sin(theta));
  float arc = pow(max(0.0, 0.5 + 0.5 * dot(dir, vec2(-0.45, 0.89))), 2.2);
  float arc2 = pow(max(0.0, 0.5 + 0.5 * dot(dir, vec2(0.72, -0.69))), 3.0);
  float sh = clamp(p_sheen, 0.0, 2.0);
  vec3 body = mix(c1 * 0.55, c0, 0.28 + 0.5 * t);
  body = mix(body, c0, 0.55 * arc * (0.35 + 0.65 * t));
  body = mix(body, c2, 0.30 * arc2 * smoothstep(0.4, 0.9, t));
  float lipOut = halo(abs(t - 0.90), 0.16);
  float lipIn = halo(t, 0.20);
  body = mix(body, c0, clamp(sh * (0.75 * lipOut + 0.35 * lipIn), 0.0, 1.0));
  body = mix(body, c1 * 0.5, 0.35 * (1.0 - smoothstep(0.05, 0.35, t)));
  if (EDGE < 0.2) {
    body = mix(c1 * 0.7, c0, step(0.34, t + 0.30 * arc));
    body = mix(body, c0, step(0.22, arc * (0.3 + 0.7 * t)));
    body = mix(body, c2, step(0.25, arc2));
    body = mix(body, c0, step(0.58, lipOut));
  }
  return vec4(inked(body, d * 1.4), fillw(d, 0.25));
}`,
});

/** Fine wine froth: a ragged annulus of tightly packed micro-bubbles plus a thin foam line at the rim, both receding. */
export const wineFroth = defineShape({
  name: 'wine-froth',
  about: 'A lacy ring of fine packed wine bubbles with a thin foam line at its outer rim; the band pulls back and breaks into arcs.',
  params: { inner: 0.4, outer: 0.8, cell: 0.072, cover: 1, phase: 0, sheen: 1, rim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cell = max(p_cell, 0.001);
  vec2 g = uv / cell;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float hx = hash21(id + vec2(SEED * 17.0 + 2.0, 5.0));
  float hy = hash21(id + vec2(3.0, SEED * 23.0 + 8.0));
  float hr = hash21(id + vec2(11.0, SEED * 31.0 + 7.0));
  float hs = hash21(id + vec2(19.0, SEED * 7.0 + 13.0));
  vec2 c = (vec2(hx, hy) - 0.5) * 0.2;
  float rad = 0.42 + 0.08 * hr;
  vec2 posC = (id + 0.5 + c) * cell;
  float rC = length(posC);
  float angC = atan(posC.y, posC.x) + p_phase;
  vec2 dirC = vec2(cos(angC), sin(angC));
  float arcC = 0.68 * vnoise(dirC * 3.1 + vec2(SEED * 21.0, 4.0)) + 0.32 * hs;
  float innerC = p_inner + (vnoise(dirC * 6.5 + vec2(9.0, SEED * 13.0)) - 0.5) * 0.045;
  float present = step(rC, p_outer - 0.006) * step(innerC, rC) * step(mix(-0.22, 1.0, 1.0 - clamp(p_cover, 0.0, 1.0)), arcC);
  vec2 lens = (f - c) / max(rad, 0.05);
  float lr = length(lens);
  float dB = (length(f - c) - rad) * cell;
  float sh = clamp(p_sheen, 0.0, 2.0);
  float key = dot(lens, vec2(-0.42, 0.88));
  float lit = smoothstep(-0.75, 0.72, key);
  float spec = 1.0 - smoothstep(0.06, 0.20, length(lens - vec2(-0.33, 0.42)));
  vec3 body = mix(c1, c0, 0.42 + 0.58 * lit * (0.62 + 0.38 * sh));
  body = mix(body, c2, (0.28 + 0.20 * sh) * smoothstep(0.70, 0.98, lr));
  body = mix(body, c0, clamp(0.7 + 0.35 * sh, 0.0, 1.0) * spec);
  if (EDGE < 0.2) {
    body = mix(c1, c0, step(0.10, lit));
    body = mix(body, c2, step(0.86, lr));
    body = mix(body, c0, step(0.45, spec));
  }
  // thin foam line at the inner wall of the rim
  float rimR = p_outer - 0.09;
  float rimW = 0.04 * clamp(p_rim, 0.0, 1.0);
  float angF = atan(uv.y, uv.x) + p_phase * 0.75;
  vec2 dirF = vec2(cos(angF), sin(angF));
  float arcF = 0.72 * vnoise(dirF * 2.6 + vec2(5.0, SEED * 19.0)) + 0.28 * vnoise(dirF * 6.1 + 15.0);
  float dR = abs(r - rimR) - rimW;
  float rimOn = step(mix(0.96, -0.05, clamp(p_cover * 1.45, 0.0, 1.0)), arcF) * step(0.002, rimW);
  vec3 rimCol = mix(c0, c2, 0.30 + 0.24 * clamp(sh, 0.0, 1.5));
  rimCol = mix(rimCol, c1, 0.30 * smoothstep(0.35, 0.75, arcF));
  if (EDGE < 0.2) rimCol = mix(c0, c2, step(0.40, arcF));
  float aB = fillw(dB, 0.03) * present;
  float aR = fillw(dR, 0.03) * rimOn;
  float a = max(aB, aR);
  vec3 rgb = aR >= aB ? rimCol : body;
  return vec4(rgb, a);
}`,
});
