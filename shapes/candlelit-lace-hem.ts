import { defineShape } from '../core/define.ts';

// The reflected light uses the very same cutouts as the unlit embroidery.
export const laceBorder = defineShape({
  name: 'lace-border',
  about: 'A gathered satin edge with flower eyelets, scalloped braid and a passing reflection.',
  params: { pass: 0, count: 5, sag: 0.26, drop: 0.35, thread: 0.015, phase: 0, head: 0, pool: 0.38, warmth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y + 0.025 - p_sag * (x*x - 0.23);
  float side = abs(x) - 0.91;
  float roll = x * 14.0 + p_phase + y * (0.6 + x * 2.5);
  float fold = 0.5 + 0.5 * sin(roll + 0.46 * sin(1.9 * roll));
  float cloth = max(side + 0.24 * max(y, 0.0), max(-y, y - 0.34 - 0.023 * sin(roll)));
  if (p_pass < 0.5) {
    vec3 dye = mix(c0, c1, 0.12 + 0.73 * fold * fold);
    dye = mix(dye, c2, 0.36 * smoothstep(0.83, 1.0, fold));
    dye *= 0.68 + 0.32 * smoothstep(0.0, 0.32, y);
    return vec4(inked(dye, cloth * 3.2), fillw(cloth, 0.24));
  }

  // Each cell hangs from two neighbouring knots. Cut a trefoil through its centre.
  float pitch = 1.82 / p_count;
  float cell = fract((x + 0.91) / pitch) - 0.5;
  float a = abs(cell) * 2.0;
  float lower = -p_drop * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - a*a)));
  float gauge = max(p_thread, 0.42 * PIXEL);
  float rail = min(abs(y - 0.025), abs(y + 0.077)) - gauge;
  float crossTie = abs(y + 0.026 - 0.051 * (4.0 * abs(fract(2.0 * cell) - 0.5) - 1.0)) - 0.73 * gauge;
  float braid = min(rail, crossTie);
  float rim = abs(y - lower) - 1.22 * gauge;
  float join = abs(y + 0.077 + (p_drop * 0.55 - 0.077) * a) - gauge;
  float bead = length(vec2(cell * pitch, y + p_drop + 0.028)) - 1.68 * gauge;
  vec2 q = vec2(a, (-y / p_drop - 0.52) * 2.0);
  float petal = abs(length((q - vec2(0.37, 0.04)) * vec2(0.77, 1.27)) - 0.29);
  float leaf = abs(length((q - vec2(0.0, 0.48)) * vec2(1.36, 0.8)) - 0.28);
  float flower = min(petal, leaf) * 0.5 * min(pitch, p_drop) - gauge;
  if (pitch < max(12.0 * PIXEL, 12.0 * p_thread)) {
    flower = abs(length(q * vec2(0.91, 0.85)) - 0.52) * 0.5 * min(pitch, p_drop) - 0.83 * gauge;
  }
  float net = min(min(braid, rim), min(join, min(bead, flower)));
  float lace = max(side, net);
  if (p_pass < 1.5) {
    vec3 yarn = mix(c0, c1, smoothstep(-0.85, -0.12, y / p_drop));
    yarn = mix(yarn, c2, 1.0 - smoothstep(0.0, 0.012, min(rim, bead)));
    return vec4(yarn, fillw(lace, 0.045));
  }

  float lightDist = abs(x - p_head) / p_pool;
  float light = p_warmth * (1.0 - smoothstep(0.04, 1.0, lightDist));
  float silk = light * (0.55 + 0.41 * fold) * (1.0 - smoothstep(0.0, 0.07 + fold * fold * 0.12, y));
  float gleam = light * (0.78 + 0.22 * smoothstep(-0.05, 0.22, -y));
  float cover = max(fillw(lace - 0.009 * gleam, 0.045) * gleam, fillw(cloth, 0.22) * silk);
  vec3 glint = mix(c0, c1, smoothstep(0.48, 0.98, gleam) * (1.0 - smoothstep(-0.19, 0.02, y)));
  if (EDGE < 0.2) {
    glint = mix(c2, glint, smoothstep(0.19, 0.94, cover));
    cover = smoothstep(0.25, 0.28, cover);
  }
  return vec4(glint, cover);
}`,
});

export const laceCandle = defineShape({
  name: 'lace-candle',
  about: 'A taper with a curled wick and a leaning two-tone flame.',
  params: { fire: 0, lean: 0, height: 0.76 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  if (p_fire < 0.5) {
    float lip = -0.16 + 0.043 * sin(13.0*x);
    float wax = max(abs(x) - 0.235, max(y - lip, -0.89 - y));
    float wick = max(abs(x + 0.18 * y) - 0.035, abs(y + 0.10) - 0.17);
    vec3 dye = mix(c0, c1, smoothstep(0.0, 0.24, abs(x + 0.08)));
    dye = mix(dye, c2, 0.83 * smoothstep(-0.42, lip, y));
    return vec4(inked(wick < wax ? c1 : dye, min(wax, wick)), fillw(min(wax, wick), 0.25));
  }
  float t = y / p_height;
  float bend = x - p_lean * t * t;
  float d = length(vec2(bend * (1.37 + 1.33 * t), t - 0.40)) - 0.48;
  float heart = length(vec2(bend * 2.5, t - 0.21)) - 0.23;
  vec3 flame = mix(c0, c1, 1.0 - smoothstep(-0.14, 0.05, heart));
  float aura = EDGE * 0.46 * halo(length(vec2(x, y - 0.31)), 0.66);
  return vec4(flame, max(fillw(d, 0.29), aura));
}`,
});
