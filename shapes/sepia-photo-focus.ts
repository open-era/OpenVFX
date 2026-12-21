import { defineShape } from '../core/define.ts';

export const aperturePull = defineShape({
  name: 'sepia-aperture-pull',
  about: 'Soft symmetric lens samples close down to a single point.',
  warp: true, taps: 13, symmetric: true,
  params: { blur: 1, phase: 0 },
  glsl: `vec2 warp(vec2 uv) {
    float a = 3.14159 * hash21(mod(floor(uv * 630.0) + p_phase, 127.0));
    return vec2(cos(a), sin(a)) * (0.036 * p_blur);
  }`,
});

export const lakePrint = defineShape({
  name: 'sepia-lake-print',
  about: 'A silver print of a sail under the sun, with pine headlands and a broken reflection.',
  params: { blur: 1, exposure: 1, phase: 0, natural: 1 },
  glsl: `float plate(float d, float b) {
    return 1.0 - smoothstep(-b, b, d);
  }
  float pine(vec2 q, float h) {
    vec2 v = q / h;
    float w = (0.24 + 0.115 * fract((1.0 - v.y) * 4.0)) * (1.0 - v.y);
    return h * max(max(abs(v.x) - w, v.y - 1.0), -v.y);
  }
  vec4 shape(vec2 uv) {
    vec2 q = uv * 1.08;
    float b = max(0.005, PIXEL * 0.45) + 0.155 * p_blur;
    float sharp = 1.0 - smoothstep(0.0, 0.62, p_blur);
    float x = q.x;
    float y = q.y;
    float sun = 0.29 + (p_phase - 0.5) * 0.28;
    float sky = 0.93 - 0.46 * y + 0.035 * sharp * fbm(q * vec2(4.0, 19.0));
    sky = mix(sky, 1.0, plate(length(q - vec2(sun, 0.32)) - 0.14, b));
    float peak = 0.39 - abs(x + 0.32) * 0.74;
    float farBank = max(peak, 0.22 - abs(x - 0.77) * 0.63) + 0.08 * (vnoise(vec2(x * 13.0, p_phase)) - 0.5);
    float lum = mix(sky, 0.48 - y * 0.34, plate(y - farBank, b));
    float nearBank = -0.17 + 0.37 * abs(x) + 0.055 * sin(x * 5.0);
    lum = mix(lum, 0.23, plate(y - nearBank, b));
    float water = 0.65 + 0.72 * y;
    float ripple = vnoise(q * vec2(10.0, 140.0) + p_phase);
    water += sharp * (ripple - 0.5) * 0.31;
    water += 0.44 * plate(abs(x - sun + (ripple - 0.5) * sharp * 0.27) - 0.075 + y * 0.12, b);
    lum = mix(lum, water, plate(y + 0.08, b));
    float bank = y + 0.44 + 0.46 * x;
    for (int i = 0; i < 7; i++) {
      float f = float(i);
      float h = 0.24 + 0.46 * hash21(vec2(f, p_phase)) - 0.02 * f;
      bank = min(bank, pine(q - vec2(-0.93 + f * 0.094, -0.06 - f * 0.032), h));
    }
    lum = mix(lum, 0.055, plate(bank, b));
    vec2 s = q - vec2(0.06, -0.29);
    float hull = max(abs(s.x) - 0.145 - s.y * 0.84, abs(s.y) - 0.026);
    float mast = max(abs(s.x) - 0.008, abs(s.y - 0.18) - 0.19);
    float mainSail = max(max(-s.x + 0.018, s.x + 0.52 * s.y - 0.199), 0.06 - s.y);
    float jib = max(max(s.x + 0.012, -s.x + 0.45 * s.y - 0.148), 0.055 - s.y);
    lum = mix(lum, 0.98, plate(mainSail, b));
    lum = mix(lum, 0.12, plate(min(min(hull, mast), jib), b));
    lum -= 0.15 * dot(q, q);
    lum = mix(0.84, clamp(lum, 0.0, 1.0), p_exposure * (0.65 + 0.35 * sharp));
    vec3 shadow = c1 * mix(0.64, 0.105, p_natural);
    vec3 mid = mix(c0, mix(c0 * c0, vec3(dot(c0, vec3(0.3333))), 0.29) * 0.68, p_natural);
    vec3 paper = mix(c2, mix(c2, vec3(dot(c2, vec3(0.3333))), 0.79) * 1.42, p_natural);
    vec3 pic = mix(mix(shadow, mid, smoothstep(0.0, 0.54, lum)), paper, smoothstep(0.48, 1.0, lum));
    float frame = max(abs(x) - 0.99, abs(y) - 0.77);
    float windowEdge = max(abs(x) - 0.916, abs(y - 0.038) - 0.66);
    pic = mix(pic, paper, 1.0 - fillw(windowEdge, 0.1));
    pic = mix(pic, shadow, stroke(windowEdge - 0.018, 0.008));
    return vec4(inked(pic, frame * 2.0), fillw(frame, 0.18));
  }`,
});

export const printFinish = defineShape({
  name: 'sepia-print-finish',
  about: 'Warm emulsion, edge burn and fine stationary grain for a photographic image.',
  params: { mode: 0, phase: 0, natural: 1, focus: 0, amount: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    float r = dot(uv, uv);
    float density = 0.60 - 0.17 * p_focus;
    vec3 pigment = mix(c0, c0 * c0, 0.51 * p_natural);
    if (p_mode > 1.5) {
      float dust = hash21(mod(floor(uv * vec2(ASPECT, 1.0) * 273.0) + p_phase * 31.0, 113.0));
      density = dust * dust * (0.09 + 0.14 * p_focus);
    } else if (p_mode > 0.5) {
      float inset = min((1.0 - abs(uv.x)) * ASPECT, 1.0 - abs(uv.y));
      float rim = stroke(inset - 0.047, 0.012);
      density = max(smoothstep(0.16, 1.95, r) * 0.83, rim);
      pigment *= mix(mix(0.75, 0.16, p_natural), 1.0, rim);
    } else {
      pigment *= mix(1.0, 0.7, p_natural * p_focus);
    }
    return vec4(pigment, density * p_amount);
  }`,
});
