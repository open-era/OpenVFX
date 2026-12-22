// Shapes for ambient.abstract-expressionism: threads of enamel paint falling from a brush.
import { defineShape } from '../core/define.ts';

/**
 * Threads of paint falling straight down from a loaded brush at the top of the quad. Each thread is a thin line that
 * falls faster and faster, swells into a bead at the bottom and pulls fresh thread from above until the bead lets go.
 * Every thread repeats `cycles` times each period, so the loop closes, and its end state is nothing at all. Widths are
 * in units. `reach` is how much of the fall the beads make (0 hangs them at the top, 1 takes them all the way down)
 * and `flip` is 1 for a fall downward, -1 upward. The threads take c0, c1 and c2 in turn.
 */
export const paintDrips = defineShape({
  name: 'paint-drips',
  about: 'Several threads of paint that fall from the top, swell into a bead at the bottom, then let go and start again.',
  params: { count: 5, cycles: 2, thread: 0.05, bead: 0.12, reach: 1, flip: 1, top: 0.85, bottom: 0.85, slot: -1, slots: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = vec2(uv.x * SIZE.x, uv.y * SIZE.y * p_flip);
  float yTop = SIZE.y * p_top;
  float yBot = -SIZE.y * p_bottom;
  float best = 9.0;
  float pick = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float rem = fi - p_slots * floor((fi + 0.25) / p_slots);
    float inSlot = p_slot < 0.0 ? 1.0 : step(abs(rem - p_slot), 0.25);
    float on = step(fi + 0.5, p_count) * inSlot;
    float h = hash21(vec2(fi, 5.0));
    float cell = 2.0 * SIZE.x * 0.86 / max(p_count, 1.0);
    float xi = (-SIZE.x * 0.86) + cell * (fi + 0.5) + (h - 0.5) * cell * 0.3;
    float ph = fract(U * p_cycles + fi * 0.382 + h * 0.2);
    float fall = clamp(ph / 0.55, 0.0, 1.0);
    float yHead = mix(yTop, yBot, fall * fall * p_reach);
    float cut = smoothstep(0.5, 0.95, ph);
    float yTail = mix(yTop, yHead, cut);
    float thin = 1.0 - 0.45 * smoothstep(0.25, 0.55, ph);
    float rb = p_bead * (0.55 + 0.45 * smoothstep(0.5, 0.8, ph)) * (1.0 - smoothstep(0.82, 1.0, ph));
    float line = max(abs(P.x - xi) - p_thread * thin, max(P.y - yTail, yHead - P.y));
    line = mix(line, 9.0, step(yTail - yHead, 0.0005) * 0.0 + step(0.995, ph));
    float bead = length(P - vec2(xi, yHead)) - rb;
    float di = min(line, bead) + (1.0 - on) * 9.0;
    pick = mix(pick, mod(fi, 3.0), step(di, best));
    best = min(best, di);
  }
  vec3 col = pick < 0.5 ? c0 : (pick < 1.5 ? c1 : c2);
  float d = best / max(SIZE.x, SIZE.y);
  return vec4(inked(col, d), fillw(d, 0.05));
}`,
});
