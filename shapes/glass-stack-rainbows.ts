import { defineShape } from '../core/define.ts';

export const causticPool = defineShape({
  name: 'caustic-pool',
  about: 'Refracted spectral caustic bands pooled on the floor, brightest on the side the bent light falls toward.',
  params: { x: 0, y: 0, turn: 0, aim: 0.55, radius: 0.92, bands: 7, phase: 0, bend: 0.18, split: 0.88 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(p_x, p_y);
  float cs = cos(p_turn), sn = sin(p_turn);
  vec2 q = vec2(cs * v.x + sn * v.y, cs * v.y - sn * v.x);
  float r = length(q);
  float ang = atan(q.y, q.x);
  // The bent light is strongest toward p_aim; the far side of the pool thins away.
  float facing = 0.5 + 0.5 * cos(ang - p_aim);
  float lobe = 0.24 + 0.76 * facing * facing;
  float edge = min(p_radius * (1.0 + p_bend * (facing - 0.5)), 0.9);
  float t = r / max(edge, 0.0001);
  float inside = fillw(r - edge, 0.3);
  // Wavy spectral bands rippling around the glass foot like thrown light.
  float warp = 0.1 * sin(ang * 2.0 + p_phase * 6.2831853) + 0.05 * sin(ang * 5.0 - p_phase * 12.56637);
  float bandPos = (t * (1.0 + warp) - p_phase) * p_bands;
  float seam = abs(fract(bandPos) - 0.5) * 2.0;
  float stripe = EDGE < 0.2 ? step(seam, 0.7) : 1.0 - smoothstep(0.4, 0.96, seam);
  float rim = smoothstep(0.5, 0.86, t) * (1.0 - smoothstep(0.92, 1.0, t));
  float streak = 0.62 + 0.38 * sin(ang * 5.0 + t * 10.0 - p_phase * 25.13274);
  float core = 1.0 - smoothstep(0.0, 0.68, t);
  float a = inside * lobe * (0.16 + 0.4 * stripe * (0.45 + 0.55 * rim) + 0.34 * rim * streak * (0.55 + 0.45 * stripe) + 0.16 * core);
  if (EDGE < 0.2) {
    float bands = step(seam, 0.68);
    a = inside * step(0.4, facing) * max(max(bands * step(0.14, t), rim * step(0.34, streak)), 0.86 * step(t, 0.62));
  }
  // The theme's first role turns around the neutral axis so the pool reads as spectral light.
  vec3 neutral = vec3((c0.r + c0.g + c0.b) / 3.0);
  vec3 chroma = c0 - neutral;
  float theta = (t * 0.95 - p_phase + 0.12 * sin(ang * 2.0 + p_phase * 6.2831853)) * 6.2831853;
  vec3 rainbow = max(neutral + chroma * cos(theta) + cross(vec3(0.57735027), chroma) * sin(theta), 0.0);
  vec3 roles = mix(mix(c1, c0, smoothstep(0.0, 0.5, t)), c2, smoothstep(0.5, 1.0, t));
  vec3 col = mix(roles, rainbow, p_split);
  col *= 0.82 + 0.24 * stripe + 0.3 * rim;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

export const spectrumFan = defineShape({
  name: 'spectrum-fan',
  about: 'A dispersing fan of spectral bands opened from a bright point, with a curved caustic bow at its reach.',
  params: { x: 0, y: 0, angle: 0.4, spread: 0.92, reach: 0.94, bend: 0.18, bands: 7, phase: 0, split: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(p_x, p_y);
  float r = length(v);
  float da = mod(atan(v.y, v.x) - p_angle + 3.14159265, 6.2831853) - 3.14159265;
  float s = da / p_spread + 0.5;
  float wedge = fillw(-s, 0.16) * fillw(s - 1.0, 0.16);
  // The reach bends into a bow; its edges sit shorter than the middle of the fan.
  float bow = p_reach * (1.0 - p_bend * 4.0 * (s - 0.5) * (s - 0.5));
  float d = r / max(bow, 0.0001);
  float inside = fillw(d - 1.0, 0.22);
  // Spectral ribs fan outward, twisting a little with distance.
  float band = s * p_bands + p_phase + 0.36 * d;
  float seam = abs(fract(band) - 0.5) * 2.0;
  float stripe = EDGE < 0.2 ? step(seam, 0.74) : 1.0 - smoothstep(0.48, 0.96, seam);
  float bowLine = stroke(abs(r - bow * 0.93), 0.022) + 0.4 * halo(abs(r - bow * 0.93), 0.08);
  float focus = halo(r, p_reach * 0.24);
  float a = wedge * inside * (0.14 + 0.5 * stripe) * (0.62 + 0.38 * d)
          + wedge * inside * 0.34 * clamp(bowLine, 0.0, 1.0)
          + 0.78 * focus;
  if (EDGE < 0.2) {
    float beams = max(wedge * inside * stripe * step(0.02, d), 0.94 * fillw(r - p_reach * 0.2, 0.22));
    a = beams;
  }
  vec3 neutral = vec3((c0.r + c0.g + c0.b) / 3.0);
  vec3 chroma = c0 - neutral;
  float theta = (s * 0.92 + d * 0.32 - p_phase) * 5.4032;
  vec3 rainbow = max(neutral + chroma * cos(theta) + cross(vec3(0.57735027), chroma) * sin(theta), 0.0);
  vec3 roles = mix(mix(c1, c0, smoothstep(0.0, 0.5, s)), c2, smoothstep(0.5, 1.0, s));
  vec3 col = mix(roles, rainbow, p_split);
  col *= 0.86 + 0.28 * stripe;
  col = mix(col, c0, 0.4 * clamp(bowLine + focus, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
