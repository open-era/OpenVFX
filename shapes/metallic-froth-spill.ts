import { defineShape } from '../core/define.ts';

/** Chrome-like shading for one froth bubble in bubble-local coordinates (lens is the point over the bubble radius). */
const chrome = `
vec3 chromeBubble(vec2 lens, float depth, float phase, float sheen) {
  float radial = length(lens);
  float turn = phase * 0.7 + depth * 5.0;
  float up = smoothstep(-0.55, 0.65, lens.y + 0.18 * lens.x);
  vec3 body = mix(c2 * (0.46 + 0.26 * depth), c2, up);
  float bandY = lens.y + 0.42 - 0.20 * lens.x + 0.07 * sin(turn);
  float band = halo(abs(bandY), 0.26) * (1.0 - smoothstep(0.70, 0.96, radial));
  float slit = halo(abs(lens.y - 0.08 + 0.12 * lens.x - 0.04 * cos(turn)), 0.09);
  float rim = smoothstep(0.74, 0.97, radial);
  float crescent = halo(abs(radial - 0.63), 0.15) * smoothstep(0.20, 0.82, dot(lens, vec2(-0.50, 0.86)));
  float pin = 1.0 - smoothstep(0.09, 0.17, length(lens - vec2(-0.33, 0.52)));
  float spec = clamp((crescent * 1.10 + pin * 1.05) * sheen, 0.0, 1.0);
  float bounce = smoothstep(0.30, 0.78, radial) * (1.0 - smoothstep(-0.78, -0.08, lens.y)) * (1.0 - 0.45 * rim);
  float edge = smoothstep(0.92, 0.985, radial);
  vec3 col = body;
  if (EDGE < 0.2) {
    col = mix(c2 * 0.60, c2, step(0.50, up));
    col = mix(col, c1, step(0.16, -lens.y));
    col = mix(col, c1, step(0.36, band));
    col = mix(col, c2 * 0.30, step(0.34, slit));
    col = mix(col, c0, step(0.24, spec));
    col = mix(col, mix(c1, c0, 0.55), step(0.50, bounce));
    col = mix(col, c2 * 0.38, step(0.58, rim));
  } else {
    col = mix(col, c1, 0.55 * (1.0 - smoothstep(-0.45, 0.25, lens.y)));
    col = mix(col, c1, 0.62 * band * (0.55 + 0.45 * sheen));
    col = mix(col, c2 * 0.26, 0.66 * slit);
    col = mix(col, c2 * 0.36, 0.72 * rim);
    col = mix(col, c0, spec);
    col = mix(col, mix(c1, c0, 0.35 * sheen), 0.52 * bounce * sheen);
    col = mix(col, c0, 0.50 * sheen * edge);
  }
  return col;
}
`;

