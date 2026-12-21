import { defineShape } from '../core/index.ts';

// Shared clay surface: lighting from the upper left, warm gradient and fine pores. The slab and the dimples
// layer both paint with it in the same coordinates, so a dimple's rim melts into the slab with no seam.
const clayPaint = `
float clayRough(vec2 q, float salt) {
  return vnoise(q * 5.5 + PLAY * 13.0 + salt * 7.0) - 0.5;
}
float clayPits(vec2 q, float salt) {
  vec2 cell = q * vec2(22.0, 27.0) + salt * 11.0 + PLAY * 3.0;
  float fleck = hash21(floor(cell));
  vec2 pore = fract(cell) - 0.5;
  return fillw(length(pore) - 0.15, 0.11) * step(0.84, fleck);
}
vec3 clayPaint(vec2 q, float hx, float hy, float depthK, float grainK, float salt) {
  vec3 n = normalize(vec3(-hx, -hy, 1.0));
  float diff = dot(n, vec3(-0.462, 0.663, 0.589));
  float rough = clayRough(q, salt);
  float light = 0.5 + 0.25 * q.y - 0.15 * q.x + (diff - 0.589) * 1.7 * depthK + 0.12 * rough;
  light = clamp(light, 0.0, 1.0);
  vec3 mid = mix(c0, c2, 0.05 + 0.08 * rough);
  vec3 col = mix(c1 * 0.60, mid, smoothstep(0.09, 0.58, light));
  float hi = smoothstep(0.55, 1.0, light);
  col = mix(col, mix(c0, c2, 0.42), hi * 0.78);
  col *= 1.0 + 0.10 * hi;
  float gr = vnoise(q * 68.0 + PLAY * 9.0 + salt * 5.0) - 0.5;
  float pits = clayPits(q, salt);
  col *= 1.0 + grainK * (0.22 * gr - 0.36 * pits + 0.09 * rough);
  return col;
}
`;

