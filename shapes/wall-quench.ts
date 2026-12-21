import { defineShape } from '../core/define.ts';

export const kilnFace = defineShape({
  name: 'kiln-face',
  about: 'Staggered firebricks with chamfered edges and heat retained in the joints behind a descending quench.',
  params: { rows: 7, columns: 5, roughness: 0.09, phase: 0, front: 0, band: 0.12, layer: 0, clear: 0, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 st = vec2(uv.x, -uv.y) * 0.52 + 0.5;
  vec2 grid = st * vec2(p_columns, p_rows);
  grid.x += 0.5 * mod(floor(grid.y), 2.0);
  vec2 cell = floor(grid);
  vec2 q = fract(grid) - 0.5;
  float brick = hash21(cell + p_phase);
  float grain = vnoise(st * vec2(32.0, 49.0) + p_phase);
  float wave = vnoise(vec2(st.x * 5.0, st.y * 2.5) + p_phase);
  vec2 side = (abs(q) - 0.5) * vec2(1.85, 1.0);
  float cut = max(side.x, side.y);
  float joint = max(0.029, min(0.14, PIXEL * p_rows * 0.28));
  float bevel = max(cut, (side.x + side.y + 0.075) * 0.707) + joint + (grain-0.5)*0.035;
  float rim = max(abs(st.x - 0.5), abs(st.y - 0.5)) - 0.5;
  float release = smoothstep(0.0, 0.42, p_clear - 0.49 * (cell.y + 0.5) / p_rows - 0.07 * brick);
  float d = max(rim * 1.92, (bevel + release * 0.6) * 1.92 / p_rows);
  float shoulder = smoothstep(-0.105, -0.02, bevel);
  float lip = shoulder * (0.5 - q.y);
  float speck = 0.77 + brick * 0.21 + (grain - 0.5) * 0.25;
  float lag = (wave - 0.5) * 1.8 + (brick - 0.5) * 0.65 + (grain - 0.5) * 0.34;
  float heat = st.y - p_front + p_roughness * lag + shoulder * p_band * 0.48;
  if (p_layer < 0.5) {
    vec3 rock = mix(c0, c1, 0.17 + 0.34 * brick);
    float ash = (rock.r + rock.g + rock.b) / 3.0;
    rock = mix(rock, vec3(ash), 0.55 * (1.0 - p_tinted));
    float glint = smoothstep(0.5, 0.61, brick + (grain - 0.5) * 0.39);
    rock = mix(rock, c2, glint * p_tinted * 0.82);
    rock = rock * (0.42 + 0.25 * p_tinted - 0.22 * shoulder) * speck + c2 * lip * 0.22;
    return vec4(inked(rock, d * 4.0), fillw(d, 0.075));
  }
  float intensity = smoothstep(0.0, p_band, heat);
  vec3 orange = mix(c1, c0, 0.42 + brick * 0.24 + 0.13 * grain);
  vec3 hot = mix(c1 * 0.26, orange, intensity) * speck;
  float crown = smoothstep(0.12, 0.24, -q.y + (grain - 0.5) * 0.24);
  hot = mix(hot, c2, intensity * max(0.40 * shoulder + 0.16 * lip, crown * p_tinted * 0.82));
  float edge = max(d, -heat * 1.92);
  return vec4(inked(hot, edge * 5.0), fillw(edge, 0.065));
}`,
});
