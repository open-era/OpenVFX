import { defineShape } from '../core/define.ts';

export const carriageTop = defineShape({
  name: 'train-roof-carriage',
  about: 'Ribbed coach roof, louvred air box and rolled gutter above passenger windows.',
  params: { ribs: 5, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.0, 0.65) * 1.14;
  // The crown rolls under at the ends of the coach. The near gutter sits at y = 0.
  float side = abs(p.x);
  vec2 corner = max(vec2(side - 0.77, p.y - 0.25), vec2(0.0));
  float body = max(length(corner) - 0.18, -p.y - 0.32);
  vec2 box = abs(p - vec2(0.13, 0.48)) - vec2(0.29, 0.042);
  float vent = length(max(box, vec2(0.0))) + min(max(box.x, box.y), 0.0) - 0.024;
  float d = min(body, vent);
  float y = p.y;
  // Optional split for 3D planes: 1 = window wall + gutter, 2 = sloped roof + AC unit.
  if (p_part > 0.5 && p_part < 1.5 && y > 0.032) return vec4(0.0);
  if (p_part > 1.5 && y < -0.004) return vec4(0.0);
  float crown = smoothstep(0.0, 0.39, y);
  vec3 paint = mix(c1, c0, 0.07 + 0.39 * crown);
  float line = fract((y - 0.038) * p_ribs / 0.4);
  float rib = smoothstep(0.04, 0.23, line) * (1.0 - smoothstep(0.28, 0.72, line));
  paint *= 0.38 + 0.20 * rib;
  float seam = abs(fract((p.x + y * 0.11) * 2.5) - 0.5);
  paint *= 0.70 + 0.30 * smoothstep(0.01, 0.033, seam);
  paint = mix(paint, c2, 0.58 * smoothstep(0.39, 0.43, y));
  if (y < -0.025) {
    float wx = abs(fract(p.x * 2.7 + 0.5) - 0.5) / 2.7;
    vec2 pane = abs(vec2(wx, y + 0.169)) - vec2(0.102, 0.052);
    float glass = length(max(pane, vec2(0.0))) + min(max(pane.x, pane.y), 0.0) - 0.032;
    float streak = abs(fract((p.x - 0.54 * y) * 2.7) - 0.40);
    vec3 window = mix(c1 * 0.38, c2 * 0.85, smoothstep(-0.23, -0.08, y));
    window = mix(window, c2, 0.72 * (1.0 - smoothstep(0.04, 0.09, streak)));
    paint = mix(c0 * 0.82, c1 * 0.62, fillw(glass - 0.014, 0.10));
    paint = mix(paint, window, fillw(glass, 0.12));
    paint = mix(paint, c2, fillw(abs(y + 0.285) - 0.022, 0.04));
  }
  if (vent < body) {
    float slots = smoothstep(0.29, 0.37, abs(fract(p.x * 24.0) - 0.5));
    paint = mix(c1 * 0.40, c0, max(slots, smoothstep(0.022, 0.04, abs(y - 0.48))));
    paint = mix(paint, c2, smoothstep(0.515, 0.55, y));
  }
  float rim = max(abs(y) - 0.031, side - 0.976);
  paint = mix(paint, mix(c1 * 0.38, c2, smoothstep(-0.026, 0.013, y)), fillw(rim, 0.04));
  d = min(d, rim);
  return vec4(inked(paint, 2.3 * d), fillw(d, 0.11));
}`,
});

export const roofDrop = defineShape({
  name: 'train-roof-drop',
  about: 'A convex rain lens with a pinching neck and a reflected strip of sky.',
  params: { neck: 0, roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.84;
  q.x *= 1.0 + p_neck * (0.42 + 0.64 * q.y);
  float d = length(q) - 1.0;
  float shade = smoothstep(-0.6, 0.72, q.y + 0.23 * q.x);
  vec3 lens = mix(c0, c1 * 0.38, shade * 0.91);
  float caustic = abs(length(q + vec2(0.10, 0.17)) - 0.64);
  lens = mix(lens, c2, 0.85 * fillw(max(caustic - 0.105, q.y + 0.31), 0.15));
  vec2 glint = q - vec2(-0.29 + p_roll, 0.36);
  glint.y -= glint.x * 0.53;
  float shine = length(glint * vec2(0.74, 1.14)) - 0.31;
  lens = mix(lens, c2, fillw(shine, 0.25));
  lens = mix(lens, c2, 0.87 * smoothstep(-0.24, -0.05, d));
  return vec4(inked(lens, d), fillw(d, 0.45));
}`,
});
