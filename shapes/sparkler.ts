import { defineShape } from '../core/define.ts';

/**
 * The incandescent burning tip of a sparkler: a hot round core ringed by a bright collar and crackling corona
 * rays that shimmer organically over time. Uses an analytical slope correction so flat themes draw a crisp,
 * uniform ink outline with no dark ink blotches inside the spikes and zero translucent halo.
 */
export const sparklerCore = defineShape({
  name: 'sparkler-core',
  about: 'A hot incandescent point with crackling corona rays: c1 hot centre, c0 main collar, c2 crackle tips.',
  params: { core: 0.3, rays: 10, reach: 0.82, crackle: 1, bloom: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) / 6.2831853 + 0.5;
  float n1 = max(2.0, floor(p_rays + 0.5));
  float n2 = max(2.0, floor(n1 * 0.5 + 0.5));
  // Soft themes get needle-sharp rays; flat/pixel themes get bolder comic star points that ink cleanly.
  float sharp1 = mix(1.45, 2.5, EDGE);
  float sharp2 = mix(1.6, 2.8, EDGE);

  float t1 = fract(T * 0.24 * p_crackle + PLAY);
  float s1 = ang * n1 + t1;
  float id1 = mod(floor(s1), n1);
  float f1 = abs(fract(s1) - 0.5) * 2.0;
  float h1 = hash21(vec2(id1, floor(PLAY * 73.0)));
  float w1 = 0.74 + 0.26 * sin(T * (4.2 + 3.0 * h1) * p_crackle + h1 * 6.2831853);
  float amp1 = max(0.0, p_reach * (0.68 + 0.32 * h1) * w1 - p_core);
  float base1 = max(0.0, 1.0 - f1);
  float tip1 = p_core + amp1 * pow(base1, sharp1);
  float d1 = sharp1 * amp1 * pow(max(base1, 0.001), sharp1 - 1.0) * (2.0 * n1 / 6.2831853);

  float t2 = fract(-T * 0.17 * p_crackle + PLAY * 1.7);
  float s2 = ang * n2 + t2;
  float id2 = mod(floor(s2), n2);
  float f2 = abs(fract(s2) - 0.5) * 2.0;
  float h2 = hash21(vec2(id2 + 17.0, floor(PLAY * 41.0)));
  float w2 = 0.78 + 0.22 * cos(T * (3.4 + 2.4 * h2) * p_crackle + h2 * 6.2831853);
  float amp2 = max(0.0, p_reach * (0.62 + 0.34 * h2) * w2 - p_core);
  float base2 = max(0.0, 1.0 - f2);
  float tip2 = p_core + amp2 * pow(base2, sharp2);
  float d2 = sharp2 * amp2 * pow(max(base2, 0.001), sharp2 - 1.0) * (2.0 * n2 / 6.2831853);

  float pick1 = step(tip2, tip1);
  float edge = mix(tip2, tip1, pick1);
  float deriv = mix(d2, d1, pick1);
  float slope = sqrt(1.0 + pow(abs(deriv / max(r, p_core)), 2.0));
  float d = r - edge;
  float inkD = d / mix(slope, 1.0, EDGE);

  float body = fill(d);
  float softHalo = EDGE * 0.58 * p_bloom * halo(max(r - p_core * 1.05, 0.0), 0.36) * (1.0 - smoothstep(0.68, 0.96, r));
  float a = max(body, softHalo);

  float midMix = smoothstep(p_core * 0.45, p_core * 1.0, r);
  float tipMix = smoothstep(p_core * 0.92, p_reach * 0.64, r);
  vec3 col = mix(c1, c0, midMix);
  col = mix(col, c2, tipMix);
  return vec4(inked(col, inkD), a);
}`,
});
