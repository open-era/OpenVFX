import { defineShape } from '../core/index.ts';

export const lanternMist = defineShape({
  name: 'lantern-mist-swirl',
  about: 'Golden mist rolling in spiral arms inside a round glass globe.',
  params: { arms: 3, twist: 1.4, turns: 2, density: 1, wisp: 0.8, pulse: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.50;
  float r = length(uv) / R;
  float d = length(uv) - R;
  float th = atan(uv.y, uv.x);
  float a = 6.2831853 * (p_turns * U + PLAY);
  vec2 q = rot2(-a) * uv;
  float n = fbm(q * (4.4 + 0.9 * p_density) + vec2(PLAY * 13.0, PLAY * 7.0));
  float n2 = vnoise(q * 12.0 + vec2(n * 1.8, -PLAY * 9.0));
  float near = smoothstep(0.02, 0.32, r);
  float arms = floor(p_arms + 0.5);
  float spiral = arms * th + p_twist * 2.6 * log(max(r, 0.15)) - 6.2831853 * p_turns * U;
  float swirl = spiral * near;
  float band = 0.5 + 0.5 * sin(swirl + p_wisp * (2.8 * n + 1.4 * n2) + 1.1 * n + PLAY * 6.2831853);
  float flare = 1.0 - smoothstep(0.0, 0.66, r);
  float hot = smoothstep(0.40, 0.94, band + 0.16 * flare + 0.08 * (p_density - 1.0));
  float core = flare * (0.55 + 0.45 * band);
  vec3 col = mix(c1, c0, smoothstep(0.22, 0.68, band + 0.22 * n));
  col = mix(col, c2, clamp(0.42 * hot + 0.55 * core * core, 0.0, 1.0));
  float breathe = 1.0 + p_pulse * 0.35 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853);
  col *= 0.86 + 0.14 * breathe;
  if (EDGE < 0.2) return vec4(inked(col, d * 2.2), fillw(d, 0.15));
  float cov = 1.0 - smoothstep(-0.025, 0.012, d);
  return vec4(col, cov * clamp(0.84 + 0.16 * band + 0.10 * hot, 0.0, 1.0));
}`,
});

/** Blank fallback for the 3D volumetric mist: flat views draw the painted mist swirl instead, so nothing extra shows. */
export const lanternMistBlank = defineShape({
  name: 'lantern-mist-blank',
  about: 'An empty picture used as the volumetric mist fallback while the painted swirl draws the mist in flat views.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  return vec4(0.0);
}`,
});

