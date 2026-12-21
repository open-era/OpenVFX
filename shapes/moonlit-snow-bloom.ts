import { defineShape } from '../core/define.ts';

// Both passes follow the same wind-sculpted crests so the illumination sits on the snow.
const banks = `
  float x = uv.x;
  float y = (uv.y + 0.32) / p_depth;
  float drift = p_fold * sin(6.0 * x + p_phase);
  float lip = 0.32 + drift + 0.12 * sin(3.5 * x - 0.7);
  float ridge = -0.01 - 0.105 * sin(4.5 * x + 0.4) + 0.42 * drift;
  float curl = -0.285 + 0.07 * sin(5.6 * x + 1.3) - drift * 0.3;
  float edge = length(vec2(x, (y + 0.07 - drift * 0.5) * 1.66)) - 0.92;
  float d = max(edge, (y - lip) * p_depth);
  float slope = min(lip - y, min(y < ridge ? ridge - y : 1.0, y < curl ? curl - y : 1.0));
  float crest = 1.0 - smoothstep(0.0, 0.27, slope);
`;

export const moonBanks = defineShape({
  name: 'moon-snow-banks', about: 'Overlapping ridges with a shaded lee below each crest.',
  params: { depth: 1, fold: 0.06, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {${banks}
  vec3 snow = mix(c2, c1, 0.16 + 0.74 * crest);
  snow = mix(snow, c0, 0.55 * (1.0 - smoothstep(0.0, 0.045, slope)));
  return vec4(inked(snow, d), fillw(d, 0.32));
}`,
});

export const snowReflection = defineShape({
  name: 'snow-reflected-moonlight', about: 'A widening pool of moonlight catching successive snowy ridges.',
  params: { depth: 1, fold: 0.06, phase: 0, reach: 0.6, spread: 1, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {${banks}
  float grain = vnoise(uv * vec2(54.0, 90.0) + p_phase);
  float across = (x - p_offset - drift * 0.85 + 0.14 * y) / p_spread;
  float front = length(vec2(across, (y - 0.33) * 0.79)) - 0.14 * crest + 0.05 * (grain - 0.5);
  float limit = front - p_reach;
  float wash = smoothstep(0.0, 0.58, -limit);
  vec3 rim = mix(c2, c1, 0.48 + 0.46 * crest);
  vec3 snow = mix(rim, c0, clamp(wash * (0.75 + 0.25 * crest) + 0.13 * grain, 0.0, 1.0));
  float boundary = max(d + 0.026, limit);
  return vec4(snow, fillw(boundary, 0.46));
}`,
});

export const silverCrescent = defineShape({
  name: 'snow-silver-crescent', about: 'A tilted crescent moon with a soft luminous inner rim.',
  params: { phase: 0.5, radius: 0.83 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv / max(0.001, p_radius);
  float outer = length(local) - 0.65;
  float hollow = 0.61 - length(local - vec2(0.78, 0.62) * (p_phase + 0.28 * smoothstep(0.65, 1.05, p_phase)));
  float d = max(outer, hollow);
  vec3 face = mix(c0, c1, smoothstep(-0.18, 0.0, hollow));
  face = mix(face, c2, 0.86 * smoothstep(-0.14, -0.015, outer));
  return vec4(inked(face, d), max(fill(d), EDGE * 0.47 * halo(max(d, 0.0), 0.25)));
}`,
});
