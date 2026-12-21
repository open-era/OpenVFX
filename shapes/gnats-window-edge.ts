import { defineShape } from '../core/index.ts';

export const litWindow = defineShape({
  name: 'lit-window',
  about: 'A bright four-pane sash window with a cross muntin, a sill and light pouring through the glass.',
  params: { frame: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float bar = 0.05 * p_frame;
  float outer = max(q.x - 0.88, q.y - 0.86);
  float glass = max(q.x - 0.72, q.y - 0.68);
  float sash = max(outer, -glass);
  float sill = max(q.x - 0.96, max(uv.y + 0.845, -0.945 - uv.y));
  float vm = max(q.x - bar, q.y - 0.68);
  float hm = max(q.y - bar, q.x - 0.72);
  float muntin = min(vm, hm);
  float frameD = min(sash, min(sill, muntin));
  float d = min(glass, frameD);
  // Bright glass: a warm gradient from the hot centre to the cooler rim, with a soft reflection streak.
  vec2 g = uv / vec2(0.72, 0.68);
  float lit = clamp(1.10 - 0.55 * length(g * vec2(0.88, 1.0) - vec2(0.0, 0.10)), 0.0, 1.0);
  float sheen = 1.0 - smoothstep(0.0, 0.18, abs(uv.x + 0.28 + uv.y * 0.24));
  vec3 pane = mix(c0, c1, 0.62 * lit);
  pane = mix(pane, c1, 0.22 * sheen);
  // Sash, sill and muntins: deep secondary, with a thin lit bevel where the glass shines on them.
  float nearGlass = 1.0 - smoothstep(0.0, 0.10, max(glass, 0.0));
  float bevel = 1.0 - smoothstep(0.0, 0.04, max(-sash, 0.0));
  vec3 frameCol = mix(c2, c0, 0.10 + 0.16 * nearGlass);
  frameCol = mix(frameCol, c1, 0.12 * bevel * nearGlass);
  vec3 sillCol = mix(c2, c0, 0.12 + 0.28 * (1.0 - smoothstep(0.0, 0.06, abs(uv.y + 0.845))));
  vec3 muntinCol = mix(c2, c0, 0.06);
  float inGlass = fillw(glass, 0.7);
  float inMuntin = fillw(muntin, 0.09);
  float inSill = fillw(sill, 0.10);
  float innerShade = 1.0 - smoothstep(0.0, 0.05, -glass);
  vec3 col = mix(frameCol, pane, inGlass);
  col = mix(col, mix(c2, c0, 0.5), 0.22 * inGlass * innerShade * (1.0 - inMuntin));
  col = mix(col, muntinCol, inMuntin);
  col = mix(col, sillCol, inSill);
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

export const windowRim = defineShape({
  name: 'window-rim',
  about: 'The hot lit edge hugging every pane of the window, with light spilling onto the sash.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float glass = max(q.x - 0.72, q.y - 0.68);
  float inner = max(glass, -glass - 0.085);
  float outer = max(-glass, glass - 0.052);
  float d = min(inner, outer);
  float t = clamp(-glass / 0.085, 0.0, 1.0);
  vec3 innerCol = mix(c1, c0, smoothstep(0.10, 0.60, t));
  vec3 outerCol = mix(c0, c2, 0.35);
  vec3 col = mix(outerCol, innerCol, step(glass, 0.0));
  return vec4(col, fillw(d, 0.18) * clamp(p_power, 0.0, 1.0));
}`,
});

export const windowHalo = defineShape({
  name: 'window-halo',
  about: 'Light spilling around a lit window: a soft glow on soft themes, a crisp band of light on flat ones.',
  params: { fit: 0.74 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = vec2(0.80, 0.77) * p_fit;
  float r = 0.16 * p_fit;
  vec2 q = abs(uv) - (b - vec2(r));
  float dist = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  float border = 1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y)));
  if (EDGE > 0.2) {
    float g = halo(max(dist, 0.0), 0.62);
    vec3 col = mix(c0, c1, 1.0 - smoothstep(0.10, 0.70, g));
    return vec4(col, g * border);
  }
  float band = abs(dist - 0.060) - 0.100;
  vec3 col = mix(c0, c1, smoothstep(0.02, 0.14, dist));
  return vec4(col, fillw(band, 0.30) * border);
}`,
});

export const gnatCluster = defineShape({
  name: 'gnat-cluster',
  about: 'Three tiny gnats in flight, each with a dark body, bright beating wings and a heading of its own.',
  params: {
    x1: 0.17, y1: 0.0, a1: 0.0, w1: 1.0,
    x2: -0.09, y2: 0.15, a2: 2.0, w2: 0.6,
    x3: -0.09, y3: -0.15, a3: -2.0, w3: 0.8,
  },
  glsl: `vec4 oneGnat(vec2 uv, float gx, float gy, float ga, float gb) {
  vec2 q = rot2(-ga) * (uv - vec2(gx, gy));
  float beat = clamp(gb, 0.0, 1.0);
  vec2 side = vec2(q.x, abs(q.y));
  float ang = mix(2.5, 0.95, beat);
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 wc = side - dir * (0.11 + 0.08 * beat);
  float along = dot(wc, dir);
  float across = dot(wc, vec2(-dir.y, dir.x));
  float wingD = (length(vec2(along / (0.21 + 0.05 * beat), across / 0.070)) - 1.0) * 0.070;
  float bodyD = length(q * vec2(1.0, 2.7)) - 0.23;
  float headD = length(q - vec2(0.20, 0.0)) - 0.088;
  float dB = min(bodyD, headD);
  float aW = fillw(wingD, 0.20);
  float aB = fillw(dB, 0.20);
  vec3 wing = mix(c1, c0, 0.40);
  vec3 body = mix(c2, c0, 0.18 + 0.30 * smoothstep(-0.11, 0.08, q.y));
  vec3 col = mix(wing, inked(body, dB), aB);
  return vec4(col, max(aW, aB));
}
vec4 pickGnat(vec4 a, vec4 b) { return b.a > a.a ? b : a; }
vec4 shape(vec2 uv) {
  vec4 g = oneGnat(uv, p_x1, p_y1, p_a1, p_w1);
  g = pickGnat(g, oneGnat(uv, p_x2, p_y2, p_a2, p_w2));
  g = pickGnat(g, oneGnat(uv, p_x3, p_y3, p_a3, p_w3));
  return g;
}`,
});