export const lanternCurls = defineShape({
  name: 'lantern-mist-curls',
  about: 'Bright curling filaments riding the spiral inside the lantern glass.',
  params: { arms: 4, twist: 1.9, turns: 2, width: 0.5, wisp: 0.8, pulse: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.495;
  float r = length(uv) / R;
  float d = length(uv) - R;
  float th = atan(uv.y, uv.x);
  float a = 6.2831853 * (p_turns * U + PLAY + 0.37);
  vec2 q = rot2(-a) * uv;
  float n = fbm(q * 5.6 + vec2(PLAY * 9.0, PLAY * 4.0));
  float n2 = vnoise(q * 14.0 + vec2(n * 2.1, PLAY * 11.0));
  float near = smoothstep(0.04, 0.30, r);
  float arms = floor(p_arms + 0.5);
  float spiral = arms * th + p_twist * 3.1 * log(max(r, 0.16)) - 6.2831853 * p_turns * U;
  float phase = spiral * near + p_wisp * (2.4 * n + 1.2 * n2) + PLAY * 6.2831853;
  float s = 0.5 + 0.5 * sin(phase);
  float cut = 0.44 + 0.36 * p_width;
  float rd = max(d, (cut - s) * 0.10);
  vec3 col = mix(c1, c0, smoothstep(0.86, 0.998, s));
  col = mix(col, c2, smoothstep(0.95, 0.999, s) * 0.70);
  float breathe = 1.0 + p_pulse * 0.30 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853 + 1.0);
  col *= 0.90 + 0.10 * breathe;
  if (EDGE < 0.2) return vec4(col, fillw(rd, 0.16));
  float cov = (1.0 - smoothstep(-0.05, 0.012, rd)) * smoothstep(0.0, 0.12, r);
  return vec4(col, cov * clamp(0.52 + 0.44 * s, 0.0, 1.0));
}`,
});

export const lanternCage = defineShape({
  name: 'lantern-metal-cage',
  about: 'A brass hanging lantern: bail loop, flared cap with eaves, side guards, cup bowl and foot.',
  params: { heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float collar = max(x - (0.31 - 0.9 * (y - 0.425)), abs(y - 0.48) - 0.055);
  float roof = max(y - 0.655 + 0.34 * x, abs(y - 0.595) - 0.065);
  float brim = max(x - 0.385, abs(y - 0.537) - 0.025);
  float stem = max(x - 0.050, abs(y - 0.670) - 0.040);
  float knob = length(vec2(x, y - 0.720)) - 0.045;
  float bail = abs(length(uv - vec2(0.0, 0.845)) - 0.108) - max(0.023, 0.45 * PIXEL);
  float guard = max(abs(length(uv) - 0.542) - max(0.027, 0.5 * PIXEL), 0.28 - x);
  float bowl = max(x - (0.302 - 0.5 * (-y - 0.42)), abs(y + 0.495) - 0.085);
  float stand = max(x - (0.155 + 0.75 * (-y - 0.60)), abs(y + 0.645) - 0.050);
  float drop = length(vec2(x, y + 0.715)) - 0.044;
  float rim = abs(length(uv) - 0.512) - 0.019;
  float d = min(min(min(collar, roof), min(brim, stem)), min(min(knob, bail), min(guard, min(bowl, min(stand, min(drop, rim))))));
  float circle = length(uv);
  float bevel = 1.0 - smoothstep(0.0, 0.055, abs(uv.x + 0.11 + 0.10 * uv.y));
  float grain = vnoise(vec2(uv.x * 28.0, uv.y * 9.0));
  vec3 metal = mix(c0 * 0.55, c1, 0.24 + 0.32 * bevel + 0.18 * grain);
  metal *= 0.70 + 0.26 * bevel;
  float trim = min(min(abs(y - 0.47), abs(y - 0.535)), min(abs(y + 0.43), abs(y + 0.565)));
  metal = mix(metal, c2, fillw(trim - 0.011, 0.035) * (0.50 + 0.35 * p_heat));
  float rimLight = 1.0 - smoothstep(0.0, 0.050, abs(circle - 0.512));
  metal = mix(metal, c2, 0.45 * rimLight * p_heat);
  return vec4(inked(metal, d * 2.6), fillw(d, 0.09));
}`,
});

export const lanternHalo = defineShape({
  name: 'lantern-halo',
  about: 'A warm sunburst halo behind the lantern, soft light in soft themes and a scalloped star in flat ones.',
  params: { rays: 12, power: 1, pulse: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float rays = floor(p_rays + 0.5);
  float lobe = pow(0.5 + 0.5 * cos(a * rays + PLAY * 6.2831853), 5.0);
  float breathe = 1.0 + p_pulse * 0.40 * sin(6.2831853 * 2.0 * U + PLAY * 6.2831853 + 0.7);
  float tone = clamp(p_power, 0.30, 1.60);
  if (EDGE < 0.2) {
    float tip = 0.54 + 0.10 * smoothstep(0.55, 0.92, lobe * (0.55 + 0.45 * tone));
    float d = max(0.44 - r, r - tip);
    vec3 col = mix(c2, c0, smoothstep(0.44, 0.49, r));
    col = mix(col, c1, smoothstep(0.50, 0.58, r));
    col *= 0.86 + 0.14 * breathe;
    return vec4(inked(col, d * 2.4), fillw(d, 0.24));
  }
  float fall = 1.0 - smoothstep(0.34, 0.92, r);
  float inner = 1.0 - smoothstep(0.30, 0.58, r);
  float glow = fall * (0.30 + 0.26 * lobe) * (0.45 + 0.55 * tone) * breathe;
  vec3 col = mix(c0, c1, smoothstep(0.38, 0.80, r));
  col = mix(col, c2, inner * 0.45);
  return vec4(col, clamp(glow, 0.0, 1.0));
}`,
});