// A soft rounded pillow of clay seen from above, with a rolled edge, a thick shaded side wall and fine pits.
export const claySlab = defineShape({
  name: 'clay-paddle-slab',
  about: 'A soft rounded pillow of clay seen from above with a rolled edge, a shaded side wall and fine pores.',
  params: { thick: 0.06, grain: 1, salt: 0 },
  glsl: clayPaint + `
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.022);
  q.x -= 0.07 * q.y;
  float rough = clayRough(q, p_salt);
  float wob = 0.018 * rough + 0.008 * sin(5.4 * q.x + p_salt * 5.0) * sin(4.8 * q.y + 1.2);
  float ptop = pow(pow(abs(q.x) / 0.87, 3.4) + pow(abs(q.y) / 0.85, 3.4), 1.0 / 3.4);
  float top = (ptop - 1.0 + wob) * 0.96;
  vec2 qs = q + vec2(0.0, p_thick);
  float pside = pow(pow(abs(qs.x) / 0.87, 3.4) + pow(abs(qs.y) / 0.85, 3.4), 1.0 / 3.4);
  float side = (pside - 1.0 + wob) * 0.96;
  float d = min(top, side);
  float lit = clamp(0.5 + 0.25 * q.y - 0.15 * q.x, 0.0, 1.0);
  vec3 face = clayPaint(q, 0.0, 0.0, 0.0, p_grain, p_salt);
  float roll = smoothstep(-0.13, 0.0, top);
  vec3 rimCol = mix(c1 * 0.52, c2, 0.15 + 0.85 * lit);
  vec3 colTop = mix(face, rimCol, roll * 0.82);
  float wallDepth = clamp(-side / max(p_thick * 0.96, 0.001), 0.0, 1.0);
  vec3 wall = c1 * mix(0.85, 0.45, wallDepth) * (0.72 + 0.28 * lit);
  vec3 col = mix(colTop, wall, smoothstep(-0.008, 0.006, top));
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

// A row of round dimples pressed into the clay one after another, each a shaded bowl inside a squeezed-up lip.
export const clayDimples = defineShape({
  name: 'clay-paddle-dimples',
  about: 'A row of round depressions pressed into clay, each a shadowed bowl ringed by a raised lip of squeezed clay.',
  params: {
    count: 5,
    spacing: 0.23,
    dimple: 0.088,
    bend: 0.14,
    tilt: 0,
    press: 0,
    depth: 0.8,
    lip: 0.72,
    settle: 0,
    grain: 1,
    salt: 0,
  },
  glsl: clayPaint + `
float rowHalf() {
  return max(0.5 * p_spacing * (p_count - 1.0), 0.0001);
}
vec2 rowFrame(vec2 uv) {
  return rot2(-p_tilt) * (uv - vec2(0.0, -0.018));
}
vec2 dimpleCenter(float fi) {
  float cx = (fi - 0.5 * (p_count - 1.0)) * p_spacing;
  float nx = clamp(cx / rowHalf(), -1.0, 1.0);
  return vec2(cx, p_bend * (1.0 - nx * nx));
}
float dimpleLocal(float fi) {
  return clamp((p_press * p_count - fi) / 0.5, 0.0, 1.0);
}
float dimpleGrow(float fi) {
  float v = clamp(dimpleLocal(fi) / 0.35, 0.0, 1.0);
  return v * v * (3.0 - 2.0 * v);
}
float dimpleR(float fi) {
  return p_dimple * (1.0 + 0.08 * (hash21(vec2(fi * 9.7 + 1.3, p_salt * 13.0 + 2.0)) - 0.5));
}
float dimpleDepthK(float fi) {
  return p_depth * (1.0 + 0.14 * (hash21(vec2(fi * 5.1 + 7.2, p_salt * 17.0 + 4.0)) - 0.5));
}
float dimpleOuter() {
  return p_dimple * 1.04 * (1.12 + 0.26 * p_lip);
}
float dimpleHeight(vec2 uv) {
  vec2 r = rowFrame(uv);
  float h = 0.0;
  float settle = clamp(p_settle, 0.0, 1.0);
  for (int k = 0; k < 8; k++) {
    float fi = float(k);
    if (fi < p_count) {
      float local = dimpleLocal(fi);
      if (local > 0.0) {
        float pr = local * local * (3.0 - 2.0 * local);
        float grow = dimpleGrow(fi);
        float R = max(dimpleR(fi) * grow, 0.001);
        vec2 l = r - dimpleCenter(fi);
        float rl = length(l);
        float u = rl / R;
        float bowl = max(0.0, 1.0 - u * u);
        bowl = bowl * bowl;
        h += -R * dimpleDepthK(fi) * 0.88 * (1.0 - 0.12 * settle) * pr * bowl;
        float lipW = max(p_dimple * (0.12 + 0.26 * p_lip) * grow, 0.001);
        float s = clamp((rl - R) / lipW, 0.0, 1.0);
        float lipAmp = p_lip * 0.027 * (1.0 - 0.28 * settle);
        h += lipAmp * pr * 4.0 * s * (1.0 - s) * step(R, rl);
      }
    }
  }
  return h;
}
float dimpleMask(vec2 uv) {
  vec2 r = rowFrame(uv);
  float outer = dimpleOuter();
  float m = 1.0;
  for (int k = 0; k < 8; k++) {
    float fi = float(k);
    if (fi < p_count) {
      if (dimpleLocal(fi) > 0.001) {
        m = min(m, length(r - dimpleCenter(fi)) - outer * dimpleGrow(fi));
      }
    }
  }
  return m;
}
vec4 shape(vec2 uv) {
  float m = dimpleMask(uv);
  float e = 0.006;
  float h0 = dimpleHeight(uv);
  float hx = (dimpleHeight(uv + vec2(e, 0.0)) - h0) / e;
  float hy = (dimpleHeight(uv + vec2(0.0, e)) - h0) / e;
  vec2 q = uv + vec2(0.0, 0.032);
  q.x -= 0.07 * q.y;
  vec3 col = clayPaint(q, hx, hy, p_depth, p_grain, p_salt);
  float bowlD = clamp(-h0 / 0.085, 0.0, 1.0);
  col = mix(col, c1 * 0.48, 0.22 * bowlD);
  return vec4(col, fillw(m, 0.08));
}`,
});

// A smooth wooden paddle seen face-on: a broad rounded blade on a short handle with warm grain and a bevel.
export const clayPaddle = defineShape({
  name: 'clay-paddle-tool',
  about: 'A smooth wooden paddle seen face-on with a broad rounded blade, a short handle with a hang hole and soft grain.',
  params: { grain: 1, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 b = abs(p) - vec2(0.36, 0.26);
  float blade = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.28;
  vec2 hq = p - vec2(0.0, clamp(p.y, 0.36, 0.76));
  float handle = length(hq) - 0.145;
  float k = 0.10;
  float h = clamp(0.5 + 0.5 * (handle - blade) / k, 0.0, 1.0);
  float d = mix(handle, blade, h) - k * h * (1.0 - h);
  float hole = length(p - vec2(0.0, 0.80)) - 0.042;
  d = max(d, -hole);
  float sun = dot(p, vec2(-0.52, 0.64));
  float wob = sin(p.y * 4.1 + PLAY * 7.0 + p_salt * 5.0);
  float grain1 = vnoise(vec2(p.x * 15.0 + 2.2 * wob, p.y * 3.8 + p_salt * 3.0)) - 0.5;
  float lines = sin(p.x * 21.0 + 2.4 * wob + 2.4 * grain1 + PLAY * 9.0 + p_salt * 6.0);
  float light = clamp(0.52 + 0.62 * sun + 0.20 * grain1 + 0.025 * lines, 0.0, 1.0);
  vec3 wood = mix(c0 * 0.42, c0, smoothstep(0.0, 0.6, light));
  wood = mix(wood, c2, smoothstep(0.58, 1.0, light) * 0.62);
  float band = smoothstep(-0.15, 0.0, d);
  wood = mix(wood, c2, band * smoothstep(0.05, 0.5, sun) * 0.75);
  wood = mix(wood, c1 * 0.5, band * smoothstep(0.05, 0.5, -sun) * 0.45);
  float seam = fillw(abs(p.y - 0.34) - 0.014, 0.02) * step(abs(p.x), 0.2);
  wood = mix(wood, c1 * 0.5, seam * 0.45);
  wood *= 1.0 + p_grain * (0.035 * lines + 0.10 * grain1);
  return vec4(inked(wood, d), fillw(d, 0.055));
}`,
});
