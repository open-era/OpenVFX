import { bump, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { paneFrame } from '../../shapes/tech-windows.ts';

type Params =
  | 'laneCount' | 'raceSpeed' | 'fallTime' | 'beadSize' | 'lensSize' | 'trailLength' | 'trailWidth'
  | 'paneWidth' | 'paneHeight' | 'splash' | 'mist' | 'bend';

/** Seconds the whole effect lasts: the slowest bead, then its trail drying. */
const DURATION = 2.7;
/** Seconds the racing bead starts after the first one. */
const HEAD_START = 0.12;
/** Seconds a trail takes to dry once its bead is gone. */
const DRY = 0.5;
/** Where, along a bead's route, it leaves the pane and turns along the sill. */
const TURN = 0.8;
/** Beads speed up as they run: progress is time to this power. */
const PACE = 1.3;
/** Units from the pane's top and bottom edge to the start of the route and the turn. */
const TOP_GAP = 0.14;
const SILL_RISE = 0.45;
const SILL_DROP = 0.3;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

interface Bead {
  kind: 'racer' | 'victim' | 'runner';
  x: number;
  t0: number;
  d: number;
  phase: number;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lanes = Math.round(fx.p.laneCount);
  const pw = fx.p.paneWidth / 2;
  const ph = fx.p.paneHeight / 2;
  const F = fx.p.fallTime;
  const r = fx.p.raceSpeed;
  const r0 = fx.p.beadSize;
  const L = fx.p.trailLength;
  const yTop = ph - TOP_GAP;
  const yTurn = -ph + SILL_RISE;
  const laneX = (i: number): number => -pw + (2 * pw * (i + 0.5)) / lanes;

  // The racer starts a beat after the first bead and runs faster, so it draws level with it and swallows it. The
  // two share the same progress at that moment whatever the pace curve is: it happens at tc seconds.
  const tc = (HEAD_START * r) / (r - 1);
  const beads: Bead[] = [
    { kind: 'racer', x: laneX(0), t0: HEAD_START, d: F / r, phase: 0 },
    { kind: 'victim', x: laneX(1), t0: 0, d: F, phase: 1.7 },
  ];
  for (let i = 2; i < lanes; i += 1) {
    beads.push({ kind: 'runner', x: laneX(i), t0: 0.04 + 0.16 * fx.rand.next(), d: F * (0.85 + 0.4 * fx.rand.next()), phase: 6 * fx.rand.next() });
  }
  const victim = beads[1] as Bead;
  const racer = beads[0] as Bead;
  const prog = (b: Bead, t: number): number => clamp01((t - b.t0) / b.d) ** PACE;
  const fMerge = prog(victim, tc);
  const swerve = Math.min(0.1, fMerge * 0.7);
  const xMerge = laneX(1);
  const bendTarget = xMerge + (-pw - 0.06 - xMerge) * fx.p.bend;
  const tEnd = (b: Bead): number => (b.kind === 'victim' ? tc : b.t0 + b.d);

  const yAt = (f: number): number => (f <= TURN ? yTop + (yTurn - yTop) * (f / TURN) : yTurn - SILL_DROP * ease.out((f - TURN) / (1 - TURN)));
  const xAt = (b: Bead, f: number): number => {
    if (b.kind === 'racer') {
      if (f < fMerge - swerve) return b.x + 0.02 * Math.sin(f * 9 + b.phase);
      const x = f < fMerge ? b.x + (xMerge - b.x) * ease.smooth((f - (fMerge - swerve)) / swerve) : xMerge;
      const q = f > TURN ? ease.in((f - TURN) / (1 - TURN)) : 0;
      return x + (bendTarget - xMerge) * q;
    }
    return b.x + 0.025 * Math.sin(f * 9 + b.phase);
  };
  const routeOf = (b: Bead) => (f: number): [number, number] => [xAt(b, f), yAt(f)];
  const where = (b: Bead, t: number): [number, number] => routeOf(b)(prog(b, b.kind === 'victim' ? Math.min(t, tc) : t));
  /** 1 while the bead stands, growing in at its start and shrinking away where it ends or is swallowed. */
  const stand = (b: Bead, t: number): number => {
    const grow = ease.out(clamp01((t - b.t0) / 0.08));
    if (b.kind === 'victim') return grow * (1 - ease.in(clamp01((t - tc) / 0.12)));
    const bigger = b.kind === 'racer' ? 1 + 0.4 * ease.outBack(clamp01((t - tc) / 0.14)) : 1;
    return grow * bigger * (1 - ease.in(clamp01((t - tEnd(b)) / 0.3)));
  };

  // ---- The pane: a frame line and a sheen that slides over the glass.
  const S = Math.max(pw, ph) + 0.3;
  // The frame stays until the last bead has gone and its trail has dried.
  const tLast = Math.max(...beads.map(tEnd)) + DRY * 0.6;
  fx.shape(paneFrame, {
    name: 'pane', size: S, color: 'secondary', color2: 'accent', glow: 0.6,
    alpha: keys([0, 1], [Math.max(0.1, (tLast + 0.1) / DURATION), 1], [Math.min(1, (tLast + 0.25) / DURATION), 0]),
    p: {
      halfW: pw / S, halfH: ph / S, round: 0.14 / S, width: (u) => (0.07 / S) * keys([0, 0], [0.04, 1], [tLast / DURATION, 1], [Math.min(1, (tLast + 0.25) / DURATION), 0])(u),
      sheen: soft ? 1 : 0, sweep: (u) => clamp01((u * DURATION) / tLast),
    },
  });

  // ---- Fine droplets that gather on the glass before the race.
  if (!calm) {
    fx.sprites({
      name: 'mist', sprite: 'mote', count: fx.p.mist * k, emit: 1, life: [0.4, 0.9], from: { shape: 'box', w: pw * 1.8, h: ph * 1.8 },
      speed: 0, size: [0.035, 0.07], sizeOver: bump(0.35), ...(soft ? { alphaOver: bump(0.4) } : {}), color: ['secondary', 'primary'], glow: 0.6,
    });
  }

  // ---- The wet trails, then the lenses and the beads. One of each per bead.
  for (const b of beads) {
    const route = routeOf(b);
    const frac = (u: number): number => prog(b, b.kind === 'victim' ? Math.min(u * DURATION, tc) : u * DURATION);
    const dry = (u: number): number => clamp01((u * DURATION - tEnd(b)) / DRY);
    const heavy = (u: number): number => (b.kind === 'racer' ? 1 + 0.6 * ease.smooth(clamp01((u * DURATION - tc) / 0.15)) : 1);
    fx.ribbon({
      name: 'trails', path: (s) => route(s), head: frac, tail: (u) => Math.max(0, frac(u) - L * (1 - dry(u))), segments: 24,
      width: (u) => 2 * r0 * 0.9 * fx.p.trailWidth * heavy(u) * ease.out(clamp01((u * DURATION - b.t0) / 0.08)),
      color: b.kind === 'runner' ? ['secondary', 'primary', 'core'] : ['secondary', 'accent', 'core'], glow: 0.7,
    });
  }
  for (const b of beads) {
    const lensR = r0 * fx.p.lensSize;
    const pos = (u: number): [number, number] => where(b, u * DURATION);
    const size = (u: number): number => stand(b, u * DURATION);
    if (flat) {
      fx.shape(solidRing, {
        name: 'lens', pos, size: (u) => (lensR * size(u)) / 0.55, color: 'accent', color2: 'core', glow: 0,
        p: { radius: 0.55, width: 0.24 },
      });
    } else {
      fx.shape(ring, {
        name: 'lens', pos, size: (u) => (lensR * size(u)) / 0.55, color: 'accent', color2: 'core', glow: 0.8, alpha: 0.75,
        p: { radius: 0.55, width: 0.12 },
      });
    }
    fx.shape(disc, {
      name: 'beads', pos, size: (u) => (r0 * size(u)) / 0.6, color: 'primary', color2: 'core', glow: 0.8,
      p: { radius: 0.6 },
    });
  }

  // ---- The racer drinks the first bead: a ring runs out and drops fly up and fall.
  const [mx, my] = where(racer, tc);
  if (flat) {
    fx.shape(solidRing, {
      name: 'swallow', at: tc, dur: 0.3, pos: [mx, my], size: 0.5, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.15, 0.68, ease.outCubic), width: ramp(0.2, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'swallow', at: tc, dur: 0.3, pos: [mx, my], size: 0.5, color: 'accent', color2: 'core', glow: 0.9, alpha: ramp(0.9, 0, ease.out),
      p: { radius: ramp(0.15, 0.68, ease.outCubic), width: ramp(0.18, 0.04, ease.outCubic) },
    });
  }
  fx.sprites({
    name: 'swallow', at: tc, sprite: 'mote', count: fx.p.splash * k, life: [0.3, 0.6], from: { shape: 'point', at: [mx, my] },
    speed: [0.8, 2.2], gravity: 5, drag: 2, size: [0.05, 0.09], sizeOver: ramp(1, 0.2), color: ['core', 'accent'], glow: 1,
  });

  fx.sound('rain', { volume: 0.35 });
  fx.sound('pop', { at: tc, volume: 0.45, pitch: 1.5 });
}

export default defineEffect({
  id: 'tech.windows',
  title: 'Drop race on a window',
  category: 'tech',
  kind: 'drops',
  objects: ['pane'],
  use: 'Rain beads race down a window pane: the faster one catches its neighbour and drinks it, then its bright trail bends round the sill; play it over a window or a screen.',
  find: {
    en: ['rain on window', 'raindrops on glass', 'window pane', 'drop race', 'water beads', 'wet glass', 'droplets running down', 'condensation'],
    zh: ['窗户雨滴', '玻璃水珠', '雨滴赛跑', '窗上雨水', '水滴滑落', '雨窗'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.9,
  source: 'windows/drop-race-lanes',
  params: {
    laneCount: { default: 3, min: 2, max: 5, about: 'Lanes with a bead in each, from 2 up to 5; the first two race and the others just run down. Rounded to a whole number.' },
    raceSpeed: { default: 1.8, min: 1.3, max: 2.6, about: 'How much faster the racing bead runs than the one it catches; 1.3 is a narrow win late on, 2.6 an early one.' },
    fallTime: { default: 1.2, min: 0.8, max: 1.5, about: 'Seconds the slowest bead takes to run the whole pane.' },
    beadSize: { default: 0.12, min: 0.07, max: 0.16, about: 'Radius of a bead, in units.' },
    lensSize: { default: 1.9, min: 1.3, max: 2.4, about: 'How far the bright lens ring round each bead reaches, as a multiple of the bead\'s own radius.' },
    trailLength: { default: 0.35, min: 0.1, max: 0.6, about: 'How much of the way down stays wet behind a bead, as a share of the pane; 0.6 is a long streak.' },
    trailWidth: { default: 1, min: 0.5, max: 1.6, about: 'Width of the wet trails; 1.6 is over half as wide again.' },
    paneWidth: { default: 1.6, min: 1.2, max: 2.4, about: 'Width of the window pane, in units.' },
    paneHeight: { default: 2.6, min: 2, max: 3.2, about: 'Height of the window pane, in units.' },
    splash: { default: 8, min: 0, max: 18, about: 'Drops flung up when the racing bead drinks the other; 0 for none.' },
    mist: { default: 8, min: 0, max: 30, about: 'Fine droplets that gather on the glass at the start; 0 for none.' },
    bend: { default: 1, min: 0, max: 1.5, about: 'How far the racing bead\'s trail bends sideways along the sill after the race, as a share of the way to the frame; 0 runs straight down.' },
  },
  variants: {
    storm: {
      about: 'Five fast lanes with long, wide trails and a big splash, for a heavy downpour against the glass.',
      params: { laneCount: 5, raceSpeed: 2.4, fallTime: 0.8, trailLength: 0.55, trailWidth: 1.4, splash: 14, mist: 22 }, colors: ['#8fb8ff', '#3b5bd6', '#e8f0ff'],
    },
    drizzle: {
      about: 'Two small, slow beads on a quiet pane with a short fine trail, for a gentle drizzle or a cosy evening.',
      params: { laneCount: 2, raceSpeed: 1.4, fallTime: 1.5, beadSize: 0.08, trailLength: 0.18, trailWidth: 0.6, splash: 3, mist: 6 }, speed: 0.8, volume: 0.6,
    },
    acid: {
      about: 'Glowing green beads with large lenses and a wide splash, for a toxic or alien rain.',
      colors: ['#7dff3a', '#1fa84a', '#f0ffb8'], params: { lensSize: 2.3, beadSize: 0.15, splash: 16 },
    },
    bare: {
      about: 'The two racing beads and their trails only, with no pane, mist or splash, to lay over a window the game already draws.',
      parts: { pane: { off: true }, mist: { off: true } }, params: { splash: 0 },
    },
    tall: {
      about: 'A tall narrow pane such as a bus window, where a long run lets the race play out.',
      params: { paneWidth: 1.2, paneHeight: 3.2, fallTime: 1.5, bend: 0.5 },
    },
    rainbow: {
      about: 'Rainbow-tinted condensation droplets and prismatic trails sliding down a misty glass pane.',
      colors: ['#3df58b', '#7c5cff', '#ff4fa8', '#ffe44d'],
      glow: 1.15,
      params: { laneCount: 5, raceSpeed: 1.6, fallTime: 1.4, beadSize: 0.1, lensSize: 2.3, trailLength: 0.45, trailWidth: 1.05, mist: 30, splash: 10, bend: 0.7 },
      parts: {
        pane: { colors: ['#7ecbff', '#d98aff'] },
        mist: { colors: ['#4df5ff', '#ff7ae2'] },
        trails: { colors: ['#3df58b', '#7c5cff', '#ff4fa8', '#ffe44d'] },
        beads: { colors: ['#33e6ff', '#fff0a6'] },
        lens: { colors: ['#ff5299', '#ffe852'] },
        swallow: { colors: ['#52ff9a', '#ffe45e'] },
      },
    },
    brass: {
      about: 'Clear cool water drops and wet trails sliding straight down a warm burnished brass surface.',
      colors: ['#a8dbff', '#d49a38', '#ffe48c', '#f2faff'],
      params: { laneCount: 3, raceSpeed: 1.7, fallTime: 1.35, beadSize: 0.1, lensSize: 1.5, trailLength: 0.42, trailWidth: 0.75, mist: 14, splash: 5, bend: 0 },
      parts: {
        pane: { colors: ['#d49a38', '#ffe48c'], glow: 1.25, brightness: 1.15 },
        beads: { colors: ['#a8dbff', '#f5fbff'] },
        lens: { colors: ['#d6eeff', '#ffffff'] },
        trails: { colors: ['#86c2f0', '#6498c4', '#b0dcff', '#eef8ff'] },
        mist: { colors: ['#b8e0fa', '#e5c175'] },
        swallow: { colors: ['#bce4ff', '#ffffff'] },
      },
    },
    clearingFog: {
      about: 'Cool mist clears from a window to reveal water drops slipping down the glass.',
      colors: ['#85c8e6', '#5885a3', '#adddf2', '#f2fcff'], speed: 0.82, glow: 0.35, volume: 0.25, density: 3,
      params: { laneCount: 5, raceSpeed: 1.35, fallTime: 1.5, beadSize: 0.08, lensSize: 1.35, trailLength: 0.18, trailWidth: 0.55, paneWidth: 1.3, paneHeight: 2, mist: 30, splash: 0, bend: 0 },
      parts: {
        mist: { colors: ['#b3c8d1', '#dcedf4'], size: 10, brightness: 0.52, glow: 0.1 },
        lens: { brightness: 0.48, glow: 0.12 },
        pane: { brightness: 0.65 },
        trails: { brightness: 0.55 },
        swallow: { off: true },
      },
    },
    mergingStripes: {
      about: 'Three stripes race downwards as the left stripe cuts across to join the middle one in a wider band.',
      colors: ['#ff833b', '#597aff', '#18d9e8', '#f4fcff'], glow: 0.18, volume: 0,
      params: { laneCount: 3, raceSpeed: 1.3, fallTime: 1.28, beadSize: 0.1, trailWidth: 1.35, trailLength: 0.6, paneWidth: 1.35, paneHeight: 3.2, bend: 0 },
      parts: { pane: { off: true }, mist: { off: true }, beads: { off: true }, lens: { off: true }, swallow: { off: true } },
    },
    wetFeathers: {
      about: 'Rain beads slide in slanting rows and slip off the tips like drops rolling down wet iridescent feather barbs.',
      colors: ['#74f6ff', '#1b6a6e', '#b06bff', '#f6ffff'],
      params: { laneCount: 5, raceSpeed: 1.35, fallTime: 1.45, beadSize: 0.09, lensSize: 1.3, trailLength: 0.6, trailWidth: 0.5, paneWidth: 1.5, paneHeight: 2.8, splash: 6, mist: 12, bend: 1.5 },
      parts: {
        pane: { off: true },
        trails: { rotation: 0.42 },
        beads: { rotation: 0.42 },
        lens: { rotation: 0.42, size: 0.8, opacity: 0.65 },
        swallow: { rotation: 0.42 },
        mist: { rotation: 0.42, opacity: 0.8 },
      },
    },
    bottleGlass: {
      about: 'Bright glinting drops roll slowly straight down a tall narrow green glass bottle.',
      colors: ['#7fe3ad', '#1d6b46', '#e6fff2', '#ffffff'], glow: 1.35,
      params: { laneCount: 4, raceSpeed: 1.35, fallTime: 1.5, beadSize: 0.1, lensSize: 2.4, trailLength: 0.45, trailWidth: 0.75, paneWidth: 1.2, paneHeight: 3.2, splash: 6, mist: 12, bend: 0 },
      parts: {
        pane: { colors: ['#2f8259', '#b7f5d3'], glow: 1, brightness: 1.15 },
        beads: { colors: ['#d8ffe8', '#ffffff'], glow: 1.3 },
        lens: { colors: ['#f0fff8', '#ffffff'], size: 1.05, opacity: 0.9, glow: 1.3 },
        trails: { colors: ['#7fe3ad', '#3f9a68', '#c4ffe0', '#f4fffa'], opacity: 0.85 },
        mist: { colors: ['#b9f2d2', '#e8fff4'] },
        swallow: { colors: ['#d4ffe8', '#ffffff'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
