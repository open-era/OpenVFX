import { defineShape } from '../core/define.ts';

// A square wire grid lying on the snow, bent along a curved carve arc that sweeps through it. Everything is in the
// quad's own uv (-1..1): the arc is given by its centre, radius, mid angle and half-span, all from the effect, so
// the painted lattice matches the carve ribbon and the snow spray laid in the same ground plane.
export const slopeCarveGrid = defineShape({
  name: 'snowboard-carve-grid',
  about: 'A square wire grid on the snow that pinches into a curved carve trough and is dragged along its direction.',
  params: {
    cells: 8, width: 0.024, pinch: 0.9, shear: 0.11, band: 0.28,
    head: 1, amt: 1, cx: 0.65, cy: -1.09, rad: 1.63, mid: 2.1, span: 0.68, bright: 0.9,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  // Nearest point on the carve arc: centre p_cx,p_cy, radius p_rad, angles p_mid +/- p_span.
  vec2 ctr = vec2(p_cx, p_cy);
  vec2 rel = uv - ctr;
  float rr = length(rel);
  float ang = atan(rel.y, rel.x);
  float da = atan(sin(ang - p_mid), cos(ang - p_mid));
  float dc = clamp(da, -p_span, p_span);
  vec2 nrm = vec2(cos(p_mid + dc), sin(p_mid + dc));
  float radial = rr - p_rad;
  float s = (dc + p_span) / (2.0 * max(p_span, 1e-4));
  float inside = abs(da) <= p_span ? 1.0 : 0.0;
  float dist = inside > 0.5 ? abs(radial) : length(uv - (ctr + p_rad * nrm));
  vec2 away = nrm * (radial >= 0.0 ? 1.0 : -1.0);
  vec2 trav = vec2(-nrm.y, nrm.x);

  // The board edge drags the grid as its head passes: a wake behind it and a stronger hump at the cutting edge.
  float wake = 1.0 - smoothstep(p_head - 0.04, p_head + 0.10, s);
  float start = smoothstep(0.0, 0.08, p_head);
  float hump = exp(-(s - p_head) * (s - p_head) / 0.0256);
  float g = p_amt * wake * start * (0.72 + 0.72 * hump);
  float core = exp(-(dist / max(p_band, 0.01)) * (dist / max(p_band, 0.01)));

  // Inverse warp: the lattice is pinched toward the carve trough and dragged along the carve direction.
  float pull = dist * core * g;
  vec2 q = uv + away * (p_pinch * pull) - trav * (p_shear * core * g * (0.62 + 0.38 * hump));

  // Wires at cell boundaries; the patch fills uv -0.90..0.90.
  float pitch = 1.80 / max(p_cells, 1.0);
  vec2 gq = (q + 0.90) / pitch;
  vec2 off = (fract(gq + 0.5) - 0.5) * pitch;
  vec2 aw = abs(off);
  float lw = p_width * 0.5;
  if (lw <= 0.0002) return vec4(0.0);
  float hwire = stroke(aw.y, lw);
  float vwire = stroke(aw.x, lw);
  float joint = stroke(length(off), lw * 1.45);
  float near = clamp(core * g * p_bright, 0.0, 1.0);
  vec3 rgb = hwire >= vwire ? mix(c0, c2, near) : mix(c1, c2, near);
  rgb = mix(rgb, c2, near * 0.35);
  float a = max(max(hwire, vwire), joint * 0.9);
  float mask = 1.0 - smoothstep(0.90 + lw, 0.935 + lw, max(abs(uv.x), abs(uv.y)));
  a *= mask;
  return vec4(rgb, EDGE > 0.2 ? a : step(0.5, a));
}`,
});
