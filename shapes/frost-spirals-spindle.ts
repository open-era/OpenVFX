import { defineShape } from '../core/define.ts';

/** A turned spindle post standing on the ground: slender bar with bulbous ends and collar rings. */
export const spindlePost = defineShape({
  name: 'spindle-post',
  about: 'A turned vertical spindle post with rounded finials and collars, shaded from one side.',
  params: { shaft: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float yn = q.y / max(SIZE.y, 1e-4);
  float ay = abs(yn);
  float endB = smoothstep(0.55, 0.97, ay);
  float knob = smoothstep(0.90, 0.965, ay) * (1.0 - smoothstep(0.985, 1.0, ay));
  float t1 = (ay - 0.58) / 0.04;
  float t2 = (ay - 0.24) / 0.035;
  float collar1 = max(0.0, 1.0 - t1 * t1);
  float collar2 = max(0.0, 1.0 - t2 * t2);
  float w = SIZE.x * (p_shaft + 0.24 * endB + 0.22 * knob + 0.18 * collar1 + 0.12 * collar2);
  float dx = abs(q.x) - w;
  float dy = abs(q.y) - (SIZE.y - 0.10);
  float d = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0) - 0.045;
  float sheen = clamp(0.5 - 0.5 * q.x / max(w, 1e-3), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, 0.16 + 0.84 * sheen * sheen);
  rgb = mix(rgb, c2, 0.5 * max(knob, collar1));
  float a = max(fill(d), EDGE * 0.22 * halo(max(d, 0.0), 0.05));
  return vec4(inked(rgb, d * (1.0 / max(SIZE.y, 1e-3)) * 1.15), a);
}`,
});

/** A frost patch creeping over the floor: a ragged crystalline disc with a bright rim. */
export const frostBase = defineShape({
  name: 'frost-base',
  about: 'An uneven patch of rime on the ground with radial crystal ridges and a bright frozen rim.',
  params: { radius: 0.76, salt: 0.37 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = p_radius * (1.0 + 0.065 * sin(ang * 5.0 + p_salt * 6.2831853) + 0.045 * sin(ang * 9.0 - p_salt * 4.0) + 0.028 * sin(ang * 14.0 + 1.7));
  float d = (r - R) * SIZE.x;
  float u = clamp(r / max(R, 0.001), 0.0, 1.0);
  float ridges = 0.5 + 0.5 * cos(ang * 22.0 + sin(r * 11.0 + p_salt * 9.0) * 1.7);
  vec3 rgb = mix(c1, c0, smoothstep(0.15, 0.95, u) * 0.72 + ridges * 0.2);
  float rimD = abs(r - (R - 0.085)) - 0.045;
  rgb = mix(rgb, c2, fillw(rimD * SIZE.x, 0.3) * 0.9);
  float a = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.10 * SIZE.x));
  return vec4(inked(rgb, d * (1.0 / max(SIZE.x, 1e-3)) * 0.9), a);
}`,
});

/** Twinkling star glints riding a pair of frost spirals winding round the spindle, all in one quad. */
export const spiralGlints = defineShape({
  name: 'spiral-glints',
  about: 'Four-point sparkles that twinkle and travel along two spirals winding up a spindle.',
  params: { phase: 0, turns: 1.6, spin: 2.8, radius: 0.88, y0: 0.34, span: 1.9, cy: 1.3, count: 6, star: 0.15 },
  glsl: `float sat(float x) { return clamp(x, 0.0, 1.0); }
float headAt(float u) { float x = sat(u / 0.46); float t = 1.0 - x; return 1.0 - t * t * t; }
float tailAt(float u) {
  float x = sat((u - 0.60) / 0.38);
  if (x < 0.5) return 2.0 * x * x;
  float t = -2.0 * x + 2.0;
  return 1.0 - t * t * 0.5;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * SIZE.x, uv.y * SIZE.y + p_cy);
  float head = headAt(U);
  float tail = tailAt(U);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < p_count) {
      float salt = hash21(vec2(fi + 3.0, p_phase * 7.0 + 0.5));
      float s = (fi + 0.5 + 0.26 * (salt - 0.5)) / p_count;
      float a = p_phase + mod(fi, 2.0) * 3.1415927 + s * p_turns * 6.2831853 + p_spin * (U - 0.5) + 0.35 * (salt - 0.5);
      float rr = p_radius + 0.12 + 0.07 * (hash21(vec2(fi + 9.0, p_phase * 3.0)) - 0.5);
      vec2 c = vec2(rr * cos(a), p_y0 + s * p_span + 0.05 * sin(a * 2.0 + fi));
      float vis = smoothstep(tail - 0.02, tail + 0.05, s) * (1.0 - smoothstep(head - 0.05, head + 0.02, s));
      vis *= 1.0 - smoothstep(0.93, 0.99, U);
      float tw = 0.55 + 0.45 * sin(T * (5.5 + 3.0 * salt) + fi * 1.9 + salt * 6.28);
      float rad = p_star * (0.45 + 0.55 * tw) * vis;
      float on = step(0.02, vis);
      rad = max(rad, 1.3 * PIXEL * on);
      rad = max(rad, 1e-4);
      vec2 d = p - c;
      vec2 q = d / rad;
      float v = pow(abs(q.x), 0.55) + pow(abs(q.y), 0.55);
      float ds = (v - 1.0) * rad * 0.9;
      float star = fillw(ds, 0.3);
      float reach = length(d);
      float glow = EDGE * 0.55 * halo(max(reach - rad * 0.5, 0.0), rad * 1.7) * on * (0.35 + 0.65 * tw);
      float cover = max(star, glow);
      if (cover > acc.a) {
        vec3 rgb = mix(c1, c0, (1.0 - smoothstep(0.05, 0.55, v)));
        rgb = mix(rgb, c2, glow * 0.6);
        acc = vec4(rgb, cover);
      }
    }
  }
  return acc;
}`,
});
