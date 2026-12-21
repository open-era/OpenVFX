import { defineShape } from '../core/define.ts';

/** Rounded rectangle outline in [right, up] units, counter-clockwise. */
function roundRect(hw: number, hh: number, r: number, n = 4): [number, number][] {
  const out: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-(hw - r), hh - r, Math.PI / 2],
    [-(hw - r), -(hh - r), Math.PI],
    [hw - r, -(hh - r), 1.5 * Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + i * (Math.PI / 2) / n;
      out.push([+(cx + Math.cos(a) * r).toFixed(5), +(cy + Math.sin(a) * r).toFixed(5)]);
    }
  }
  return out;
}

/** Solid slab of the tally board in board-local units (right, away, up): rounded outline, beveled edge, 0.22 deep. */
export const TALLY_SLAB = {
  kind: 'extrude' as const,
  outline: roundRect(0.94, 0.59, 0.09),
  depth: 0.22,
  bevel: 0.025,
};

export const tallySlate = defineShape({
  name: 'tally-slate',
  about: 'A recessed writing surface with a chamfered rim and four round fasteners.',
  params: { rim: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  vec2 q = a - vec2(0.85, 0.5);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09;
  float pin = length(a - vec2(0.94, 0.59) + 0.62 * p_rim);
  float lip = -d - p_rim;
  vec3 face = c0 * (0.46 + 0.14 * uv.y + 0.21 * dot(uv, uv));
  vec3 metal = mix(c1, c2, smoothstep(-0.6, 0.6, uv.y));
  metal *= 0.62 + 0.34 * fillw(d + 0.026, 0.04);
  vec3 rgb = mix(face, metal, fillw(lip, 0.06));
  rgb = mix(rgb, c2, stroke(lip - 0.03, 0.014));
  rgb = mix(rgb, c0 * 0.35, fillw(pin - 0.28 * p_rim, 0.03));
  rgb = mix(rgb, c2, fillw(pin - 0.16 * p_rim, 0.02));
  return vec4(inked(rgb, d), fillw(d, 0.12));
}`,
});

export const tallyStroke = defineShape({
  name: 'tally-stroke',
  about: 'A single drawn tally with a bright spine, a glowing edge and a star at the writing tip.',
  params: { x: 0.05, y: -0.32, pen: 0.045, reach: 1, glint: 0.1, bloom: 0.12, span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= p_span;
  vec2 end = vec2(p_x, p_y);
  vec2 tip = mix(-end, end, p_reach);
  float s = clamp(0.5 + 0.5 * dot(uv, end) / dot(end, end), 0.0, p_reach);
  float d = length(uv - (2.0 * s - 1.0) * end);
  float w = max(p_pen * (0.92 + 0.11 * sin(s * 5.0)), PIXEL * p_span * 0.64);
  float glow = halo(max(0.0, d - w), p_bloom);
  float body = fillw(d - w, w);
  vec3 rgb = mix(c0, c1 * 0.75 + c2 * 0.85, fillw(d - w * 0.54, w * 0.5));
  vec2 g = abs(uv - tip);
  float star = max(min(g.x, g.y) * 4.0 + max(g.x, g.y) - p_glint, -p_glint);
  float shine = fillw(star, 0.04) * step(0.001, p_glint);
  float aura = EDGE > 0.2 ? 0.66 * glow : 0.0;
  return vec4(mix(rgb, c2, shine), max(max(aura, body), shine));
}`,
});
