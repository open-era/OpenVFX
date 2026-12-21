import { defineShape } from '../core/define.ts';

/** Oblique projection of a stone tread. Break the cap and its riser along the same fault. */
export const stairTread = defineShape({
  name: 'stair-tread',
  about: 'A bevelled step splitting into irregular blocks from the front lip to the back edge.',
  params: { split: 0, fault: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv;
    float cap = max(max(-p.y, p.y - 0.83), abs(p.x - 0.48 * (p.y - 0.415)) - 0.64);
    float face = max(abs(p.x + 0.1992) - 0.64, abs(p.y + 0.355) - 0.355);
    float side = max(abs(p.x - 0.64) - 0.1992, abs(p.y - (p.x - 0.4408) / 0.48 + 0.355) * 0.48 - 0.1704);
    float d = min(cap, min(face, side));
    float top = smoothstep(-0.018, 0.018, p.y - max(0.0, (p.x - 0.4408) / 0.48));
    vec3 pigment = mix(c1, mix(c1, c2, 0.52), step(0.4408, p.x));
    pigment = mix(pigment, c0, top);
    float lip = abs(p.y - 0.07) + max(0.0, p.x - 0.46);
    pigment = mix(pigment, c2, 0.85 * (1.0 - smoothstep(0.04, 0.085, lip)));
    float along = p.x - 0.48 * max(0.0, p.y) + 0.1992;
    float cut = along + 0.05 * sin(9.0*p.y + p_fault + 4.0*along) + 0.042 * abs(sin(15.0*p.y - 6.0*along + p_fault));
    float cell = floor(3.5 * cut + p_fault + 0.5);
    float seam = abs(fract(3.5 * cut + p_fault) - 0.5) / 3.5;
    float lag = 0.43 * hash21(vec2(cell, p_fault)) + 0.12 * (p.y + 0.71);
    float f = smoothstep(lag, lag + 0.38, p_split);
    float gap = 0.17 * f * f + 0.014 * smoothstep(0.0, 0.22, p_split);
    pigment = mix(pigment, c2, smoothstep(0.01, 0.18, p_split) * (1.0 - smoothstep(gap, gap+0.026, seam)));
    d = max(d, gap - seam - 0.05 * (1.0 - smoothstep(0.0, 0.16, p_split)));
    return vec4(inked(pigment, d), fillw(d, 0.22));
  }`,
});
