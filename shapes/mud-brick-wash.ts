import { defineShape } from '../core/define.ts';

// The muddy rain pool that spreads around the foot of a washing mud brick: a dark wet centre, a lighter
// shallow edge with a bright wet meniscus, concentric rain rings spreading outward, and gritty wet mud.
// `grow` is driven by the layer's elapsed seconds T so the pool keeps spreading over the first second and
// then holds while the rain goes on.
export const mudPool = defineShape({
  name: 'mud-brick-pool',
  about: 'A muddy rain pool spreading around the foot of a washing brick, with concentric rain rings and a bright wet rim.',
  params: { waves: 1, soak: 1.15, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853 + PLAY * 9.0;
  float g = clamp(T / max(p_soak, 0.08), 0.0, 1.0);
  float gs = g * g * (3.0 - 2.0 * g);
  // Wider across the scene than deep, so the pool pools around a standing brick footprint.
  vec2 q = vec2(uv.x * 0.84, uv.y * 1.30);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float wob = (fbm(vec2(cos(ang), sin(ang)) * 1.7 + ph) - 0.5) * 0.16
            + (vnoise(q * 4.6 + ph) - 0.5) * 0.08;
  float edge = mix(0.13, 0.84, gs) + wob * (0.28 + 0.72 * gs);
  float d = (r - edge) * 0.86;

  // Muddy water: a lit shallow muddy ring with a deeper dark bed under the brick.
  float shallow = smoothstep(-0.22, -0.02, d);
  float centre = (1.0 - smoothstep(0.06, 0.46, r)) * gs;
  vec3 col = mix(c1, c0, 0.45 + 0.40 * shallow);
  col = mix(col, c1 * 0.72, 0.38 * centre);
  // Rain rings rippling out from the brick foot, stronger over the deeper part.
  float rp = r * 20.0 - T * 5.6 + sin(ang * 3.0 + ph) * 0.7;
  float ring = pow(0.5 + 0.5 * sin(rp), 3.0) * p_waves;
  ring *= smoothstep(0.06, 0.24, r) * (1.0 - smoothstep(-0.14, 0.0, d));
  col = mix(col, c2, clamp(0.26 * ring, 0.0, 0.42));
  // Wet grit and sheen.
  col *= 1.0 + (vnoise(q * 7.0 + vec2(ph, -ph)) - 0.5) * 0.16;
  col = mix(col, c2, 0.30 * smoothstep(-0.055, -0.008, d));
  float cov = fill(d);
  col = inked(col, d);
  return vec4(col, cov);
}`,
});
