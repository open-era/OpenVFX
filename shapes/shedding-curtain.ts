import { defineShape } from '../core/define.ts';

/** A sky-wide curtain of light: pleated rays rising from a bright, rippling lower hem. */
export const sheddingCurtain = defineShape({
  name: 'shedding-curtain',
  about: 'A pleated auroral veil with a luminous lower hem, drawn in soft light or flat bands.',
  params: { phase: 0, turn: 0, folds: 2, wave: 0.22, rays: 44, lean: 0.09, height: 1, depth: 0, hem: 0, flat: 0, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = p_turn;
    float a = p_phase;
    float x = uv.x - p_lean * (uv.y + 0.25);
    float side = 1.0 - smoothstep(0.62, 0.995, abs(uv.x));
    float bend = 3.141593 * p_folds * x + a + t;
    float pleat = bend + 0.62 * sin(bend - 2.0 * t + a) + 0.22 * sin(2.0 * bend - t);
    float hem = -0.42 + 0.13 * p_depth + 0.13 * x + p_wave * (0.76 * sin(pleat) + 0.24 * sin(2.0 * bend - 2.0 * t));
    float h = uv.y - hem;
    float flare = 0.5 + 0.5 * cos(1.65 * x * p_folds + a - t + 0.72 * sin(pleat));
    float strandX = x * p_rays + 1.45 * sin(pleat) + 1.1 * sin(t + 4.1 * x);
    float fine = vnoise(vec2(strandX, 4.0 + sin(t + a))) * 0.66 + 0.34 * vnoise(vec2(2.5 * strandX, a));
    float strand = smoothstep(0.28, 0.84, fine);
    float strength = (0.48 + 0.52 * flare) * (0.62 + 0.38 * strand);
    float rise = p_reach * (0.05 + 0.95 * side) * p_height * (0.42 + 0.4 * flare + 0.34 * strand);
    float z = max(h, 0.0) / max(0.001, rise);
    float tip = 1.0 - smoothstep(0.66, 0.97, uv.y);
    float rim = (0.018 + 0.044 * strength) * p_reach;
    float frame = (1.0 - smoothstep(0.94, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.94, 0.995, abs(uv.y)));
    if (p_hem > 0.5) {
      float edge = abs(h) - rim * side;
      vec3 trim = mix(c0, c1, 0.15 + 0.55 * strand * flare);
      if (p_flat > 0.5) return vec4(trim * (0.72 + 0.28 * strand), fillw(max(edge, max(abs(uv.x) - 0.94, abs(uv.y) - 0.93)), 0.04));
      return vec4(trim, halo(abs(h), 2.6 * rim) * side * (0.34 + 0.62 * strength) * frame);
    }
    vec3 light = mix(c0, c1, smoothstep(0.05, 0.6, z));
    light = mix(light, c2, smoothstep(0.38, 0.96, z));
    if (p_flat > 0.5) {
      float border = max(-h, h - rise * (0.62 + 0.09 * strand));
      border = max(border, max(abs(uv.x) - 0.965, abs(uv.y) - 0.93));
      vec3 band = mix(c0, c1, smoothstep(0.1, 0.26, z + 0.12 * (1.0 - strand)));
      band = mix(band, c2, smoothstep(0.36, 0.51, z + 0.1 * p_depth));
      return vec4(band * (0.7 + 0.3 * strand), fillw(border, 0.06));
    }
    float foot = smoothstep(-0.085, 0.033, h);
    float veil = (1.0 - smoothstep(0.0, 1.0, z)) * foot;
    float aura = halo(abs(h), 0.21) * 0.22;
    return vec4(light, (veil + aura) * side * tip * strength * frame);
  }`,
});
