import { defineEffect, clamp01 } from '../../core/index.ts';
import { payoutLink } from '../../shapes/payout-link.ts';

const duration = 2.8;

export default defineEffect({
  id: 'ambient.chain-payout',
  title: 'Heavy chain unspools into coils',
  category: 'ambient',
  use: 'Place at the centre of the pile as a winch releases a length of heavy chain onto the deck.',
  find: {
    en: ['heavy chain unspools into coils', 'winch pays out chain', 'iron links pile in loops', 'anchor chain spills onto deck'],
    zh: ['沉重的铁链放出盘成一圈圈', '绞盘放链', '锚链盘绕', '锁链落在甲板上'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.25, center: [0, 0.46],
  kind: 'cord', objects: [], elemental: true,
  params: {
    radius: { default: 2.12, min: 1.65, max: 2.55, about: 'Radius of the first loop on the deck.' },
    turns: { default: 2.25, min: 1.55, max: 2.7, about: 'Number of turns the loose end makes.' },
    depth: { default: 0.62, min: 0.45, max: 0.79, about: 'Apparent depth of the coils in perspective.' },
    pitch: { default: 0.445, min: 0.34, max: 0.51, about: 'Spacing and length of the forged links.' },
    gauge: { default: 0.205, min: 0.155, max: 0.235, about: 'Thickness of the metal around each eye.' },
    feed: { default: 0.72, min: 0.55, max: 0.78, about: 'Share of the play spent paying out chain before it rests.' },
    height: { default: 2.65, min: 1.65, max: 3, about: 'Length of the hanging run above the first turn.' },
    grit: { default: 6, min: 2, max: 10, about: 'Sparks knocked loose with each clank.' },
  },
  variants: {
    shipyard: { about: 'A slow, thick anchor chain makes a broad pair of loops.', speed: 0.82, colors: ['#849da9', '#25364e', '#efdcb4'], params: { pitch: 0.49, gauge: 0.2, turns: 1.9, radius: 2.35 } },
    brass: { about: 'Fine brass links pour quickly into a compact spiral.', colors: ['#e49b36', '#79370d', '#ffefac'], params: { pitch: 0.34, radius: 1.8, feed: 0.56, depth: 0.77, grit: 3 } },
    shackles: { about: 'A short run of dark iron lands hard and scatters a shower of sparks.', colors: ['#767288', '#322847', '#d2beff'], params: { turns: 1.55, height: 1.8, depth: 0.5, grit: 10, gauge: 0.21 } },
  },
  build(fx) {
    const { radius, turns, depth, pitch, gauge, feed, height, grit } = fx.p as Record<
      'radius' | 'turns' | 'depth' | 'pitch' | 'gauge' | 'feed' | 'height' | 'grit', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const stop = Math.PI * 2 * turns;
    // Sample by arc length, not angle: even around a tight bend the links stay interlocked.
    const rail: [number, number, number][] = [[-radius, 0, 0]];
    let length = 0;
    for (let j = 1; j <= 240; j++) {
      const f = j / 240;
      const a = stop * f;
      const r = radius * (1 - 0.81 * f) * (1 + 0.035 * Math.sin(3 * a + phase) * Math.sin(Math.PI * f));
      const x = -r * Math.cos(a);
      const y = -r * depth * Math.sin(a);
      const [px, py] = rail[j - 1]!;
      length += Math.hypot(x - px, y - py);
      rail.push([x, y, length]);
    }
    function point(s: number): [number, number] {
      if (s < 0) return [-radius, -s];
      let lo = 0, hi = rail.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (rail[mid]![2] < s) lo = mid;
        else hi = mid;
      }
      const [x, y, d] = rail[lo]!;
      const [bx, by, end] = rail[hi]!;
      const t = (s - d) / (end - d);
      return [x + (bx - x) * t, y + (by - y) * t];
    }
    const count = Math.round(length / pitch);
    const step = length / count;
    const travel = (u: number) => {
      const t = clamp01(u / feed);
      // Ease the brake on the last few links without slowing the entire run.
      return (t < 0.8 ? t : 0.9 - 2.5 * (1 - t) ** 2) / 0.9;
    };
    // Neighbouring batches share a joint even on a bend. Pin unused joints
    // together at the feed mouth, then at the retreating end of the chain.
    function joint(index: number, u: number): [number, number] {
      const tip = calm ? length : (length + height) * travel(u) - height;
      const end = calm ? length * travel(u) : tip;
      const tail = Math.max(calm ? 0 : -height, length * (u - 0.81) / 0.15);
      const d = Math.min(end, Math.max(tail, tip - index * step));
      const [x, y] = point(d);
      const shudder = calm ? 0 : 0.04 * Math.sin(phase + 31 * u + d * 4) * (1 - travel(u));
      return [x + shudder, y];
    }
    const batch = 4;
    for (let base = batch * Math.floor((count - 1) / batch); base >= 0; base -= batch) {
      const start = base;
      const n = Math.min(batch, count - start);
      const centre = (u: number) => {
        const first = joint(start, u);
        const last = joint(start + n, u);
        const middle = joint(start + n / 2, u);
        return [(first[0] + last[0] + middle[0] * 2) / 4, (first[1] + last[1] + middle[1] * 2) / 4] as const;
      };
      const span = (u: number, axis: 0 | 1) => {
        const mid = centre(u);
        let reach = 0, longest = 0;
        let prev = joint(start, u);
        for (let j = 0; j <= n; j++) {
          const p = joint(start + j, u);
          reach = Math.max(reach, Math.abs(mid[axis] - p[axis]));
          longest = Math.max(longest, Math.hypot(p[0] - prev[0], p[1] - prev[1]));
          prev = p;
        }
        return reach + 0.7 * longest;
      };
      const coords: Record<string, (u: number) => number> = {};
      for (let j = 0; j <= batch; j++) {
        const index = start + Math.min(n, j);
        coords[`x${j}`] = u => (joint(index, u)[0] - centre(u)[0]) / step;
        coords[`y${j}`] = u => (joint(index, u)[1] - centre(u)[1]) / step;
      }
      fx.shape(payoutLink, {
        name: start < count * 0.38 ? 'innerCoil' : 'outerCoil', dur: duration,
        pos: u => {
          const [x, y] = centre(u);
          return [x * k, y * k];
        },
        size: [u => span(u, 0) * k, u => span(u, 1) * k],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
        p: { ...coords, gauge, sx: u => span(u, 0) / step, sy: u => span(u, 1) / step },
      });
    }
    for (let j = 0; j < 4; j++) {
      const at = duration * feed * 0.9 * (height + length * j / 4) / (length + height);
      fx.sprites({
        name: 'sparks', sprite: 'spark', at, count: Math.round(grit * fx.intensity),
        from: { shape: 'point', at: [-radius * k, 0] }, dir: 1.05, spread: 1.9,
        speed: [1.7 * k, 4.1 * k], gravity: 12 * k, drag: 1.8, life: [0.19, 0.37],
        size: [0.055 * k, 0.087 * k], aspect: [1.6, 3], sizeOver: u => 1 - u * u,
        glow: 0.6, color: ['core', 'accent', 'primary'],
      });
      fx.sound('hit', { at, pitch: 0.77 + 0.12 * (j % 2), volume: j ? 0.22 : 0.42 });
      if (!j) fx.feel({ at, shake: 0.12 });
    }
  },
});
