import { defineShape } from '../core/define.ts';

// The same lens is sampled upright and upside down. Only the lake image is
// sliced by travelling capillary waves, so the two tips stay identifiable.
export const rainLens = defineShape({
  name: 'suspended-rain-lens',
  about: 'A pointed water bead with a curved sky window and an inverted, rippled image.',
  params: { mirror: 0, phase: 0, bend: 0.15, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = U * 6.2831853;
    float a = p_phase + 1.7 * p_motion * sin(t + p_phase);
    float y = uv.y * (1.0 - 2.0 * p_mirror);
    float swell = sin(10.0 * y + a) + 0.48 * sin(21.0 * y - 1.7 * a);
    float x = uv.x + p_mirror * p_bend * swell;
    float h = (y + 0.26) * 1.56;
    float neck = clamp(h / 1.85, 0.0, 1.0);
    float bowl = length(vec2(x / 0.68, min(h, 0.0))) - 1.0;
    float flank = abs(x) / 0.68 - (1.0 - neck * neck * (1.85 - 0.85 * neck));
    float d = 0.56 * max(max(bowl, flank), h - 1.85);
    float rim = smoothstep(-0.14, -0.025, d);
    float sky = smoothstep(-0.11, 0.13, y + 0.38 - x * x * 0.67 + 0.07 * sin(a));
    vec3 body = mix(c0, c1, (0.18 + 0.72 * sky) * (1.0 - 0.53 * p_mirror));
    body = mix(body, c0, rim);
    float lens = length((vec2(x, y) - vec2(-0.25, -0.07)) * vec2(1.0, 0.55) - vec2(0.025 * sin(a), 0.0));
    float spot = fillw(lens - 0.12, 0.15);
    float caustic = fillw(abs(length(vec2(x + 0.025, h * 0.68)) - 0.49) - 0.051, 0.08) * smoothstep(0.19, 0.41, x - h * 0.45);
    float gleam = max(spot, caustic * 0.91);
    body = mix(body, c2, gleam);
    float trough = sin(16.0 * y + 0.8 * x + a);
    float cut = p_mirror * smoothstep(0.89, 0.99, trough);
    body = mix(body, c1, 0.35 * cut);
    float coverage = fillw(d, 0.55) * (1.0 - cut * (EDGE > 0.2 ? 0.5 : 0.85));
    return vec4(inked(body, d), coverage);
  }`,
});

export const rainLake = defineShape({
  name: 'suspended-rain-lake',
  about: 'A lake plane with a far waterline and broken horizontal bands of reflected sky.',
  params: { phase: 0, motion: 1, waves: 8, lanes: 5, widthRatio: 0.2, depthRatio: 0.23 },
  glsl: `vec4 shape(vec2 uv) {
    float t = 6.2831853 * U;
    float z = (1.0 - uv.y) * 0.5;
    float x = uv.x;
    float drift = p_motion * sin(t + 4.0 * x + p_phase);
    float b = z * p_waves + 0.13 * sin(x * 4.0 + p_phase) + 0.16 * drift;
    float band = sin(6.2831853 * b + 0.6 * sin(x * 11.0 + b));
    float grain = sin(x * 13.0 + b * 3.1 + drift) * sin(x * 6.0 - 2.4 * b);
    float side = abs(x) - 0.915 + 0.18 * z * z + 0.024 * band + 0.023 * grain;
    float edge = max(side, max(0.036 - z, z - 0.94 + 0.025 * grain + 0.22 * x * x));
    float crest = smoothstep(0.83, 0.99, band) * smoothstep(-0.22, 0.23, grain);
    float line = 1.0 - smoothstep(0.044, 0.056, z);
    vec3 water = mix(c0, c1, 0.25 + 0.21 * z + 0.12 * band + 0.055 * grain);
    water *= 0.58 - 0.22 * z;
    water = mix(water, c2, 0.12 + max(0.44 * crest, 0.62 * line));
    // Evaluate the closest drop's ripples on the same surface as the waves.
    float index = clamp(floor((x / 0.84 + 1.0) * 0.5 * p_lanes), 0.0, p_lanes - 1.0);
    float center = 0.84 * ((2.0 * index + 1.0) / p_lanes - 1.0);
    vec2 local = vec2((x - center) / p_widthRatio, (uv.y - 0.675) * 1.76 / p_depthRatio);
    float r = length(local);
    float a = p_phase + index * 2.4 + t;
    float arc = sin(local.x * 5.0 + local.y * 2.0 + index + p_motion * sin(a));
    float ring = 0.68 + 0.17 * p_motion * sin(a);
    float outer = fillw(abs(r - ring) - 0.048, 0.06) * smoothstep(-0.87, -0.32, arc);
    float inner = fillw(abs(r - ring * 0.49) - 0.065, 0.08);
    water = mix(water, mix(c1, c2, inner), max(outer, inner));
    return vec4(water, fillw(edge, 0.09));
  }`,
});
