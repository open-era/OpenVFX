import { defineShape } from '../core/define.ts';

// The face of a turned brass uniform button: a raised polished rim, a dished shiny face,
// four holes that turn as the button rolls, and optionally the thread that sews it on.
export const brassButton = defineShape({
  name: 'brass-button',
  about: 'A round brass uniform button face with a raised rim, four turning holes, a sewn X of thread and a moving sheen.',
  params: { angle: 0, hole: 0.115, rim: 0.2, thread: 0, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = r - 0.96;
  vec2 lightDir = normalize(vec2(-0.44, 0.9));
  float key = clamp(0.5 + 0.5 * dot(uv, lightDir) / 0.96, 0.0, 1.0);
  float ca = cos(p_angle), sa = sin(p_angle);
  vec2 local = vec2(ca * uv.x + sa * uv.y, -sa * uv.x + ca * uv.y);
  float rimIn = 0.96 - p_rim;
  // Dished face: deeper metal in the lower right, a bright sheen across the upper left.
  vec3 face = mix(c1, c0, 0.42 + 0.58 * key);
  face = mix(face, c0, 0.16 * fillw(abs(r - rimIn * 0.68) - 0.03, 0.08));
  face = mix(face, c2, 0.46 * p_sheen * smoothstep(0.48, 0.9, key) * smoothstep(rimIn * 0.15, rimIn * 0.85, r));
  // Raised rim, a polished torus that catches the light.
  float band = clamp((r - rimIn) / max(0.96 - rimIn, 0.001), 0.0, 1.0);
  float torus = sin(band * 3.14159265);
  vec3 rimCol = mix(c1, c0, 0.36 + 0.64 * key * torus);
  rimCol = mix(rimCol, c2, 0.42 * p_sheen * smoothstep(0.4, 0.95, key) * torus);
  vec3 metal = mix(face, rimCol, fillw(rimIn - r, 0.09));
  // Four holes, turning with the button.
  vec2 eye = abs(local) - vec2(0.3);
  float bore = length(eye) - p_hole;
  metal = mix(metal, c0, 0.6 * fillw(bore - 0.048, 0.09));
  metal = mix(metal, c1 * 0.13, fillw(bore, 0.1));
  vec2 holeDir = normalize(local - sign(local) * 0.3 + vec2(1e-4, 1e-4));
  float glint = smoothstep(0.3, 0.95, dot(holeDir, lightDir));
  metal = mix(metal, c2, 0.85 * p_sheen * glint * fillw(abs(bore + 0.024) - 0.022, 0.06));
  // Sewn thread crossing through the holes (the fastened button only).
  if (p_thread > 0.5) {
    float e1 = (local.x + local.y) * 0.7071068;
    float e2 = (local.x - local.y) * 0.7071068;
    float stitch = min(max(abs(e2) - 0.05, abs(e1) - 0.424),
                       max(abs(e1) - 0.05, abs(e2) - 0.424));
    vec3 threadCol = mix(c2, c0, 0.3 + 0.5 * key);
    metal = mix(metal, c1 * 0.38, fillw(stitch - 0.022, 0.1));
    metal = mix(metal, threadCol, fillw(stitch, 0.09));
  }
  return vec4(inked(metal, edge), fillw(edge, 0.3));
}`,
});

// A sharp four-point star glint with a soft halo: the shine that flashes on polished metal.
export const sparkGlint = defineShape({
  name: 'spark-glint',
  about: 'A four-point metallic star glint with a soft halo, brightening as it twinkles.',
  params: { radius: 0.92, inner: 0.09, sharp: 3.2, twinkle: 1, bloom: 0.75 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853;
  float s = abs(fract(turn * 4.0) - 0.5) * 2.0;
  float k = clamp(p_twinkle, 0.0, 1.0);
  float len = mix(p_inner, p_radius, pow(max(0.0, 1.0 - s), p_sharp) * (0.35 + 0.65 * k));
  float d = r - len;
  float body = fillw(d, 0.25);
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.20) * k * edgeFade;
  vec3 col = mix(c1, c0, smoothstep(0.0, p_radius * 0.8, r));
  col = mix(col, c2, smoothstep(0.5, 1.0, body) * 0.45);
  return vec4(inked(col, d), max(body, haloA));
}`,
});

// The cloth face of the coat placket the fastened button is sewn to: a hem fold, soft
// vertical folds, a dashed stitched border and a grounded shade toward the floor.
export const cuffCloth = defineShape({
  name: 'cuff-cloth',
  about: 'Uniform cloth placket with a hem fold, soft vertical creases, a dashed stitched hem and a grounded base shade.',
  params: { folds: 5, stitches: 12, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y) * 1.08;
  float rc = 0.1573;
  vec2 q = abs(p) - vec2(0.4719 - rc, 1.0 - rc);
  float rd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rc;
  float fold = 0.5 + 0.5 * sin(p.x * p_folds * 4.6 + 0.8 + p.y * 1.5);
  vec3 cloth = mix(c1, c0, 0.4 + 0.3 * fold);
  // Hem band near the bottom of the cuff, with a crease line above it.
  cloth = mix(cloth, c0, fillw(abs(p.y + 0.72) - 0.17, 0.4) * 0.22);
  cloth = mix(cloth, c1 * 0.35, fillw(abs(p.y + 0.5) - 0.018, 0.08) * 0.85);
  cloth = mix(cloth, c1 * 0.5, smoothstep(-0.15, 0.0, rd) * 0.8);
  cloth = mix(cloth, c1 * 0.44, (1.0 - smoothstep(-1.0, -0.4, p.y)) * 0.7 * p_shade);
  vec2 s = abs(p) - vec2(0.4719 - 0.085, 1.0 - 0.075);
  float border = max(s.x, s.y);
  float along = s.x > s.y ? p.y : p.x;
  float dash = step(0.34, fract(along * max(p_stitches, 1.0) * 1.4));
  float st = fillw(abs(border) - 0.02, 0.05) * dash * fillw(rd + 0.02, 0.2);
  cloth = mix(cloth, c2, 0.96 * st);
  return vec4(inked(cloth, rd), fillw(rd, 0.22));
}`,
});

// A tapering streak of polish left on the floor behind the rolling button.
export const gleamStreak = defineShape({
  name: 'gleam-streak',
  about: 'A tapering polish streak on the floor, deep at the tail and brightening to a hot head.',
  params: { taper: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float t = clamp(x * 0.5 + 0.5, 0.0, 1.0);
  float w = p_taper * (0.12 + 0.88 * t) * sqrt(max(0.0, 1.0 - x * x));
  float d = abs(uv.y) - w;
  float body = fillw(d, 0.5) * step(0.002, w) * step(abs(x), 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.82, t));
  col = mix(col, c2, smoothstep(0.62, 1.0, t) * (1.0 - smoothstep(0.0, 0.55, abs(uv.y) / max(w, 0.02))));
  return vec4(col, body);
}`,
});