export const metalBowl = defineShape({
  name: 'metal-bowl',
  about: 'A polished metal bowl seen from slightly above, with a rolled rim, a brushed flank and a short foot.',
  params: { sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.40);
  vec2 q = uv - c;
  float y_lip = 0.40 - 0.26 * sqrt(max(0.0, 1.0 - uv.x * uv.x / 0.8836));
  float shell = (length(q / vec2(0.94, 0.90)) - 1.0) * 0.90;
  float body = max(shell, uv.y - y_lip);
  float footW = 0.32 + 0.05 * (uv.y + 0.64) / 0.16;
  float foot = max(max(abs(uv.x) - footW, uv.y + 0.64), -0.48 - uv.y);
  float d = min(body, foot);
  float inner = (length(q / vec2(0.85, 0.19)) - 1.0) * 0.19;
  float ringMask = fillw(max(shell, -inner), 0.18);
  float innerMask = fillw(inner, 0.18);
  float sh = p_sheen;

  float lit = (1.0 - smoothstep(-0.75, 1.05, uv.x + 0.25 * (uv.y - 0.10)));
  float grain = vnoise(vec2(uv.x * 7.0 + PLAY * 3.0, uv.y * 46.0)) - 0.5;
  vec3 metal = mix(c0 * 0.86, c1, lit);
  metal *= 0.72 + 0.30 * grain + 0.26 * smoothstep(-0.55, 0.45, uv.y);
  float band = halo(abs(uv.x + 0.50 + 0.24 * uv.y), 0.13);
  float thin = halo(abs(uv.x + 0.53 + 0.23 * uv.y), 0.026);
  float darkBand = halo(abs(uv.x - 0.30 - 0.20 * uv.y), 0.16);
  metal = mix(metal, c2, clamp(sh * (0.82 * band + 0.95 * thin), 0.0, 1.0));
  metal *= 1.0 - 0.45 * darkBand;

  vec2 qa = q / max(length(q), 0.0001);
  float c2a = qa.x * qa.x - qa.y * qa.y;
  float s2a = 2.0 * qa.x * qa.y;
  float arc = pow(max(0.0, 0.5 + 0.5 * (c2a * 0.6216 + s2a * 0.7833)), 3.0);
  float rimEdge = halo(abs(uv.y - y_lip), 0.045);
  vec3 rimMetal = mix(c0, c1, 0.35 + 0.45 * arc);
  rimMetal = mix(rimMetal, c2, clamp(sh * (0.35 + 0.8 * arc), 0.0, 1.0));

  float depthIn = smoothstep(0.05, 0.55, q.y);
  vec3 basin = mix(c0 * 0.20, c1 * 0.36, depthIn);
  basin += c2 * 0.14 * sh * halo(abs(length(q / vec2(0.62, 0.10)) - 0.72), 0.30);
  basin += c1 * 0.26 * smoothstep(0.42, 0.70, q.y) * (1.0 - depthIn * 0.2);

  vec3 rgb = metal;
  if (EDGE < 0.2) {
    rgb = mix(c0, c1, step(0.50, lit));
    rgb = mix(rgb, c2, step(0.55, sh * max(band * 0.9, thin)));
    rgb *= 1.0 - 0.35 * step(0.55, darkBand);
    rimMetal = mix(c0, c1, step(0.45, arc));
    rimMetal = mix(rimMetal, c2, step(0.50, sh * (0.25 + 0.75 * arc)));
    basin = mix(c0 * 0.35, c1 * 0.50, step(0.35, depthIn));
  }
  rgb = mix(rgb, rimMetal, ringMask);
  rgb = mix(rgb, inked(basin, inner * 1.6), innerMask);
  rgb = mix(rgb, c2, clamp(sh * rimEdge * 0.75, 0.0, 1.0) * (1.0 - innerMask * 0.4));
  rgb *= 1.0 - 0.28 * (1.0 - smoothstep(-0.62, -0.45, uv.y)) * (1.0 - ringMask);
  return vec4(inked(clamp(rgb, 0.0, 1.0), d * 1.4), fill(d));
}`,
});

export const metalFroth = defineShape({
  name: 'metal-froth',
  about: 'A row of packed chrome bubbles arcing over the rim with crisp highlights and dark reflections.',
  params: { span: 0.8, lift: 0.5, cell: 0.25, sway: 0.05, phase: 0, sheen: 1, swell: 1 },
  glsl: `${chrome}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cell = max(p_cell, 0.0001);
  float d = 1e3;
  float best = -1e3;
  vec2 lens = vec2(0.0);
  float depth = 0.0;
  for (int i = 0; i < 8; i++) {
    float j = float(i);
    float t = j / 3.5 - 1.0;
    float seed = hash21(vec2(j + 2.0, 17.0 + 9.0 * SEED));
    float r = cell * (0.62 + 0.52 * seed) * (1.08 - 0.18 * abs(t));
    r *= clamp(p_swell * 1.7 - seed * 0.7, 0.0, 1.0);
    vec2 center = vec2(t * p_span + (seed - 0.5) * cell * 0.3,
      p_lift * (0.5 - t * t) + (seed - 0.5) * cell * 0.5 + p_sway * sin(t * 3.4 + p_phase + seed * 1.7));
    vec2 delta = q - center;
    float dist = length(delta);
    if (r > 0.002) {
      float score = r - dist + 0.04 * cell * seed;
      if (score > best) {
        best = score;
        lens = delta / max(r, 0.0001);
        depth = seed;
      }
      d = min(d, dist - r);
    }
  }
  vec3 film = chromeBubble(lens, depth, p_phase, p_sheen);
  float duv = d / max(SIZE.y, 0.0001);
  return vec4(inked(film, duv * 0.8), fillw(duv, 0.3));
}`,
});

export const metalSpill = defineShape({
  name: 'metal-spill',
  about: 'A hanging rope of chrome bubbles pouring down from the lip and ending in a round bead.',
  params: { reach: 1, cell: 0.25, sway: 0.12, phase: 0, sheen: 1, front: 1 },
  glsl: `${chrome}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float cell = max(p_cell, 0.0001);
  float d = 1e3;
  float best = -1e3;
  vec2 lens = vec2(0.0);
  float depth = 0.0;
  for (int i = 0; i < 8; i++) {
    float j = float(i);
    float s = j / 7.0;
    float seed = hash21(vec2(j + 5.0, 29.0 + 7.0 * SEED));
    float vis = clamp((p_front * 1.12 - s) * 6.0, 0.0, 1.0);
    float r = cell * (0.94 - 0.34 * s + 0.45 * smoothstep(0.78, 0.99, s)) * (0.72 + 0.42 * seed) * vis;
    vec2 center = vec2(p_sway * sin(s * 3.2 + p_phase + seed * 0.7) * (0.25 + 0.75 * s) + (seed - 0.5) * cell * 0.4,
      p_reach * (0.5 - s));
    vec2 delta = q - center;
    float dist = length(delta);
    if (r > 0.002) {
      float score = r - dist + 0.04 * cell * seed;
      if (score > best) {
        best = score;
        lens = delta / max(r, 0.0001);
        depth = seed;
      }
      d = min(d, dist - r);
    }
  }
  vec3 film = chromeBubble(lens, depth, p_phase, p_sheen);
  float duv = d / max(SIZE.y, 0.0001);
  return vec4(inked(film, duv * 0.8), fillw(duv, 0.3));
}`,
});
