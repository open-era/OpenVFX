// A top-down maze board whose wall lines slide along the grid; the openings between wall segments light up as paths.
import { defineShape } from '../core/define.ts';

/**
 * A square maze of `cells` by `cells` rooms on a grid. Every inner wall line carries a row of wall segments with
 * gaps; as `shift` runs from 0 to 1 each line slides along itself by `travel` cells, delayed by `stagger`, so the
 * gaps and the routes through them move. `mode` picks what is drawn: 0 the board floor, 1 the walls, 2 the lit
 * openings (the open paths). `lit` sets the brightness of the openings and floor nodes, `flash` whitens the walls.
 * c0, c1 and c2 are the two tones and the hot highlight; each mode uses them in its own way.
 */
export const shiftingMaze = defineShape({
  name: 'shifting-maze',
  about: 'A top-down maze board in three modes: floor, sliding wall lines, and the glowing openings between them.',
  params: { mode: 0, cells: 6, open: 0.42, thick: 0.22, shift: 0, stagger: 0.6, travel: 1, layout: 3, lit: 1, flash: 0 },
  glsl: `float wrapf(float x, float n) { return x - n * floor(x / n); }
float rbox(vec2 q, vec2 h, float r) {
  vec2 e = abs(q) - h + r;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r;
}
float gridN() { return max(floor(p_cells + 0.5), 3.0); }
float wallT() { return max(p_thick, 0.04); }
float vdir(float i) { return mod(floor(i), 2.0) < 0.5 ? -1.0 : 1.0; }
float hdir(float j) { return mod(floor(j), 2.0) < 0.5 ? 1.0 : -1.0; }
float vdelay(float i) { return p_stagger * 0.45 * hash21(vec2(i * 3.7 + 11.3, p_layout * 5.1 + 2.7)); }
float hdelay(float j) { return p_stagger * 0.45 * hash21(vec2(j * 4.3 + 6.1, p_layout * 9.7 + 1.3)); }
float voff(float i) {
  float d = vdelay(i);
  float s = clamp((p_shift - d) / max(1.0 - d, 0.05), 0.0, 1.0);
  return vdir(i) * p_travel * s;
}
float hoff(float j) {
  float d = hdelay(j);
  float s = clamp((p_shift - d) / max(1.0 - d, 0.05), 0.0, 1.0);
  return hdir(j) * p_travel * s;
}
// Is the wall segment on vertical line i, cell j, present? (1) or is it an open gap? (0)
float vhas(float i, float j) {
  float h = hash21(vec2(i * 2.9 + j * 1.37 + 4.3, j * 1.9 - i * 1.1 + p_layout * 7.31 + 2.1));
  return step(p_open, h);
}
float hhas(float i, float j) {
  float h = hash21(vec2(j * 3.1 + i * 1.13 + 8.7, i * 2.3 - j * 1.7 + p_layout * 6.43 + 5.3));
  return step(p_open, h);
}
float wallV(vec2 g, float n, float t) {
  float d = 1e3;
  float cx = floor(g.x);
  for (int a = 0; a < 2; a++) {
    float i = cx + float(a);
    if (i >= 0.0 && i <= n) {
      if (i < 0.5 || i > n - 0.5) {
        d = min(d, rbox(g - vec2(i, 0.5 * n), vec2(0.5 * t, 0.5 * n + 0.5 * t), 0.2 * t));
      } else {
        float qy = g.y - voff(i);
        float j = floor(qy);
        if (vhas(i, wrapf(j, n)) > 0.5) {
          d = min(d, rbox(vec2(g.x - i, qy - j - 0.5), vec2(0.5 * t, 0.5 + 0.02), 0.2 * t));
        }
      }
    }
  }
  return d;
}
float wallH(vec2 g, float n, float t) {
  float d = 1e3;
  float cy = floor(g.y);
  for (int a = 0; a < 2; a++) {
    float j = cy + float(a);
    if (j >= 0.0 && j <= n) {
      if (j < 0.5 || j > n - 0.5) {
        d = min(d, rbox(g - vec2(0.5 * n, j), vec2(0.5 * n + 0.5 * t, 0.5 * t), 0.2 * t));
      } else {
        float qx = g.x - hoff(j);
        float i = floor(qx);
        if (hhas(wrapf(i, n), j) > 0.5) {
          d = min(d, rbox(vec2(qx - i - 0.5, g.y - j), vec2(0.5 + 0.02, 0.5 * t), 0.2 * t));
        }
      }
    }
  }
  return d;
}
float gapV(vec2 g, float n, float t) {
  float d = 1e3;
  float cx = floor(g.x);
  for (int a = 0; a < 2; a++) {
    float i = cx + float(a);
    if (i > 0.5 && i < n - 0.5) {
      float qy = g.y - voff(i);
      float j = floor(qy);
      if (vhas(i, wrapf(j, n)) < 0.5) {
        d = min(d, rbox(vec2(g.x - i, qy - j - 0.5), vec2(max(0.42 * t, 0.1), 0.4), min(0.3, max(0.34 * t, 0.09))));
      }
    }
  }
  return d;
}
float gapH(vec2 g, float n, float t) {
  float d = 1e3;
  float cy = floor(g.y);
  for (int a = 0; a < 2; a++) {
    float j = cy + float(a);
    if (j > 0.5 && j < n - 0.5) {
      float qx = g.x - hoff(j);
      float i = floor(qx);
      if (hhas(wrapf(i, n), j) < 0.5) {
        d = min(d, rbox(vec2(qx - i - 0.5, g.y - j), vec2(0.4, max(0.42 * t, 0.1)), min(0.3, max(0.34 * t, 0.09))));
      }
    }
  }
  return d;
}
vec4 shape(vec2 uv) {
  float n = gridN();
  float t = wallT();
  float R = 0.9;
  float cell = 2.0 * R / n;
  vec2 g = (uv / R * 0.5 + 0.5) * n;
  float dBoard = rbox(g - 0.5 * n, vec2(0.5 * n), 0.28) * cell;
  float dClip = rbox(g - 0.5 * n, vec2(0.5 * n + 0.5 * t), 0.28 + 0.5 * t) * cell;
  float clip = fill(dClip);
  if (p_mode < 0.5) {
    vec2 cp = fract(g) - 0.5;
    float node = fillw(length(cp) - 0.05, 0.12);
    float pool = 1.0 - smoothstep(0.0, 0.6, length(cp));
    float wave = 0.5 + 0.5 * vnoise(g * 2.2 + vec2(0.0, p_shift * 2.5));
    float tone = hash21(floor(g) + p_layout * 3.1 + 1.7);
    vec3 col = mix(c0, c1, clamp(0.04 + 0.05 * wave + 0.03 * tone + 0.04 * pool, 0.0, 1.0));
    col *= 0.78;
    col = mix(col, c2, 0.2 * pool);
    col = mix(col, c2, node * clamp(0.3 + 0.5 * p_lit, 0.0, 1.0));
    col *= mix(1.0, 0.78, smoothstep(-0.45, 0.0, dBoard));
    float a = max(fill(dBoard), EDGE * 0.22 * halo(max(dBoard, 0.0), 0.07));
    return vec4(inked(col, dBoard), a);
  }
  if (p_mode < 1.5) {
    float dV = wallV(g, n, t);
    float dH = wallH(g, n, t);
    float dW = min(dV, dH) * cell;
    float grain = 0.78 + 0.32 * vnoise(g * 5.0 + vec2(2.1, p_shift * 1.6));
    vec3 vc = mix(c0, c1, clamp(0.36 + 0.12 * grain, 0.0, 1.0));
    vec3 hc = mix(c0, c1, clamp(0.9 + 0.08 * grain, 0.0, 1.0));
    vec3 col = mix(hc, vc, step(dV, dH));
    float edge = smoothstep(-max(0.55 * t, 0.09) * cell, 0.0, dW);
    float hot = clamp(p_flash * (0.1 + 0.3 * edge) * (0.8 + 0.2 * grain) + 0.06 * edge, 0.0, 1.0);
    col = mix(col, c2, hot);
    float glowR = 0.05 + 0.05 * p_flash;
    float a = max(fill(dW), EDGE * (0.28 + 0.55 * p_flash) * halo(max(dW, 0.0), glowR)) * clip;
    return vec4(col, a);
  }
  float dG = min(gapV(g, n, t), gapH(g, n, t)) * cell;
  float wave = 0.62 + 0.38 * sin(6.2831853 * (2.0 * U + (g.x + g.y) * 0.17));
  float bright = clamp(p_lit * wave, 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(0.36 + 0.42 * bright, 0.0, 1.0));
  col = mix(col, c1, 0.25 * smoothstep(-0.28 * max(t, 0.14) * cell, 0.0, dG));
  float a = max(fill(dG), EDGE * (0.3 + 0.5 * bright) * halo(max(dG, 0.0), 0.05 + 0.03 * bright)) * clip;
  return vec4(col, a);
}`,
});
