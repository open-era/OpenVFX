import { defineShape } from '../core/define.ts';

// Flat fallback for one storey of the tower: four riveted I-beam legs drawn in the effect plane, at the
// positions the solid column mesh takes in a flat projection (right, away * 0.5 + height * 0.866).
export const steelTier = defineShape({
  name: 'steel-tier',
  about: 'Four riveted steel I-beam legs of one tower storey, lit from the left with a shaded right flange.',
  params: { x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, x3: 0, y3: 0, bw: 0.2, bh: 0.7 },
  glsl: `float barSdf(vec2 q, vec2 c, vec2 h) {
  vec2 d = abs(q - c) - h;
  return max(d.x, d.y);
}
vec4 shape(vec2 uv) {
  vec2 hb = vec2(p_bw, p_bh);
  float d = 1.0;
  float lx = 0.0;
  float ly = 0.0;
  float di = barSdf(uv, vec2(p_x0, p_y0), hb);
  if (di < d) { d = di; lx = (uv.x - p_x0) / max(p_bw, 0.01); ly = (uv.y - p_y0) / max(p_bh, 0.01); }
  di = barSdf(uv, vec2(p_x1, p_y1), hb);
  if (di < d) { d = di; lx = (uv.x - p_x1) / max(p_bw, 0.01); ly = (uv.y - p_y1) / max(p_bh, 0.01); }
  di = barSdf(uv, vec2(p_x2, p_y2), hb);
  if (di < d) { d = di; lx = (uv.x - p_x2) / max(p_bw, 0.01); ly = (uv.y - p_y2) / max(p_bh, 0.01); }
  di = barSdf(uv, vec2(p_x3, p_y3), hb);
  if (di < d) { d = di; lx = (uv.x - p_x3) / max(p_bw, 0.01); ly = (uv.y - p_y3) / max(p_bh, 0.01); }
  vec3 col = mix(c1, c0, 1.0 - smoothstep(-0.6, 0.85, lx));
  col = mix(col, c2, fillw(abs(lx + 0.55) - 0.13, 0.1) * 0.9);
  col *= 1.0 - 0.32 * fillw(abs(lx - 0.68) - 0.17, 0.12);
  float rv = fract(ly * 2.3 + 0.5) - 0.5;
  float riv = length(vec2(lx - 0.02, rv * 0.66)) - 0.075;
  col = mix(col, c2, fillw(riv, 0.06) * 0.9);
  col *= 1.0 - 0.28 * fillw(abs(abs(ly) - 0.93) - 0.045, 0.1);
  return vec4(inked(col, d), fillw(d, 0.05));
}`,
});

