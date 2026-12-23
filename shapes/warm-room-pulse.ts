import { defineShape } from '../core/define.ts';

export const roomSpill = defineShape({
  name: 'warm-room-spill',
  about: 'A diffuse wash of lamplight spreading across a room, shifting hue as it breathes.',
  params: { phase: 0, beats: 2, shift: 0.8, pulse: 0.3, hot: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = 0.5 + 0.5 * cos(6.2831853 * (U * p_beats + p_phase));
  float hue = clamp(p_shift * (0.25 + 0.75 * w), 0.0, 1.0);
  float outer = smoothstep(0.05, 0.42, r);
  float m = clamp(p_shift * (outer * (0.5 + 0.45 * w) + 0.1 * w), 0.0, 1.0);
  vec3 tint = mix(c0, c1, m);
  float band = smoothstep(0.1, 0.4, r) * (1.0 - smoothstep(0.44, 0.76, r));
  tint = mix(tint, c2, p_shift * band * (0.06 + 0.14 * (1.0 - w)));
  float core = exp(-r * r * 8.0);
  tint = mix(tint, c0, core * 0.45);
  float level = 1.0 - p_pulse * (0.5 - 0.5 * w);
  if (EDGE < 0.2) {
    float steps = 0.66 + 0.18 * step(r, 0.72) + 0.16 * step(r, 0.42);
    return vec4(tint * (steps + 0.12 * w), fillw(r - 0.9, 0.24));
  }
  float fall = 1.0 - smoothstep(0.12, 0.9, r);
  return vec4(tint * level, pow(fall, 1.15) * (0.58 + 0.14 * p_pulse));
}`,
});

export const pulseRings = defineShape({
  name: 'warm-room-pulse-rings',
  about: 'Distinct rings of light expanding outward from a bulb, each cooling as it travels.',
  params: { count: 3, beats: 2, phase: 0, reach: 0.9, thick: 0.05, shift: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = 0.5 + 0.5 * cos(6.2831853 * (U * p_beats + p_phase));
  vec3 col = c0;
  float cover = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, p_count);
    float life = fract(U * p_beats + fi / max(p_count, 1.0) + p_phase);
    float rad = 0.18 + (p_reach - 0.18) * life;
    float th = p_thick * (1.18 - 0.62 * life);
    float d = abs(r - rad) - th;
    vec3 rc = mix(c0, c1, 0.68 * smoothstep(0.18, 0.82, life));
    rc = mix(c2, rc, smoothstep(0.0, 0.26, life));
    rc = mix(rc, c1, 0.32 * p_shift * smoothstep(0.35, 0.9, life) * (1.0 - w));
    float a;
    if (EDGE < 0.2) {
      float thF = th * clamp((1.0 - life) / 0.3, 0.0, 1.0);
      a = step(0.02, life) * on * min(1.0, fillw(abs(r - rad) - max(thF, 0.7 * PIXEL), 0.16));
    } else {
      float fade = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.7, 1.0, life));
      a = on * fade * min(1.5, fillw(d, 0.16) + 0.4 * halo(max(d, 0.0), th * 2.2 + 0.045));
    }
    if (a > cover) { cover = a; col = rc; }
  }
  return vec4(col, clamp(cover, 0.0, 1.0));
}`,
});

