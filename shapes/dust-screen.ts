import { defineShape } from '../core/define.ts';

export const dustScreen = defineShape({
  name: 'dust-screen',
  about: 'Woven screen with alternating overpasses and a folded metal selvage.',
  params: { cells: 5, gauge: 0.09, neutral: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y / 0.86;
    float x = (uv.x - 0.1*y) / (0.83 - 0.065*y);
    vec2 grid = vec2(x + 0.58*y, x - 0.58*y) * p_cells;
    vec2 cell = floor(grid + 0.5);
    vec2 q = grid - cell;
    vec2 d = abs(q);
    float w = max(p_gauge, PIXEL * p_cells * 0.38);
    float over = mod(cell.x + cell.y, 2.0);
    float pick = mix(step(d.y,d.x), over, 1.0 - smoothstep(w, w*1.6, max(d.x,d.y)));
    float crosscut = mix(q.x, -q.y, pick) / w;
    float edge = max(abs(x),abs(y)) - 0.95;
    float thread = (min(d.x,d.y) - w) / p_cells;
    float rolled = abs(edge) - 0.037;
    float sd = min(max(thread,edge), rolled);
    float lit = 1.0 - smoothstep(0.04,0.95,abs(crosscut - 0.26));
    float glint = 0.5 + 0.5 * cos(3.1*grid.x + 2.7*grid.y);
    vec3 wire = mix(c1,c0,0.12 + 0.6*lit);
    wire = mix(wire,c2,lit * (0.19 + 0.47*glint));
    float hem = 1.0 - smoothstep(0.0,0.032,abs(edge + 0.01));
    vec3 rim = mix(c1,c2,hem*0.85);
    vec3 col = mix(wire,rim,1.0 - smoothstep(-0.004,0.002,rolled));
    float value = 0.28*col.r + 0.58*col.g + 0.14*col.b;
    col = mix(col,vec3(value),0.85*p_neutral);
    col *= 1.0 - 0.58 * p_neutral * (1.0 - lit);
    return vec4(inked(col,sd*2.9), fillw(sd,0.019));
  }`,
});