// Flat fallback for a round steel girder hoop seen from the flat camera: its quad is twice as wide as tall, so the
// ring is a circle in uv and an ellipse on screen.
export const steelHoop = defineShape({
  name: 'steel-hoop',
  about: 'A riveted steel girder hoop, lit along its upper rim and shaded underneath.',
  params: { radius: 0.86, width: 0.16, bolts: 16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_radius) - p_width * 0.5;
  float up = clamp(uv.y / max(p_radius, 0.01), -1.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(-0.85, 0.7, up));
  col = mix(col, c2, fillw(abs(r - p_radius - p_width * 0.2) - p_width * 0.11, 0.05) * clamp(up * 1.2 + 0.08, 0.0, 1.0) * 0.92);
  col *= 1.0 - 0.38 * fillw(abs(r - p_radius + p_width * 0.24) - p_width * 0.13, 0.06) * clamp(-up, 0.0, 1.0);
  float ang = atan(uv.y, uv.x + 0.00001) / 6.2831853 * p_bolts;
  float cell = fract(ang + 0.5) - 0.5;
  float bolt = length(vec2(cell * p_radius * 0.46, r - p_radius));
  col = mix(col, c2, fillw(bolt - 0.032, 0.045) * 0.9);
  return vec4(inked(col, d), fillw(d, 0.06));
}`,
});

// Flat fallback for the crown mast: a tapered steel needle with collar bands and a glowing tip.
export const steelSpire = defineShape({
  name: 'steel-spire',
  about: 'A tapered steel mast with collar bands and a hot tip.',
  params: { baseW: 0.78, tipY: 0.93, ring1: -0.4, ring2: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float hw = p_baseW * clamp((p_tipY - uv.y) / (p_tipY + 0.9), 0.0, 1.0);
  float d = max(max(abs(uv.x) - hw, uv.y - p_tipY), -uv.y - 0.9);
  float nx = uv.x / max(hw, 0.015);
  vec3 col = mix(c1, c0, 1.0 - smoothstep(-0.55, 0.75, nx));
  col = mix(col, c2, fillw(abs(nx + 0.42) - 0.16, 0.1) * 0.9);
  col *= 1.0 - 0.3 * fillw(abs(nx - 0.52) - 0.16, 0.1);
  float band = max(fillw(abs(uv.y - p_ring1) - 0.032, 0.04), fillw(abs(uv.y - p_ring2) - 0.03, 0.04));
  col = mix(col, c2, band * 0.92);
  col *= 1.0 - 0.25 * fillw(abs(uv.y - p_ring1 + 0.075) - 0.022, 0.03);
  float tip = length(vec2(uv.x, (uv.y - 0.86) * 1.15)) - 0.13;
  col = mix(col, c2, fillw(tip, 0.05));
  return vec4(inked(col, d), fillw(d, 0.05));
}`,
});

// Ground contact pad on the floor: a round steel base plate with leg sockets, rim bolts and a blueprint ring that
// lights up as each storey locks.
export const steelBase = defineShape({
  name: 'steel-base',
  about: 'A round steel base plate with four leg sockets, rim bolts and a blueprint ring that lights as storeys lock in.',
  params: { spin: 0, pulse: 0, lock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) - p_spin;
  vec2 q = vec2(cos(a), sin(a)) * r;
  float d = r - 0.9;
  vec3 col = mix(c0 * 0.52, c0 * 0.8, 1.0 - smoothstep(0.05, 0.88, r));
  col *= 0.88 + 0.12 * step(0.5, fract(r * 9.0));
  col = mix(col, c0, fillw(abs(r - 0.81) - 0.075, 0.08));
  float tick = floor((a / 6.2831853 + 0.5) * 16.0);
  float lit = step(tick, p_lock * 16.0 - 0.5);
  float dash = step(0.38, fract((a / 6.2831853 + 0.5) * 16.0));
  col = mix(col, c1, fillw(abs(r - 0.6) - 0.032, 0.04) * (0.3 + 0.7 * max(dash, lit)));
  vec2 sq = abs(abs(q) - vec2(0.33, 0.33)) - vec2(0.085, 0.085);
  float sock = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0);
  col = mix(col, c0, fillw(sock - 0.035, 0.07));
  col = mix(col, c1, fillw(sock - 0.005, 0.05) * 0.9);
  col = mix(col, c1, fillw(sock + 0.04, 0.05));
  // centre hub
  col = mix(col, c1, fillw(r - 0.16, 0.06) * 0.8);
  col = mix(col, c2, fillw(r - 0.055, 0.05));
  float ang = (a / 6.2831853 + 0.5) * 12.0;
  float cell = fract(ang) - 0.5;
  float bolt = length(vec2(cell * 0.5, r - 0.81));
  col = mix(col, c2, fillw(bolt - 0.034, 0.04) * 0.92);
  if (p_pulse > 0.001) {
    float pr = 0.22 + 0.66 * p_pulse;
    float ringD = fillw(abs(r - pr) - 0.05, 0.05);
    col = mix(col, c2, ringD * (1.0 - p_pulse) * 1.5);
  }
  return vec4(inked(col, d), fillw(d, 0.06));
}`,
});
