import { defineShape } from '../core/define.ts';

/** The top edge is the line through the two lashings. The foot stays put as the gaff rises. */
export const gaffCanvas = defineShape({
  name: 'gaff-canvas',
  about: 'Panelled sail with a hollow trailing edge, a reinforced foot and wind running through the seams.',
  params: { throat: 0.5, rake: 0.4, belly: 0.1, panels: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = (uv + 0.86) / 1.72;
    float x = clamp(q.x, 0.0, 1.0);
    float head = p_throat + (1.0 - p_throat) * x;
    float v = clamp(q.y / max(head, 0.01), 0.0, 1.0);
    float pressure = sin(3.141593 * v);
    float ripple = sin(x * 9.5 + p_phase + 2.5 * v);
    float foot = sin(3.141593 * x) * (0.025 + p_belly * (0.26 + 0.08 * ripple));
    float leech = 1.0 - p_rake * (1.0 - v) - pressure * p_belly * (0.8 + 0.22 * ripple);
    float d = max(max(-q.x, q.x - leech), max(foot - q.y, q.y - head));
    float cloth = (x / max(leech, 0.1) + p_belly * pressure * (0.34 + 0.09 * ripple)) * p_panels;
    float fold = fract(cloth);
    float shade = 0.14 + 0.4 * pow(1.0 - fold, 3.0) + 0.1 * ripple;
    vec3 fabric = mix(c0, c1, shade);
    float seam = 1.0 - smoothstep(0.018, 0.055, min(fold, 1.0 - fold));
    fabric = mix(fabric, c2, 0.63 * seam);
    float band = (q.y - foot) / max(0.05, head - foot);
    float trim = max(step(band, 0.14), step(leech - q.x, 0.042));
    trim = max(trim, step(abs(band - 0.19), 0.016));
    return vec4(inked(mix(fabric, c2, trim), d * 2.8), fillw(d * 1.72, 0.13));
  }`,
});
