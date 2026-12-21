import { defineShape } from '../core/define.ts';

export const coralPane = defineShape({
  name: 'mini-coral-pane',
  about: 'A bevelled glass pane with a tinted face, inner bevel line and diagonal shine streaks.',
  params: { reveal: 1, rim: 0.022, gleam: 0.06 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.9, 0.85);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.05;
  float wipe = uv.x + 1.1 - p_reveal * 2.2;
  float mask = fillw(max(d, wipe), 0.05);
  float rim = stroke(d, p_rim);
  float inner = stroke(d + p_rim * 2.6, p_rim * 0.52);
  float slant = uv.x * 0.72 + uv.y * 0.69;
  float bandA = 1.0 - smoothstep(0.0, 2.6 * p_gleam, abs(slant - 0.34));
  float bandB = 1.0 - smoothstep(0.0, 1.6 * p_gleam, abs(slant + 0.62));
  if (EDGE > 0.2) {
    vec3 glass = mix(c0, c1, smoothstep(-0.9, 0.9, uv.y - 0.22 * uv.x));
    glass = mix(glass, c2, 0.6 * bandA + 0.32 * bandB);
    vec3 line = mix(c1, c2, clamp(0.38 + 0.42 * uv.y + 0.2 * uv.x, 0.0, 1.0));
    vec3 col = mix(glass, line, max(rim, inner * 0.8));
    float wash = EDGE * fillw(max(d, wipe), 0.3) * (0.11 + 0.08 * (0.5 + 0.5 * uv.y) + 0.2 * bandA + 0.09 * bandB);
    return vec4(col, max(max(rim, inner * 0.82), wash) * mask);
  }
  float gl1 = max(abs(slant + 0.1) - p_gleam * 0.8, abs(uv.y - 0.42) - 0.17);
  float gl2 = max(abs(slant - 0.12) - p_gleam * 0.6, abs(uv.y + 0.38) - 0.14);
  float rimD = abs(d) - p_rim;
  float innerD = abs(d + p_rim * 2.6) - p_rim * 0.52;
  float linesD = min(min(rimD, innerD), min(gl1, gl2));
  float cover = clamp(fillw(max(linesD, wipe), 0.05), 0.0, 1.0);
  vec3 flatCol = mix(mix(c0, c1, smoothstep(-0.6, 0.75, uv.y - 0.2 * uv.x)), c2, cover);
  return vec4(flatCol, fillw(max(linesD, wipe), 0.05) * step(d, 0.0) * mask);
}`,
});

export const coralSprig = defineShape({
  name: 'mini-coral-sprig',
  about: 'A branching staghorn coral with tapered fingers and paler rounded polyp tips.',
  params: { spread: 0.32, seed: 1, sway: 0, lean: 0 },
  glsl: `float sprigSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sprigStem(float y) {
  return p_lean * y * y + 0.035 * sin(y * 4.4 + p_seed * 2.1);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float base = -0.86;
  float crown = 0.24;
  float d = sprigSeg(p, vec2(sprigStem(base), base), vec2(sprigStem(crown), crown), 0.098, 0.064);
  float tips = length(p - vec2(sprigStem(crown), crown)) - 0.088;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float side = mod(fi, 2.0) * 2.0 - 1.0;
    float tier = floor(fi * 0.5);
    float rnd = hash21(vec2(fi * 1.7 + 0.3, p_seed * 5.1));
    float rootY = -0.46 + tier * 0.25 + 0.045 * rnd;
    vec2 root = vec2(sprigStem(rootY), rootY);
    float fan = (0.34 + 0.76 * p_spread) * (0.8 + 0.38 * rnd) * (1.0 - 0.1 * tier);
    float len = (0.56 - 0.07 * tier) * (0.8 + 0.3 * rnd);
    float wag = p_sway * (0.6 + 0.4 * rnd) + fi * 0.9;
    float ang = side * (fan + 0.08 * sin(wag));
    vec2 mid = root + vec2(sin(ang), cos(ang)) * (len * 0.55);
    float ang2 = ang * 0.32 + side * 0.05;
    vec2 reach = vec2(sin(ang2), cos(ang2)) * (len * 0.5);
    vec2 tip = mid + reach + vec2(0.1 * p_sway * sin(wag + 0.7), 0.04 * p_sway * cos(wag));
    vec2 fork = mid + vec2(side * (0.15 + 0.12 * p_spread) + 0.07 * p_sway * sin(wag + 2.1), 0.22 + 0.09 * rnd + 0.03 * p_sway * cos(wag * 0.6));
    float w0 = 0.064 - 0.006 * tier;
    d = min(d, sprigSeg(p, root, mid, w0, w0 * 0.8));
    d = min(d, sprigSeg(p, mid, tip, w0 * 0.8, w0 * 0.56));
    d = min(d, sprigSeg(p, mid, fork, w0 * 0.58, w0 * 0.42));
    tips = min(tips, length(p - tip) - w0 * 1.55);
    tips = min(tips, length(p - fork) - w0 * 1.25);
  }
  float all = min(d, tips);
  float up = clamp((p.y - base) / 1.45, 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.08, 0.72, up));
  vec3 col = mix(body, c2, fillw(tips - 0.004, 0.06));
  return vec4(inked(col, all * 3.4), fillw(all, 0.07));
}`,
});

export const coralMound = defineShape({
  name: 'mini-coral-mound',
  about: 'A low dome of brain coral with winding ridges and a paler crown.',
  params: { seed: 1, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.86);
  q.x -= 0.025 * p_sway * smoothstep(0.1, 0.85, q.y);
  float dome = length(vec2(q.x * 0.95, max(q.y, 0.0))) - 0.86;
  float cut = 0.02 - q.y;
  float d = max(dome, cut);
  float bands = 0.5 + 0.5 * sin(q.x * 12.0 + 2.4 * sin(q.y * 7.5 + p_seed * 3.1) + p_seed * 2.0);
  vec3 body = mix(c1, c0, smoothstep(0.18, 0.66, bands));
  float crown = smoothstep(0.34, 0.82, q.y);
  body = mix(body, c2, 0.7 * smoothstep(0.62, 0.9, bands) * (0.35 + 0.65 * crown));
  return vec4(inked(body, d * 3.0), fillw(d, 0.08));
}`,
});