export const floorPool = defineShape({
  name: 'warm-room-floor-pool',
  about: 'A pool of warm lamplight on the floor with slow ripples of colour spreading outward.',
  params: { phase: 0, beats: 2, shift: 0.8, pulse: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = 0.5 + 0.5 * cos(6.2831853 * (U * p_beats + p_phase));
  float hue = clamp(p_shift * (0.25 + 0.75 * w), 0.0, 1.0);
  float ripple = 0.0;
  for (int i = 0; i < 2; i++) {
    float life = fract(U * p_beats + float(i) * 0.5 + p_phase);
    float rad = 0.14 + 0.7 * life;
    ripple = max(ripple, (1.0 - smoothstep(0.0, 0.06, abs(r - rad))) * (1.0 - life));
  }
  float outer = smoothstep(0.1, 0.55, r);
  float band = smoothstep(0.2, 0.42, r) * (1.0 - smoothstep(0.46, 0.72, r));
  float m = clamp(p_shift * (outer * (0.5 + 0.4 * w) + 0.12 * w), 0.0, 1.0);
  vec3 tint = mix(c0, c1, m);
  tint = mix(tint, c2, p_shift * band * (0.55 + 0.35 * (1.0 - w)));
  tint = mix(tint, c2, ripple * 0.6);
  tint = mix(tint, c0, (1.0 - smoothstep(0.0, 0.36, r)) * 0.6);
  float level = 1.0 - p_pulse * (0.5 - 0.5 * w);
  if (EDGE < 0.2) {
    float steps = 0.68 + 0.17 * step(r, 0.68) + 0.15 * step(r, 0.36);
    float ring = step(abs(r - (0.14 + 0.7 * fract(U * p_beats + p_phase))), 0.04);
    return vec4(tint * clamp(steps + 0.16 * ring, 0.0, 1.3), fillw(r - 0.88, 0.24));
  }
  float fall = 1.0 - smoothstep(0.06, 0.88, r);
  return vec4(tint * level, clamp(pow(fall, 1.25) * (0.66 + 0.12 * p_pulse) + ripple * fall * 0.25, 0.0, 1.0));
}`,
});

export const bulbHalo = defineShape({
  name: 'warm-room-halo',
  about: 'A tight pulsing bloom around a bulb that warms and cools as it breathes.',
  params: { phase: 0, beats: 2, pulse: 0.3, shift: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float w = 0.5 + 0.5 * cos(6.2831853 * (U * p_beats + p_phase));
  float m = clamp(p_shift * (0.3 + 0.55 * smoothstep(0.1, 0.68, r) + 0.2 * w), 0.0, 1.0);
  vec3 tint = mix(c0, c1, m);
  float core = exp(-r * r * 9.0);
  tint = mix(tint, c2, core * 0.45);
  float level = 1.0 - p_pulse * (0.5 - 0.5 * w);
  if (EDGE < 0.2) {
    float steps = 0.62 + 0.22 * step(r, 0.62) + 0.16 * step(r, 0.32);
    return vec4(mix(tint, c2, core * 0.3) * (steps + 0.12 * w), fillw(r - 0.86, 0.24));
  }
  float bloom = pow(max(0.0, 1.0 - r / 0.86), 2.6);
  return vec4(mix(tint, c2, core * 0.35), bloom * level);
}`,
});

export const pendantLamp = defineShape({
  name: 'warm-room-pendant-lamp',
  about: 'A hanging pendant lamp with a ceiling rose, flex, bell shade, socket and glowing bulb.',
  params: { heat: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float rose = max(abs(y - 0.875) - 0.055, x - (0.16 - 0.05 * clamp((y - 0.82) / 0.11, 0.0, 1.0)));
  float flex = max(x - 0.026, abs(y - 0.71) - 0.16);
  float t = clamp((0.58 - y) / 0.54, 0.0, 1.0);
  float rim = 0.065 + 0.495 * pow(t, 1.55);
  float shade = max(max(x - rim, y - 0.58), 0.01 - y);
  float lip = max(x - 0.575, abs(y - 0.005) - 0.022);
  float socket = max(x - 0.075, abs(y + 0.07) - 0.11);
  float globe = length(uv - vec2(0.0, -0.38)) - 0.225;
  float neck = max(x - 0.09, abs(y + 0.25) - 0.1);
  float bulb = min(globe, neck);
  float d = min(min(min(rose, flex), min(min(shade, lip), socket)), bulb);
  float lit = clamp(0.5 - 0.42 * uv.x + 0.2 * (y - 0.2), 0.0, 1.0);
  vec3 metal = mix(c0, c1, 0.22 + 0.5 * lit);
  vec3 shell = mix(c0, c1, clamp(0.34 + 0.56 * lit + 0.14 * t, 0.0, 1.0));
  shell = mix(shell, c1, 0.65 * (1.0 - smoothstep(0.0, 0.035, abs(y - 0.02))));
  vec3 glass = mix(c1, c2, clamp(p_heat + 0.26 - 0.5 * length(uv - vec2(0.0, -0.38)), 0.0, 1.0));
  vec3 col = metal;
  col = mix(col, shell, 1.0 - step(0.0, min(shade, lip)));
  col = mix(col, mix(c0, c1, 0.55), 1.0 - step(0.0, socket));
  col = mix(col, glass, 1.0 - step(0.0, bulb));
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
