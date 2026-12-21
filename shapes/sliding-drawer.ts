import { defineShape } from '../core/define.ts';

const RBOX = `float rbox(vec2 p, vec2 c, vec2 b, float r) {
  float rr = min(r, 0.5 * min(b.x, b.y));
  vec2 q = abs(p - c) - b + rr;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - rr;
}`;

export const drawerCabinet = defineShape({
  name: 'drawer-cabinet',
  about: 'A wooden cabinet with two closed drawers, an open bottom bay, a cornice and a plinth.',
  params: { grain: 0 },
  glsl: `${RBOX}
vec3 closedDrawer(vec3 col, vec2 p, float yc) {
  vec2 c = vec2(0.0, yc);
  float front = rbox(p, c, vec2(0.80, 0.18), 0.045);
  col = mix(col, mix(c0, c1, 0.22), fillw(front, 0.3));
  col = mix(col, c1 * 0.6, stroke(front, 0.016) * 0.6);
  float panel = rbox(p, c, vec2(0.67, 0.115), 0.035);
  col = mix(col, mix(c0, c1, 0.42), fillw(panel, 0.16));
  col = mix(col, c1 * 0.6, stroke(panel, 0.014) * 0.55);
  float knob = length(p - c) - 0.078;
  col = mix(col, c1 * 0.42, fillw(knob - 0.024, 0.05));
  col = mix(col, mix(c1, c2, 0.84), fillw(knob, 0.07));
  col = mix(col, mix(c2, c0, 0.62), fillw(length(p - (c + vec2(-0.022, 0.026))) - 0.028, 0.03) * 0.8);
  return col;
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  float body = rbox(p, vec2(0.0, -0.02), vec2(0.92, 0.88), 0.07);
  float cornice = rbox(p, vec2(0.0, 0.86), vec2(0.98, 0.075), 0.035);
  float plinth = rbox(p, vec2(0.0, -0.93), vec2(0.95, 0.065), 0.03);
  float sil = min(body, min(cornice, plinth));
  float grain = sin(p.y * 76.0 + p_grain + 1.6 * sin(p.x * 6.5 + 0.7 * p_grain)) * 0.5 + 0.5;
  float tone = 0.48 + 0.15 * grain + 0.09 * (0.5 - 0.5 * p.y);
  vec3 col = mix(c1, c0, clamp(tone, 0.0, 1.0));
  float trim = min(cornice, plinth);
  col = mix(col, mix(c1, c2, 0.72), fillw(trim, 0.2));
  col = mix(col, c2, fillw(rbox(p, vec2(0.0, 0.905), vec2(0.95, 0.018), 0.01), 0.04) * 0.8);
  col = closedDrawer(col, p, 0.53);
  col = closedDrawer(col, p, 0.04);
  float bay = rbox(p, vec2(0.0, -0.53), vec2(0.74, 0.30), 0.045);
  vec3 depth = mix(c1 * 0.15, c1 * 0.34, clamp((p.y + 0.83) / 0.6, 0.0, 1.0));
  col = mix(col, depth, fillw(bay, 0.3));
  col = mix(col, mix(c1, c2, 0.55), stroke(bay, 0.022) * 0.6);
  return vec4(inked(col, sil), fill(sil));
}`,
});

export const drawerFront = defineShape({
  name: 'drawer-front',
  about: 'A framed wooden drawer front with an inset panel and a round pull knob.',
  params: {},
  glsl: `${RBOX}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float panel = rbox(q, vec2(0.0), vec2(2.18, 0.90), 0.16);
  float inset = rbox(q, vec2(0.0), vec2(1.86, 0.64), 0.12);
  float knob = length(q) - 0.34;
  float grain = sin(q.x * 11.0 + q.y * 3.4 + PLAY * 29.0) * 0.5 + 0.5;
  float tone = 0.5 + 0.12 * grain + 0.1 * q.y;
  vec3 col = mix(c1, c0, clamp(tone, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.45), fillw(inset, 0.35));
  col = mix(col, c1 * 0.56, stroke(inset, 0.045) * 0.75);
  col = mix(col, c1 * 0.48, fillw(knob - 0.11, 0.16));
  col = mix(col, mix(c1, c2, 0.84), fillw(knob, 0.22));
  col = mix(col, mix(c2, c0, 0.62), fillw(length(q - vec2(-0.10, 0.12)) - 0.13, 0.12) * 0.8);
  return vec4(inked(col, panel), fill(panel));
}`,
});

export const drawerTray = defineShape({
  name: 'drawer-tray',
  about: 'The open wooden tray of a drawer seen from above, with a dark interior and a bright rim.',
  params: {},
  glsl: `${RBOX}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float ox = max(ASPECT - 0.28, 0.04);
  float outer = rbox(q, vec2(0.0), vec2(ox, 0.82), 0.22);
  float ix = max(ASPECT - 0.52, 0.02);
  float inner = rbox(q, vec2(0.0, 0.08), vec2(ix, 0.50), 0.16);
  float grain = sin(q.x * 7.0 + q.y * 26.0 + PLAY * 23.0) * 0.5 + 0.5;
  vec3 wood = mix(c1, c0, 0.5 + 0.16 * grain);
  vec3 cav = mix(c1 * 0.2, c1 * 0.46, clamp(q.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 col = mix(wood, cav, fillw(inner, 0.3));
  col = mix(col, mix(c0, c1, 0.35), stroke(inner, 0.05) * 0.6);
  col = mix(col, c1 * 0.55, fillw(q.y + 0.72, 0.3) * 0.35);
  return vec4(inked(col, outer), fill(outer));
}`,
});
