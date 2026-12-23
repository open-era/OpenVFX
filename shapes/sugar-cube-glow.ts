import { defineShape } from '../core/define.ts';

// An isometric sugar cube: three faces of packed square grains, lit from within so warm light
// seeps out of the seams and catches individual crystals.
export const sugarCube = defineShape({
  name: 'sugar-cube',
  about: 'A grainy sugar cube seen from a corner, glowing warmly from inside between packed grains.',
  params: { grain: 9, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float w = 0.72;
  float e = 0.34;
  float yt = 0.33;
  float hh = 0.66;
  float len = sqrt(e * e + w * w);
  float d1 = (w * (uv.y - yt - e) - e * uv.x) / len;
  float d2 = (w * (uv.y - yt - e) + e * uv.x) / len;
  float d3 = uv.x - w;
  float d4 = (e * uv.x - w * (uv.y - yt + hh + e)) / len;
  float d5 = (-e * uv.x - w * (uv.y - yt + hh + e)) / len;
  float d6 = -uv.x - w;
  float d = max(max(max(d1, d2), max(d3, d4)), max(d5, d6));

  float seamFace = uv.y - (yt - e + (e / w) * abs(uv.x));
  float onTop = step(0.0, seamFace);
  float n = max(p_grain, 2.0);
  vec2 cell;
  float face;
  if (onTop > 0.5) {
    float a = 0.5 + 0.5 * (uv.x / w + (uv.y - yt) / e);
    float b = 0.5 + 0.5 * (-uv.x / w + (uv.y - yt) / e);
    cell = vec2(a, b) * n;
    face = 0.0;
  } else if (uv.x < 0.0) {
    float a = 1.0 + uv.x / w;
    float top = yt - e + (e / w) * (-uv.x);
    float b = (top - uv.y) / hh;
    cell = vec2(a, b) * n;
    face = 1.0;
  } else {
    float a = uv.x / w;
    float top = yt - e + (e / w) * uv.x;
    float b = (top - uv.y) / hh;
    cell = vec2(a, b) * n;
    face = 2.0;
  }
  vec2 idc = floor(cell);
  vec2 f = fract(cell);
  float g = hash21(idc + vec2(face * 31.7, 11.3) + PLAY * 17.0);
  float g2 = hash21(idc * 1.7 + vec2(face * 7.1, 4.3) + PLAY * 9.0);

  float bv = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float bevel = smoothstep(0.04, 0.24, bv);

  vec3 topCol = mix(c0, c2, 0.05 + 0.42 * p_heat);
  vec3 leftCol = mix(c0, c1, 0.46);
  vec3 rightCol = mix(c1, c0, 0.28);
  vec3 rgb = face < 0.5 ? topCol : face < 1.5 ? leftCol : rightCol;
  float tone = 0.72 + 0.34 * g + 0.12 * (g2 - 0.5);
  rgb *= tone * (0.72 + 0.28 * bevel);

  // Warm light leaking out of the heart of the lump.
  vec2 q = uv * vec2(1.0, 1.3);
  float core = exp(-3.2 * dot(q, q));
  float leak = core * (0.25 + 0.75 * p_heat);
  rgb = mix(rgb, c2, 0.55 * leak);

  // Bright seams where the faces meet, with light escaping between them.
  float seamW = max(0.028, PIXEL * 0.85);
  float seamTop = smoothstep(seamW, 0.0, abs(seamFace));
  float seamMid = (1.0 - onTop) * smoothstep(seamW, 0.0, abs(uv.x));
  float seam = max(seamTop, seamMid);
  rgb = mix(rgb, c2, seam * (0.25 + 0.55 * p_heat));

  // Individual crystals catching the inner light.
  float fleck = step(0.80, g) * bevel;
  rgb = mix(rgb, mix(c2, c0, 0.30), fleck * (0.15 + 0.58 * p_heat));

  float body = fillw(d, 0.35);
  vec3 outRgb = inked(rgb, d);
  float a = body;
  if (EDGE > 0.2) {
    float bleed = halo(max(d, 0.0), 0.16) * (0.20 + 0.24 * p_heat);
    outRgb = mix(outRgb, mix(c0, c2, 0.5), clamp(d * 14.0, 0.0, 1.0) * 0.7);
    a = max(body, bleed);
  }
  return vec4(outRgb, a);
}`,
});

// Warm light rays fanning out from the cube, with per-ray lengths and tapering tips.
export const sugarRays = defineShape({
  name: 'sugar-rays',
  about: 'A slowly turning fan of tapered warm light rays radiating from a centre.',
  params: { rays: 12, turn: 0, spin: 0.12, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = max(p_rays, 3.0);
  float a = (atan(uv.y, uv.x) + p_turn + T * p_spin) / 6.2831853 * n;
  float idx = floor(a);
  float f = abs(a - idx - 0.5);
  float h = hash21(vec2(mod(idx, 64.0), floor(PLAY * 37.0) + 3.0));
  float len = mix(0.54, 0.97, h) * (0.20 + 0.80 * p_heat);
  float tt = clamp(r / max(len, 0.05), 0.0, 1.0);
  float taper = pow(1.0 - tt, 1.3) * 0.94 + 0.05;
  float dAng = (f - 0.5 * taper) * (6.2831853 / n) * max(r, 0.04);
  float d = max(r - len, dAng);
  float along = 1.0 - tt;
  vec3 rgb = mix(c0, c1, (1.0 - smoothstep(0.05, 0.55, r)));
  rgb = mix(rgb, c2, 0.30 * smoothstep(0.75, 1.0, tt));
  if (EDGE > 0.2) {
    float body = 1.0 - smoothstep(0.0, 0.09, d);
    float glow = halo(max(d, 0.0), 0.20) * 0.5;
    float a = max(body, glow) * smoothstep(0.0, 0.5, along) * (0.35 + 0.65 * p_heat);
    rgb = mix(rgb, c1, (1.0 - smoothstep(0.0, 0.16, r)) * 0.6);
    return vec4(rgb, a);
  }
  float body = fillw(d, 0.25);
  rgb = mix(rgb, c1, (1.0 - smoothstep(0.0, 0.14, r)) * 0.55);
  return vec4(rgb, body);
}`,
});