export const coralSheen = defineShape({
  name: 'mini-coral-sheen',
  about: 'Two tapered diagonal light streaks sliding over the glass.',
  params: { offset: 0, breadth: 0.06, lean: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x - p_offset - uv.y * p_lean;
  float taper = 1.0 - 0.55 * smoothstep(0.1, 0.95, abs(uv.y + 0.05));
  float w = p_breadth * (0.35 + 0.65 * taper);
  float s1 = max(abs(x + 0.16) - w, abs(uv.y + 0.05) - 0.78);
  float s2 = max(abs(x - 0.15) - w * 0.42, abs(uv.y - 0.06) - 0.62);
  float s = min(s1, s2);
  vec2 q = abs(uv) - vec2(0.88, 0.83);
  float pane = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.045;
  float d = max(s, pane);
  if (EDGE > 0.2) {
    float glow = EDGE * halo(max(s, 0.0), p_breadth * 2.2) * fillw(pane, 0.1);
    vec3 col = mix(c0, c1, smoothstep(-w, w, s));
    return vec4(col, max(fillw(d, 0.05), glow * 0.65));
  }
  vec3 flatCol = mix(c0, c1, smoothstep(-w, w, s));
  return vec4(flatCol, fillw(d, 0.03));
}`,
});

export const coralGlint = defineShape({
  name: 'mini-coral-glint',
  about: 'A small four-armed sparkle with shorter diagonal arms and a bright centre.',
  params: { rays: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float starA = min(a.x * 1.0 + a.y * 3.0, a.y * 1.0 + a.x * 3.0) - 0.42;
  vec2 b = abs(vec2(uv.x + uv.y, uv.x - uv.y) * 0.7071);
  float starB = min(b.x * 1.6 + b.y * 4.0, b.y * 1.6 + b.x * 4.0) - 0.42 * p_rays;
  float core = length(uv) - 0.18;
  float d = min(min(starA, starB), core);
  vec3 col = mix(c0, c1, smoothstep(0.03, 0.5, length(uv)));
  if (EDGE > 0.2) {
    return vec4(col, max(fillw(d, 0.09), EDGE * 0.55 * halo(max(d, 0.0), 0.26)));
  }
  return vec4(col, fillw(d, 0.05));
}`,
});
