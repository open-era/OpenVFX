import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { zigzagNote } from '../../shapes/ambient-zigzag-note.ts';
import { zigzagNoteShadow } from '../../shapes/ambient-zigzag-note-depth.ts';

type Knob = 'size' | 'drop' | 'sway' | 'cycles' | 'bank' | 'curl' | 'lines' | 'fold';
const duration = 2.8;
// The note hangs above a floor through the effect's origin: at normal gravity the default fall drops from 3.3 down
// to the floor at y = 0. Lifting the old centred path by half that height puts the floor at the bottom of the
// effect; the effect's centre rises with it, so the 2D projection stays exactly where it was.
const FLOOR = 1.65;

function flutter(fx: Fx<Knob>, quiet: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const hand = fx.rand.sign();
  const drift = fx.rand.range(0.94, 1.06);
  const omega = 2 * Math.PI * p.cycles * drift * (quiet ? 0.48 : 1);
  const phase = (u: number) => omega * u;
  const lean = (u: number) => hand * Math.cos(phase(u) + 0.34);
  const open = keys([0, 0], [0.075, 1], [0.81, 1], [0.96, 0]);
  const width = (u: number) => p.size * k * open(u);
  const depth = (u: number) => width(u) * (1.05 + (quiet ? 0.035 : 0.22) * Math.cos(phase(u) * 2 - 0.6));
  const turn = (u: number) => -p.bank * lean(u) * (quiet ? 0.18 : 1);
  const bow = (u: number) => p.curl * Math.sin(phase(u) + 0.8) * (quiet ? 0.25 : 1);
  const travel = quiet ? 0.32 : 1;
  const aloft = FLOOR + (quiet ? 0.16 : 0.5) * p.drop * k;
  const pos = (u: number): [number, number] => {
    // Rounded turns, straighter crossings. The sheet loses height fastest mid-glide.
    const glide = Math.asin(0.95 * Math.sin(phase(u))) / Math.asin(0.95);
    const descent = u + 0.38 * Math.sin(2 * phase(u)) / (2 * omega);
    const t = u * duration;
    const push = 0.085 * (t - 0.085 * (1 - Math.exp(-t / 0.085)));
    const x = hand * p.sway * glide * k * travel + fx.look.wind * push;
    let y = aloft - p.drop * k * travel * descent * fx.look.gravity + fx.look.lift * push;
    // The scene floor lies through the effect origin; the game's own floor, when given, replaces it.
    const floor = fx.look.floor;
    const ground = floor ? floor.y : 0;
    if (y < ground) {
      const over = ground - y;
      y = ground + (floor ? floor.bounce : 0.42) * over * Math.exp(-4 * over);
    }
    return [x, y];
  };
  // How high the note hangs above the floor, as a share of its release height (1 at the top, 0 settled on the floor).
  const high = (u: number) => clamp01(pos(u)[1] / Math.max(1e-4, aloft));
  // The floor shadow tracks the note's glide: a little further across the floor with the turn, and closing under the
  // sheet as it comes down. It grows broader and fainter while the note is high, and tight and dark near the floor.
  const shadowAt = (u: number): [number, number] => [
    pos(u)[0],
    (quiet ? 0.03 : 0.14) * high(u) * Math.sin(phase(u) + 1.1),
  ];
  const shadowW = (u: number) => width(u) * (1.05 + 0.37 * high(u));
  const shadowD = (u: number) => depth(u) * (0.52 + 0.21 * high(u));
  const sheet = { dur: duration, pos, size: [width, depth] as const, rot: turn, glow: 0 };
  const surface = { bow, fold: p.fold, lines: Math.round(p.lines) };
  fx.shape(zigzagNoteShadow, {
    ...sheet, name: 'shadow', space: 'ground', pos: shadowAt, size: [shadowW, shadowD] as const,
    rot: (u: number) => turn(u) * 0.3, color: 'secondary', color2: 'primary', glow: 0,
    p: { soft: (u: number) => 0.42 + 0.4 * high(u), dense: (u: number) => 0.16 + 0.78 * (1 - high(u)),
      fold: p.fold, skew: (u: number) => bow(u) * 0.8 },
  });
  fx.shape(zigzagNote, { ...sheet, name: 'paper', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...surface, layer: 0 } });
  fx.shape(zigzagNote, { ...sheet, name: 'writing', color: 'secondary', color2: 'accent', color3: 'core', p: { ...surface, layer: 1 } });
  fx.shape(zigzagNote, { ...sheet, name: 'corner', color: 'accent', color2: 'secondary', color3: 'core', p: { ...surface, layer: 2 } });
  for (let i = 0; i < 2 * p.cycles; i++) {
    const beat = (i + 0.5) / (2 * p.cycles * drift);
    if (beat < 0.88) fx.sound('whoosh', { at: duration * beat, pitch: 1.6 + 0.15 * (i % 2), volume: 0.1 * clamp01(5 * (0.95 - beat)) });
  }
}

export default defineEffect({
  id: 'ambient.zigzag-note',
  title: 'Zigzag falling paper note',
  category: 'ambient',
  use: 'Play at the midpoint of the fall when a single handwritten note slips loose and rocks from side to side.',
  find: {
    en: ['zigzag falling paper note', 'single fluttering sheet', 'loose memo drifting down', 'falling letter', 'paper swaying side to side'],
    zh: ['纸条之字形飘落', '一张纸左右摇摆', '便签飘落', '信纸落下', '纸片飘落'],
  },
  events: ['item.drop'],
  timing: 'once', duration, extent: 2.45, extentMax: 3.25, center: [0, FLOOR],
  kind: 'jolt', objects: ['paper', 'writing', 'corner'],
  params: {
    size: { default: 0.76, min: 0.5, max: 1.02, about: 'Half-width of the flexible note before it turns.' },
    drop: { default: 3.3, min: 2.1, max: 4.4, about: 'Distance the sheet falls at normal gravity.' },
    sway: { default: 1.08, min: 0.54, max: 1.5, about: 'Reach of each glide to either side.' },
    cycles: { default: 2.15, min: 1.3, max: 3, about: 'Number of left and right sweeps during the fall.' },
    bank: { default: 0.47, min: 0.16, max: 0.79, about: 'Angle in radians the leading edge tips down.' },
    curl: { default: 0.17, min: 0.045, max: 0.26, about: 'Depth of the ripple bending the page at each turn.' },
    lines: { default: 3, min: 1, max: 5, about: 'Number of handwritten lines on the note.' },
    fold: { default: 0.49, min: 0.26, max: 0.62, about: 'Size of the turned-back top corner.' },
  },
  variants: {
    slowZigzag: { about: 'A loose sheet of blank paper glides slowly down in wide zigzags.', speed: 0.55, params: { sway: 1.34, cycles: 1.75, bank: 0.33, fold: 0.29 }, parts: { writing: { off: true } } },
    stickyNote: { about: 'A small lemon sticky note flutters in tight quick turns.', speed: 1.28, colors: ['#ffda42', '#984229', '#ff893a', '#fff9a2'], params: { size: 0.59, sway: 0.65, cycles: 2.8, lines: 2, fold: 0.4 } },
    loveLetter: { about: 'A large rose letter rocks gently with a deep curl and a conspicuous folded corner.', colors: ['#ff99ad', '#812548', '#ff4054', '#fff1e0'], params: { size: 0.92, curl: 0.25, bank: 0.27, lines: 5, fold: 0.61, cycles: 1.4 } },
  },
  build(fx) { flutter(fx, false); },
  reduced(fx) { flutter(fx, true); },
});