// A breathing warm glow around the cube: a soft halo in soft themes, a clean solid disc in flat ones.
export const sugarHalo = defineShape({
  name: 'sugar-halo',
  about: 'A circular warm glow that swells and brightens with each pulse.',
  params: { heat: 0.5, power: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = 0.42 + 0.38 * p_heat;
  float x = clamp(1.0 - r / rad, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, x * x);
  if (EDGE > 0.2) {
    float a = pow(x, max(p_power, 1.0)) * (0.25 + 0.75 * p_heat);
    return vec4(rgb, a);
  }
  return vec4(rgb, fillw(r - rad, 0.5));
}`,
});

// A thin ring of warm light crossing the floor: no ink outline, so it stays a band of light in every theme.
export const sugarWave = defineShape({
  name: 'sugar-wave',
  about: 'A ring band of warm light, soft-edged in soft themes and a clean band in flat ones.',
  params: { radius: 0.6, width: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float halfW = max(p_width * 0.5, 0.002);
  float d = abs(r - p_radius) - halfW;
  float t = clamp((r - (p_radius - halfW)) / max(p_width, 0.001), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, t);
  if (EDGE > 0.2) {
    float band = 1.0 - smoothstep(0.0, 0.03, d);
    float glow = halo(max(d, 0.0), 0.1) * 0.55;
    return vec4(rgb, max(band, glow));
  }
  return vec4(rgb, fillw(d, 0.35));
}`,
});

// A soft contact shadow cast on the floor beneath the cube.
export const sugarShadow = defineShape({
  name: 'sugar-shadow',
  about: 'A soft contact shadow on the ground under the cube, flat and solid in flat themes.',
  params: { heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = 0.78;
  if (EDGE > 0.2) {
    float a = (1.0 - smoothstep(0.16, rad, r)) * (0.50 + 0.10 * p_heat);
    return vec4(c0, a);
  }
  return vec4(c0, fillw(r - rad, 0.5));
}`,
});

// The pool of warm light thrown on the floor, with faceted sugar dapples.
export const sugarPool = defineShape({
  name: 'sugar-pool',
  about: 'A pool of warm light on the ground with facet-shaped sugar dapples twinkling in it.',
  params: { heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = 0.95;
  float fall = 1.0 - smoothstep(0.10, rad, r);
  float rim = smoothstep(0.55, rad, r);
  vec2 g = vec2(uv.x + uv.y * 0.42, uv.y - uv.x * 0.42) * 7.0;
  vec2 ci = floor(g);
  float h = hash21(ci + floor(PLAY * 29.0));
  float h2 = hash21(ci * 1.7 + 4.0);
  float k = smoothstep(0.58, 0.92, h);
  float tw = 0.55 + 0.45 * sin(T * 1.7 + h2 * 6.2831853);
  vec3 base = mix(c1, c0, smoothstep(0.06, 0.78, r));
  base = mix(base, c2, rim * 0.8);
  float dapple = k * (0.35 + 0.65 * fall) * (0.45 + 0.55 * tw) * (0.15 + 0.85 * p_heat);
  if (EDGE > 0.2) {
    float bright = (0.66 + 0.34 * fall) * (0.72 + 0.28 * p_heat);
    vec3 rgb = mix(base * bright, mix(c1, c0, 0.4), dapple * 0.5);
    float a = fall * (0.52 + 0.48 * p_heat);
    return vec4(rgb, a);
  }
  float ang = atan(uv.y, uv.x);
  float edge = r - (rad + 0.025 * cos(ang * 12.0));
  vec3 rgb = mix(base, mix(c1, c0, 0.35), dapple * 0.58);
  return vec4(rgb, fillw(edge, 0.6));
}`,
});
