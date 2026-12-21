import { defineShape } from '../core/define.ts';

// A warm pool of firelight on the floor, hottest under the flame at its left edge.
export const fireGlow = defineShape({
  name: 'wavering-arm-firelight',
  about: 'A flickering pool of firelight spread across the floor, hottest at the fire source.',
  params: { reach: 0.84, pulse: 1, core: 0.5, time: 0, phase: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_time;
  float ph = p_phase;
  float wob = p_motion * (0.045 * (sin(uv.x * 5.0 + t + ph) + 0.6 * sin(uv.y * 4.0 - 2.0 * t + ph * 1.7))
    + 0.05 * (vnoise(uv * 3.6 + vec2(0.0, 1.4 * sin(t + ph))) - 0.5));
  vec2 q = (uv - vec2(-0.06, 0.0)) * vec2(1.04, 1.0);
  float r = length(q) + wob;
  float reach = p_reach * (0.86 + 0.14 * p_pulse);
  float body = 1.0 - smoothstep(0.06, reach, r);
  vec2 hq = uv - vec2(-0.73, 0.0);
  float hot = 1.0 - smoothstep(0.05, 0.62, length(hq) + wob * 0.7);
  float light = clamp((body * 0.7 + hot * p_core * 1.5) * p_pulse, 0.0, 1.0);
  float d = (r - reach) * 0.85;
  vec3 tint = mix(c0, c1, smoothstep(0.30, 0.68, light));
  tint = mix(tint, c2, smoothstep(0.80, 1.0, light));
  float a = EDGE > 0.2 ? fillw(d, 0.6) * (0.25 + 0.75 * light) : fillw(d, 0.35);
  return vec4(inked(tint, d), a);
}`,
});

// The cast silhouette of an arm and open hand, its joints wavering in the fire's flicker.
export const armCast = defineShape({
  name: 'wavering-arm-cast',
  about: 'The cast shadow of an arm ending in an open hand, bending and fanning as the firelight wavers.',
  params: { reach: 0.84, sway: 0.3, spread: 1, soft: 0.012, shift: 0, boil: 0.03, time: 0, phase: 0, motion: 1, shade: 0.26 },
  glsl: `float seg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_shift, p_shift * 0.35);
  float t = p_time;
  float ph = p_phase;
  float s = p_sway * p_motion;
  float boil = 0.64 * sin(t + ph) + 0.25 * sin(2.0 * t + ph * 1.9) + 0.11 * sin(3.0 * t - ph * 0.7);
  float rootA = 0.40 * s * (0.68 * sin(t + ph) + 0.32 * sin(2.0 * t + ph * 1.4 + 0.5));
  vec2 root = vec2(-0.67, -0.06);
  vec2 elbow = root + rot2(0.24 + rootA) * vec2(0.50, 0.0);
  float bend = s * (0.72 * sin(t + ph + 0.8) + 0.30 * sin(2.0 * t + ph * 1.3));
  float foreA = 0.42 + rootA * 1.15 + 0.55 * bend;
  vec2 wrist = elbow + rot2(foreA) * vec2(0.42 * p_reach, 0.0);
  vec2 palm = wrist + rot2(0.46 + rootA * 1.2 + 0.55 * bend) * vec2(0.13, 0.0);
  float handA = 0.46 + rootA * 1.2 + 0.55 * bend + 0.38 * s * sin(2.0 * t + ph + 2.0);
  float d = seg(q, root, elbow, 0.145, 0.125);
  d = min(d, seg(q, elbow, wrist, 0.125, 0.085));
  d = min(d, length(q - palm) - 0.132);
  for (int i = 0; i < 5; i++) {
    float j = float(i);
    float ang;
    float len;
    float rad;
    if (i == 4) {
      ang = handA - 1.08 * p_spread;
      len = 0.24;
      rad = 0.064;
    } else {
      ang = handA + (0.62 - 0.315 * j) * p_spread;
      len = 0.31 + 0.06 * cos((j - 1.25) * 1.35);
      rad = 0.058;
    }
    float wig = s * (0.30 * sin(t + ph + j * 1.7) + 0.12 * sin(2.0 * t + j * 0.9));
    vec2 dir = vec2(cos(ang + wig), sin(ang + wig));
    vec2 base = palm + dir * 0.095;
    vec2 tip = base + dir * (len * p_reach);
    d = min(d, seg(q, base, tip, rad, rad * 0.68));
  }
  float ripple = p_boil * p_motion * (0.55 * sin(uv.x * 9.0 + 2.0 * t + ph) + 0.45 * sin(uv.y * 8.0 - 3.0 * t + ph * 1.4));
  d = d - p_soft * 0.6 + ripple;
  d = max(d, max(abs(uv.x) - 0.97, abs(uv.y) - 0.95));
  float edge = smoothstep(-0.16, 0.02, d);
  vec3 tint = mix(c0, c1, clamp(0.06 + 0.22 * (1.0 - edge), 0.0, 1.0));
  float blur = 0.016 + p_soft * 0.65 + 0.02 * EDGE;
  float a = EDGE > 0.2 ? 1.0 - smoothstep(-blur, blur, d) : fillw(d, 0.28);
  if (EDGE > 0.2) {
    a *= 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
    a *= smoothstep(-0.92, -0.78, uv.x);
  }
  return vec4(inked(tint * p_shade, d * 2.4), a);
}`,
});

// A small upright flame with a wavering tip; the ordinary fallback of the fire volume.
export const hearthFlame = defineShape({
  name: 'wavering-arm-flame',
  about: 'A low upright flame with a bright foot and a wavering tip.',
  params: { width: 0.56, sway: 0.7, time: 0, phase: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = (uv.y + 0.86) * 0.52;
  float t = p_time;
  float ph = p_phase;
  float swayN = 0.22 * (sin(t + ph - 5.0 * h) + 0.5 * sin(2.0 * t - 9.0 * h + ph * 1.3)) * p_sway * p_motion;
  float x = uv.x - swayN * h;
  float n = vnoise(vec2(x * 4.6 + ph * 3.0, h * 5.6 + 0.8 * sin(2.0 * t + ph) - 1.4 * sin(t + 1.0))) - 0.5;
  float taper = sqrt(max(0.0, 1.0 - h / 0.92));
  float body = p_width * 0.62 * taper * (0.55 + 0.45 * smoothstep(0.0, 0.13, h)) * (1.0 - 0.22 * h);
  float d = abs(x + n * 0.24 * h) - body;
  d = max(d, max(-h, h - 0.9 + 0.18 * abs(x)));
  float heat = -d * 2.4 + 0.32 - 0.5 * h + n * 0.25;
  float s = 0.04 + 0.14 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(-s, s, heat));
  rgb = mix(rgb, c0, smoothstep(0.3 - s, 0.3 + s, heat));
  float a = EDGE > 0.2 ? max(fillw(d, 0.42), 0.36 * halo(max(d, 0.0), 0.11)) : fillw(d, 0.42);
  return vec4(inked(rgb, d), a);
}`,
});
