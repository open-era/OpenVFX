import { defineShape } from '../core/define.ts';

export const plasticPouch = defineShape({
  name: 'plastic-pouch',
  about: 'A glossy rounded stand-up plastic pouch with a heat-sealed border and sliding film highlights.',
  params: { sheen: 0.55, gloss: 1, swell: 0, phase: 0 },
  glsl: `float pouchBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float bulge = 0.018 * p_swell;
  vec2 b = vec2(0.94 + bulge, 0.83);
  float d = pouchBox(p, b, 0.17);
  float inside = -d;
  float shade = clamp(0.48 + 0.34 * p.y - 0.18 * p.x * p.x + 0.06 * sin(6.0 * p.x + p_phase), 0.0, 1.0);
  vec3 film = mix(c1, c0, shade);
  // heat-sealed border around the film:
  float margin = 1.0 - smoothstep(0.0, 0.085, inside);
  film = mix(film, c2, 0.22 * margin * (0.5 + 0.5 * smoothstep(-0.4, 0.6, p.y)));
  // lighter window panel inside:
  float pane = 1.0 - smoothstep(0.58, 0.70, max(abs(p.x) * 0.95, abs(p.y + 0.04) * 0.86));
  film = mix(film, mix(c0, c2, 0.18), 0.24 * pane);
  // sliding diagonal gloss bands:
  float band = p.x * 0.60 + p.y * 0.42 + 0.18 * sin(3.1 * p_phase);
  float move = p_sheen * 1.35;
  float wide = 1.0 - smoothstep(0.0, 0.20, abs(band - move));
  float thin = 1.0 - smoothstep(0.0, 0.055, abs(band - move + 0.23));
  film = mix(film, c2, clamp((0.44 * wide + 0.36 * thin) * p_gloss, 0.0, 0.85));
  float low = 1.0 - smoothstep(0.0, 0.28, abs(band + 0.62 + 0.12 * p_gloss));
  film = mix(film, c0, 0.22 * low);
  // edge shading, bottom gusset weight and squeezed crinkles:
  film *= 0.70 + 0.30 * smoothstep(0.0, 0.14, inside);
  film *= 1.0 - 0.16 * smoothstep(0.40, 0.82, -p.y);
  float crinkle = sin(15.0 * p.y + 8.0 * p.x + p_phase) * sin(9.0 * p.x - 4.0 * p.y);
  film *= 1.0 + 0.07 * p_swell * crinkle * smoothstep(-0.25, 0.70, p.y);
  film *= 0.985 + 0.03 * sin(52.0 * (p.x + p.y));
  return vec4(inked(film, d * 2.3), fillw(d, 0.13));
}`,
});

