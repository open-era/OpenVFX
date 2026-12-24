import { defineShape } from '../core/define.ts';

// Top-down stylised city map card: rounded frame, land paper, block buildings and parks, street grid and an
// optional coastal inlet. The map is magnified around a focus point by p_zoom and p_pan so a UI can zoom in on it.
export const cityMap = defineShape({
  name: 'city-map',
  about: 'A rounded map panel with street grids, city blocks, parks and a coastal inlet, zoomed around a focus point.',
  params: { zoom: 1, pan: 0, focusX: 0, focusY: 0, blocks: 5, coast: 0.3 },
  glsl: `float cmBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dOut = cmBox(uv, vec2(0.955, 0.955), 0.16);
  float dWin = cmBox(uv, vec2(0.855, 0.855), 0.085);
  vec2 m = uv / (0.855 * p_zoom) + vec2(p_focusX, p_focusY) * p_pan;
  float g = 2.0 / max(p_blocks, 1.0);
  float grain = 0.5 * vnoise(m * 6.0 + 3.1) + 0.5 * vnoise(m * 15.0 + 9.2);
  vec3 paint = mix(c1, mix(c1, c2, 0.16), 0.4 * grain);
  vec2 gpos = (m + 1.0) / g;
  vec2 ci = floor(gpos);
  vec2 l = (gpos - (ci + 0.5)) * g;
  float h = hash21(ci + 0.31 + 3.7 * PLAY);
  float h2 = hash21(ci + 11.9 + 5.1 * PLAY);
  float ws = g * 0.095;
  float hb = g * 0.335;
  float gap = g * 0.070;
  float bd = 1e3;
  vec3 bcol = paint;
  if (h < 0.11) {
    float pd = cmBox(l, vec2(hb), g * 0.05);
    float dots = 1e3;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 tp = (vec2(hash21(ci + fi * 3.17 + 1.3), hash21(ci + fi * 5.71 + 4.2)) - 0.5) * g * 0.46;
      dots = min(dots, length(l - tp) - g * 0.050);
    }
    bd = pd;
    bcol = mix(mix(c2, c0, 0.30), mix(c1, c0, 0.10), fillw(dots, 0.12));
  } else {
    vec3 bc = mix(c1, c0, 0.22 + 0.40 * h2);
    float split = hash21(ci + 27.3 + PLAY * 9.0);
    if (split < 0.42) {
      float hw = hb * 0.5 - gap * 0.5;
      vec2 lo = l - vec2(hb * 0.5 + gap * 0.5, 0.0);
      vec2 ro = l + vec2(hb * 0.5 + gap * 0.5, 0.0);
      bd = min(cmBox(lo, vec2(hw, hb), g * 0.035), cmBox(ro, vec2(hw, hb), g * 0.035));
    } else if (split < 0.74) {
      float hw = hb * 0.5 - gap * 0.5;
      vec2 lo = l - vec2(0.0, hb * 0.5 + gap * 0.5);
      vec2 ro = l + vec2(0.0, hb * 0.5 + gap * 0.5);
      bd = min(cmBox(lo, vec2(hb, hw), g * 0.035), cmBox(ro, vec2(hb, hw), g * 0.035));
    } else {
      bd = cmBox(l, vec2(hb), g * 0.045);
    }
    bcol = bc;
    bcol = mix(bcol, mix(c0, c1, 0.35), 0.7 * stroke(bd + g * 0.055, g * 0.012));
  }
  paint = mix(paint, inked(bcol, bd * 1.7), fillw(bd, 0.14));
  vec2 gd = abs(fract(gpos + 0.5) - 0.5) * g;
  float sd = min(gd.x, gd.y);
  paint = mix(paint, c0, stroke(sd, ws));
  float yc = 0.34 + 0.12 * (PLAY - 0.5);
  float dy = (m.y - yc) / 0.44;
  float bay = exp(-dy * dy);
  float wig = 0.055 * sin(m.y * 8.0 + PLAY * 17.0) + 0.028 * sin(m.y * 19.0 + 1.4);
  float shore = 1.34 - p_coast * (1.62 * bay + 0.14) + wig * p_coast;
  float w = m.x - shore;
  float wcov = fillw(-w, 0.10);
  float depth = max(w, 0.0);
  vec3 waterCol = mix(mix(c2, c0, 0.30), c2, smoothstep(0.0, 0.24, depth));
  paint = mix(paint, waterCol, wcov);
  paint = mix(paint, mix(c0, c1, 0.2), stroke(w, 0.012));
  paint = mix(paint, mix(c2, c0, 0.55), 0.65 * stroke(w - 0.075, 0.009) * fillw(0.02 - w, 0.1));
  paint = mix(paint, mix(c2, c0, 0.55), 0.45 * stroke(w - 0.15, 0.008) * fillw(0.02 - w, 0.1));
  vec3 frameCol = mix(c2, c1, 0.15);
  vec3 col = mix(frameCol, paint, fillw(dWin, 0.55));
  col = mix(col, c0, stroke(dWin - 0.022, 0.012));
  col = mix(col, mix(c2, c1, 0.6), stroke(dOut + 0.028, 0.011));
  col = inked(col, dOut);
  return vec4(col, fillw(dOut, 1.0));
}`,
});

// Corner-bracket focus reticle that frames the highlighted route while the map zooms in.
export const zoomReticle = defineShape({
  name: 'zoom-reticle',
  about: 'Four corner brackets with small mid-edge ticks that frame a zoomed view.',
  params: {},
  glsl: `float zrBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float outlineD = abs(zrBox(uv, vec2(0.80, 0.80), 0.11)) - 0.042;
  float corner = min(a.x, a.y) - 0.56;
  float covB = fillw(max(outlineD, -corner), 0.18);
  float dTB = max(abs(a.y - 0.80) - 0.040, a.x - 0.15);
  float dLR = max(abs(a.x - 0.80) - 0.040, a.y - 0.15);
  float covT = fillw(min(dTB, dLR), 0.20);
  float cov = max(covB, covT);
  vec3 col = mix(c0, c2, step(0.02, covT * (1.0 - covB)));
  return vec4(col, cov);
}`,
});

// Teardrop destination pin: tip at uv y = -0.88, round crown at the top with a punched eye and an accent ring.
export const mapPin = defineShape({
  name: 'map-pin',
  about: 'A teardrop map pin with a punched circular eye and a coloured ring around the eye.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(0.0, 0.30);
  float dc = length(uv - c) - 0.56;
  float up = uv.y + 0.88;
  float wedge = max(up, abs(uv.x) * 0.8802 - up * 0.4746);
  float dOuter = min(dc, wedge);
  float dHole = length(uv - c) - 0.235;
  float d = max(dOuter, -dHole);
  vec3 body = mix(c2, c0, smoothstep(-0.45, 0.85, uv.y - 0.35 * uv.x));
  body = mix(body, c1, stroke(dHole - 0.055, 0.035));
  return vec4(inked(body, d), fillw(d, 0.5));
}`,
});
