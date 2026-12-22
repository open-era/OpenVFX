import { defineShape } from '../core/define.ts';

export const raftSun = defineShape({
  name: 'raft-sunset-sun',
  about: 'A low sun cut into slivers by the far waterline.',
  params: { sunX: -0.2, sunSize: 0.25, dusk: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(p_sunX, 0.28 + (0.86 - 1.94 * p_dusk) * p_sunSize);
    float edge = length(q) - p_sunSize;
    float d = max(edge, 0.28 - uv.y);
    float gap = 0.007 - abs(mod(uv.y - 0.28, 0.053) - 0.0265);
    d = max(d, min(gap, 0.436 - uv.y));
    float sheen = smoothstep(-0.65, 1.25, q.y / p_sunSize);
    vec3 sun = mix(c0, max(c0, c1), sheen * 0.86) * (0.82 + 0.18 * sheen);
    sun = mix(sun, c2, 0.32 * p_dusk);
    float haze = EDGE * 0.34 * (1.0 - p_dusk) * halo(max(edge, 0.0), 0.14) * smoothstep(0.27, 0.34, uv.y);
    return vec4(inked(sun, d * 5.0), max(fillw(d, 0.07), haze));
  }`,
});

export const raftGleams = defineShape({
  name: 'raft-sunset-gleams',
  about: 'Interrupted bands of sunlight narrow into a cool reflection around the raft.',
  params: { sunX: -0.2, ripples: 16, phase: 0, dusk: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float depth = (0.28 - uv.y) / 1.03;
    float row = depth * p_ripples;
    float i = floor(row);
    float r = hash21(vec2(i, p_phase));
    float wave = sin(p_motion * T * 2.8 + i * 1.71 + p_phase);
    float offset = 0.07 * wave + (r - 0.5) * 0.3;
    float x = uv.x - offset * 0.5;
    float width = (0.84 - 0.39 * depth * depth) * (0.64 + 0.36 * r);
    float glint = abs(x - p_sunX - offset) - (0.12 + 0.16 * r) * (1.0 - 0.6 * p_dusk);
    float cut = 0.026 + 0.033 * r - abs(mod(x + r, 0.25 + 0.23 * r) - 0.12);
    float curl = 0.075 * sin(13.0 * x + i + wave);
    float crest = 0.13 + 0.12 * r + 0.11 * (1.0 - smoothstep(-0.08, 0.03, glint));
    float band = (abs(fract(row) - 0.5 - wave * 0.09 + curl) - crest) / p_ripples;
    float d = max(max(band, abs(x) - width), max(cut, max(-depth, depth - 1.0)));
    vec3 river = mix(c0, c1, r * 0.36) * (0.66 + 0.31 * r) * (1.0 - 0.32 * p_dusk);
    vec3 light = mix(c2, c0, depth * 0.52);
    vec3 col = mix(river, light, (1.0 - smoothstep(-0.02, 0.02, glint)) * (1.0 - p_dusk));
    return vec4(col, fillw(d, 0.045));
  }`,
});

export const raftDusk = defineShape({
  name: 'raft-sunset-bamboo',
  about: 'Jointed bamboo tubes with cut ends and twin lashings, shaded from the near bank outward.',
  params: { poles: 6, span: 0.62, tilt: 0.27, dusk: 0, phase: 0, swell: 0.026, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float rock = sin(3.2 * T + p_phase);
    float slope = p_tilt + p_swell * rock;
    float h = uv.y + 0.14 - slope * uv.x - p_swell * cos(3.2 * T + p_phase);
    float stepY = 0.09;
    float mid = 0.5 * (p_poles - 1.0);
    vec3 rgb = c1;
    float outline = 1.0;
    // Paint the far tube first. Project each end independently so the cuts form a scalloped edge.
    for (int j = 0; j < 8; ++j) {
      float n = float(j);
      if (n < p_poles) {
        float row = mid - n;
        float r = hash21(vec2(n + 0.1, p_phase));
        float x = uv.x + row * 0.059;
        float y = h - row * stepY;
        float span = p_span + (r - 0.5) * 0.056;
        float cap = length(vec2((x + span) * 1.38, y));
        float d = length(vec2(max(abs(x) - span, 0.0) * 1.38, y)) - 0.058;
        if (d < 0.0 || d < outline) {
          float top = smoothstep(-0.041, 0.025, y);
          float node = abs(fract((x + span) / 0.33 + r * 0.65 + 0.12 * top) - 0.5);
          float light = 1.0 - smoothstep(0.02, 0.93, p_dusk - h * 0.55 - x * 0.13);
          float rim = smoothstep(0.026, 0.045, y);
          vec3 shade = mix(c1, c0, top * 0.46) * (0.09 + 0.12 * top);
          shade += c2 * rim * (n < 0.5 ? 0.48 : 0.052);
          vec3 cane = mix(mix(c1, c0, top), c2, 0.12 + top * 0.77) * (0.56 + 0.4 * top + 0.08 * r);
          cane *= 0.55 + 0.45 * smoothstep(0.015, 0.061, node);
          cane += c2 * (0.21 * rim + 0.14 * (1.0 - smoothstep(0.01, 0.035, abs(node - 0.066))));
          vec3 wood = mix(shade, cane, light);
          if (cap < 0.058) {
            wood = mix(c1 * 0.082, mix(shade, c2, light), smoothstep(0.029, 0.037, cap));
          }
          float tie = abs(abs(x + y * 0.65) - p_span * 0.63);
          if (tie < 0.055) {
            float twine = 0.5 + 0.5 * cos(170.0 * tie + 28.0 * y);
            wood = mix(c1, c0, 0.26 + 0.43 * twine) * (0.22 + 0.73 * light) * (0.55 + 0.45 * top);
          }
          rgb = inked(wood, d * 4.6);
          outline = min(outline, d);
        }
      }
    }
    return vec4(rgb * p_shade, fillw(outline, 0.1));
  }`,
});