export const seamRidge = defineShape({
  name: 'pouch-seam-ridge',
  about: 'A raised crimped plastic pouch seam ridge with scalloped ribs that squashes down into a thin serrated band.',
  params: { height: 0.79, crimps: 15, gloss: 1, sheen: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float base = -0.90;
  float h = max(p_height, 0.012);
  float hx = 0.93;
  float waves = 6.2831853 * p_crimps * (uv.x + 1.0) / 1.86 + p_phase;
  float rib = 0.5 - 0.5 * cos(waves);
  float crest = 1.0 - 0.13 * rib;
  float r = min(0.075, h * 0.42);
  vec2 q = vec2(abs(uv.x) - hx + r, abs(uv.y - (base + h * 0.5)) - h * 0.5 + r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  d = max(d, uv.y - (base + h * crest));
  float v = clamp((uv.y - base) / h, 0.0, 1.0);
  float shade = 0.36 + 0.50 * v - 0.20 * rib;
  vec3 body = mix(c1, c0, clamp(shade, 0.0, 1.0));
  float glint = smoothstep(0.55, 0.92, v) * (0.35 + 0.35 * rib);
  body = mix(body, c2, 0.58 * glint);
  body *= 0.76 + 0.24 * rib;
  float band = uv.x * 0.55 + v * 0.30 - (p_sheen * 1.5 - 0.45);
  float sw = (1.0 - smoothstep(0.0, 0.20, abs(band))) * p_gloss;
  body = mix(body, c2, clamp(0.58 * sw, 0.0, 0.86));
  body *= 0.76 + 0.24 * smoothstep(0.0, 0.26, v);
  return vec4(inked(body, d * 2.6), fillw(d, 0.10));
}`,
});

export const clampPress = defineShape({
  name: 'pouch-seam-clamp',
  about: 'A wide metal clamp platen with bolts, a rubber pad, threaded screw stem and rounded T-handle.',
  params: { gleam: 0.3, screw: 0 },
  glsl: `float clampBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float jaw = clampBox(p - vec2(0.0, -0.60), vec2(0.95, 0.33), 0.11);
  float shade = clamp(0.44 + 0.36 * (p.y + 0.60) + 0.14 * cos(5.0 * p.x + 0.4) - 0.20 * p.x * p.x, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  float edgeHi = (1.0 - smoothstep(0.0, 0.055, abs(p.y + 0.305))) * (1.0 - smoothstep(0.80, 0.90, abs(p.x)));
  col = mix(col, c2, 0.62 * edgeHi);
  col *= 0.82 + 0.18 * smoothstep(-0.93, -0.60, p.y);
  // rubber pad along the bottom edge:
  float pad = clampBox(p - vec2(0.0, -0.855), vec2(0.86, 0.065), 0.05);
  vec3 padCol = mix(c0 * 0.58, c0 * 0.82, smoothstep(-0.92, -0.79, p.y));
  padCol = mix(padCol, c2, 0.14 * (1.0 - smoothstep(0.0, 0.025, abs(p.y + 0.855))));
  col = mix(col, padCol, fillw(pad, 0.08));
  // two recessed bolts:
  float bolt = min(length(p - vec2(-0.60, -0.58)) - 0.11, length(p - vec2(0.60, -0.58)) - 0.11);
  vec3 boltCol = mix(c0 * 0.55, c1, 0.65);
  float boltHi = 1.0 - smoothstep(0.0, 0.075, min(length(p - vec2(-0.625, -0.605)), length(p - vec2(0.575, -0.605))));
  boltCol = mix(boltCol, c2, 0.55 * boltHi);
  col = mix(col, boltCol, fillw(bolt, 0.05));
  // collar at the top of the jaw:
  float collar = clampBox(p - vec2(0.0, -0.22), vec2(0.20, 0.075), 0.055);
  vec3 collarCol = mix(c0, c1, 0.50 + 0.30 * smoothstep(-0.295, -0.145, p.y));
  collarCol = mix(collarCol, c2, 0.5 * fillw(abs(p.y + 0.185) - 0.018, 0.05));
  col = mix(col, collarCol, fillw(collar, 0.07));
  // threaded screw stem:
  float stem = clampBox(p - vec2(0.0, 0.12), vec2(0.085, 0.35), 0.04);
  float thread = 0.5 + 0.5 * sin((p.y + p_screw) * 62.0);
  vec3 stemCol = mix(c0 * 0.72, c1, 0.35 + 0.35 * thread);
  stemCol = mix(stemCol, c2, 0.5 * (1.0 - smoothstep(0.0, 0.032, abs(p.x + 0.03))));
  stemCol *= 0.90 + 0.10 * thread;
  col = mix(col, stemCol, fillw(stem, 0.06));
  // hub and rounded T-handle:
  float handle = clampBox(p - vec2(0.0, 0.61), vec2(0.48, 0.155), 0.14);
  float hub = clampBox(p - vec2(0.0, 0.43), vec2(0.17, 0.17), 0.09);
  float top = min(handle, hub);
  vec3 hCol = mix(c0, c1, clamp(0.42 + 0.85 * (p.y - 0.42), 0.0, 1.0));
  float band = 1.0 - smoothstep(0.0, 0.10, abs(p.x * 0.55 + p.y * 0.45 - (0.18 + 0.42 * p_gleam)));
  hCol = mix(hCol, c2, 0.72 * band);
  hCol *= 0.82 + 0.18 * smoothstep(0.44, 0.76, p.y);
  col = mix(col, hCol, fillw(top, 0.10));
  float d = min(jaw, min(stem, top));
  float sw = 1.0 - smoothstep(0.0, 0.14, abs(p.x * 0.55 + p.y * 0.45 - (p_gleam * 1.4 - 0.75)));
  col = mix(col, c2, 0.30 * sw);
  return vec4(inked(col, d * 1.9), fillw(d, 0.14));
}`,
});

export const filmCreases = defineShape({
  name: 'pouch-film-creases',
  about: 'Thin puckered crease lines on the plastic film that gather during the squeeze and smooth away.',
  params: { amount: 0, flat: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float amt = p_amount;
  if (amt <= 0.002) return vec4(0.0);
  float d = 1.0;
  float tone = 0.0;
  float curve = 0.0;
  float w = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float yy = 0.40 - 0.20 * fi - 0.018 * fi * fi;
    float wave = (0.075 + 0.015 * fi) * amt * (1.0 - 0.5 * p_flat)
      * sin(4.3 * uv.x * (1.0 + 0.12 * fi) + p_phase + fi * 1.9);
    float cy = yy + wave + 0.10 * uv.x * uv.x - 0.045;
    float width = (0.032 - 0.004 * fi) * amt * (0.55 + 0.35 * (1.0 - p_flat));
    float di = abs(uv.y - cy) - width;
    di = max(di, abs(uv.x) - 0.82);
    if (di < d) {
      d = di;
      tone = fi / 3.0;
      curve = cy;
      w = width;
    }
  }
  vec3 col = mix(c0, c1, 0.45 + 0.35 * (1.0 - tone));
  col = mix(col, c2, 0.50 * (1.0 - smoothstep(0.0, max(w * 0.45, 0.004), abs(uv.y - curve))));
  return vec4(col, fillw(d, 0.045));
}`,
});
