import { defineShape } from '../core/define.ts';

export const twistedCord = defineShape({
  name: 'twisted-cord',
  about: 'Two plies of rope with a helical seam and rounded ends.',
  params: { span: 0.9, drop: 0.2, radius: 0.05, turns: 14, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = clamp(uv.x / p_span, -1.0, 1.0);
  float slope = 2.0 * p_drop * x / p_span;
  float y = (uv.y - p_drop * (x * x - 0.5)) / sqrt(1.0 + slope * slope);
  float h = clamp(y / max(0.001, p_radius), -1.0, 1.0);
  float turn = 3.14159265 * (x * p_turns + 0.66 * h) + p_phase;
  float ridge = 0.5 + 0.5 * cos(turn);
  float end = (p_span - abs(uv.x)) / max(0.001, p_radius);
  float wrap = 1.0 - smoothstep(0.7, 1.0, abs(end - 1.0));
  float d = length(vec2(max(abs(uv.x) - p_span, 0.0), y)) - p_radius * (0.83 + 0.17 * ridge + 0.28 * wrap);
  float fibre = smoothstep(0.08, 0.26, ridge);
  float lit = (1.0 - 0.72 * abs(h - 0.23)) * fibre;
  vec3 body = mix(c1, c0, clamp(lit * (0.72 + 0.28 * ridge), 0.0, 1.0));
  body = mix(body, c2, smoothstep(0.67, 0.92, lit) * ridge);
  body = mix(body, mix(c1, c2, 0.6 + 0.4 * cos(10.0 * end)), wrap);
  return vec4(inked(body, d * 4.0), fillw(d, max(0.001, p_radius)) * step(0.001, p_radius));
}`,
});

/** Bevelled sagging rope core outline for extrude (ear-clipped cleanly in 2D, solid in 3D). */
export function ropeCore(half: number, drop: number, thickness: number, lift: number): {
  kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number;
} {
  const seg = 20;
  const halfH = thickness * 0.31;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= seg; i++) {
    const s = i / seg;
    const x = 2 * s - 1;
    const cx = half * x;
    const cz = drop * (x * x - 0.5) + lift;
    const tx = half;
    const tz = 2 * drop * x;
    const tl = Math.hypot(tx, tz) || 1;
    const bx = -tz / tl;
    const bz = tx / tl;
    const end = i === 0 || i === seg ? 0.72 : 1;
    top.push([cx + bx * halfH * end, cz + bz * halfH * end]);
    bot.push([cx - bx * halfH * end, cz - bz * halfH * end]);
  }
  const outline: [number, number][] = [...top, ...bot.reverse()];
  return { kind: 'extrude', outline, depth: thickness * 0.54, bevel: thickness * 0.1 };
}
