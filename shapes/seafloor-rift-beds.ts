import { defineShape } from '../core/define.ts';

// Measure depth between the fixed foot and the moving surface, so a bed of
// sediment can bend without ever separating into two travelling plates.
export const riftBeds = defineShape({
  name: 'seafloor-rift-beds',
  about: 'Folded strata seen in section, with a narrow vein climbing through them.',
  params: { rise: 0.6, breadth: 0.6, depth: 0.3, phase: 1, seam: 0, fracture: 0.025 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float a = abs(x);
    float phase = p_phase;
    float ledge = 1.0 - smoothstep(0.73, 0.96, a);
    float rock = vnoise(vec2(x * 16.0 + phase, phase)) - 0.5;
    float grit = vnoise(vec2(x * 48.0, phase + 2.0)) - 0.5;
    float crown = 1.0 - smoothstep(0.03, p_breadth, abs(x + 0.032 * sin(phase + x * 7.0)));
    float top = p_rise * crown * (0.95 + 0.09 * rock) + ledge * (rock * 0.075 + grit * 0.035);
    float foot = -p_depth * ledge * (1.0 + 0.18 * grit + 0.1 * sin(x * 11.0 + phase));
    float d = max(max(uv.y - top, foot - uv.y), a - 0.948);
    float z = clamp((top - uv.y) / max(top - foot, 0.002), 0.0, 1.0);
    float bed = z + 0.038 * sin(12.0 * x + phase + z * 4.0) + rock * 0.057;
    float vein = 0.08 * (vnoise(vec2(z * 8.0, phase)) - 0.5) + 0.085 * z - 0.025;
    float line = abs(x - vein) - p_fracture * (1.0 - 0.75 * z);
    float branch = abs(x - vein + 0.55 * (z - 0.32)) - p_fracture * 0.47;
    line = min(line, max(branch, max(0.32 - z, z - 0.62)));
    if (p_seam > 0.5) {
      float cut = max(d, line);
      return vec4(mix(c0, c1, smoothstep(-0.02, 0.0, line)), fillw(cut, 0.07));
    }
    vec3 stone = mix(c1, c0, 0.19 + 0.38 * (1.0 - z));
    stone = mix(stone, c1, smoothstep(0.24, 0.26, bed) - smoothstep(0.49, 0.51, bed));
    stone = mix(stone, c2, smoothstep(0.52, 0.54, bed) - smoothstep(0.615, 0.64, bed));
    stone = mix(stone, c0, 1.0 - smoothstep(0.09, 0.13, bed));
    float facet = vnoise(vec2(23.0 * x + phase, floor(bed * 11.0)));
    stone *= (0.63 + 0.36 * facet) * (1.0 - 0.42 * z);
    stone = mix(stone, c2, 1.0 - smoothstep(0.014, 0.043, top - uv.y));
    stone *= 0.45 + 0.55 * smoothstep(0.0, 0.022, line);
    return vec4(inked(stone, d * 2.5), fillw(d, 0.18));
  }`,
});
