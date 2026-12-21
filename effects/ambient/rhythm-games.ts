import { defineEffect, ease, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { laneBar, laneNotes } from '../../shapes/ambient-lanes.ts';

type Param =
  | 'laneCount' | 'noteSpeed' | 'laneGap' | 'laneWidth' | 'notes' | 'length' | 'noteSize' | 'hitFlash' | 'guide';

/** One loop. 2 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 2;
const RELEASE = 0.5;
/** The track runs this far below the judgment line, in units, so the receptors and their light have room. */
const BELOW = 0.5;

/**
 * A rhythm-game note highway: lanes of notes slide down toward a glowing judgment line. Each lane is one shape that draws
 * its own notes from a repeating pattern, so every note sits exactly where the sparks and the colour shift expect it.
 * A lane turns from its resting colour toward the hot one as its next note nears the line, and flashes as one lands.
 * `calm` is the reduced-motion version: the notes crawl at half the pace and nothing is flung off the line.
 */
function highway(fx: Fx<Param>, calm: boolean): void {
  const {
    laneCount, noteSpeed, laneGap, laneWidth, notes, length: L, noteSize, hitFlash: hot, guide,
  } = fx.p as Record<Param, number>;
  const n = Math.round(laneCount);
  const cells = calm ? Math.max(2, Math.round(noteSpeed / 2)) : Math.round(noteSpeed);
  const fill = Math.round(notes);
  const hw = laneWidth / 2;
  const pitch = laneWidth + laneGap;
  const width = n * pitch - laneGap;
  const shift = fx.rand.int(7);
  const hh = (L + BELOW) / 2;
  const yc = (L - BELOW) / 2;
  const x = (i: number): number => (i - (n - 1) / 2) * pitch;
  // The same pattern the shape draws: a note sits in cell c of lane i when this is true.
  const has = (i: number, c: number): boolean => ((((c % cells) + cells) % cells) * 5 + i * 3 + shift) % 7 < fill;
  const closeIn = { size: (e: number): number => 1 - ease.in(e) };

  // The rails between the lanes, lying on the floor just above the lane surface to avoid z-fighting.
  for (let j = 0; j <= n; j += 1) {
    const rx = (j - n / 2) * pitch;
    fx.shape(laneBar, {
      name: 'rails', space: 'ground', pos: [rx, yc, 0.03], size: [0.15, hh], color: 'primary', color2: 'secondary', glow: 0,
      p: { core: 0.3, round: 1 }, close: closeIn,
    });
  }

  // The judgment line raised slightly above the rails at the front edge of the highway.
  fx.shape(laneBar, {
    name: 'line', space: 'ground', pos: [0, 0, 0.06], size: [width / 2 + 0.2 + 0.2, 0.23], color: 'primary', color2: 'core', glow: 0,
    alpha: (u) => 0.85 + 0.15 * pulse(cells)(u), p: { core: 0.5, round: 1 }, close: closeIn,
  });

  // The lanes: notes, guide and receptor, stretched out along the floor away from the judgment line.
  for (let i = 0; i < n; i += 1) {
    fx.shape(laneNotes, {
      name: 'lanes', space: 'ground', pos: [x(i), yc, 0], size: [hw + 0.1, hh], color: 'secondary', color2: 'accent', color3: 'core', glow: 0.7,
      p: {
        lane: i, cells, shift, fill, qw: hw + 0.1, qh: hh, line: -yc, view: L, hw, noteW: hw * 0.8, noteH: 0.26 * noteSize, guide, hit: Math.min(1, 0.3 + hot),
      },
      close: closeIn,
    });
  }

  // Sparks thrown up from the receptor as each note lands: the same notes, at the moment each one meets the line.
  const sparks = Math.round(6 * hot);
  if (sparks >= 1 && !calm) {
    const flat = fx.look.solid > 0;
    for (let i = 0; i < n; i += 1) {
      for (let c = 0; c < cells; c += 1) {
        if (has(i, c)) {
          fx.sprites({
            name: 'sparks', sprite: 'spark', at: (PERIOD * c) / cells, count: sparks * fx.intensity, emit: 0.03, life: [0.2, 0.42],
            from: { shape: 'box', w: hw * 1.2, h: 0.04, at: [x(i), 0.05] },
            depthOffset: (p) => (p.r[3] - 0.5) * hw * 1.4,
            dir: Math.PI / 2, spread: 1.3, speed: [1.6, 3.6], gravity: 7,
            drag: 0.6, size: [0.05, 0.09], aspect: [2, 3.2], sizeOver: flat ? keys([0, 1], [0.6, 1], [1, 0]) : ramp(1, 0.2),
            alphaOver: flat ? undefined : (u) => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 1,
          });
        }
      }
    }
  }

  // The line's light, a little brighter on every beat of the pattern.
  fx.light({
    name: 'light', space: 'ground', pos: [0, 0.2], color: 'primary', radius: width * 0.55 + 1, intensity: (u) => 0.5 + 0.3 * hot * pulse(cells)(u),
  });
  fx.sound('sweep', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.rhythm-games',
  title: 'Rhythm lanes',
  category: 'ambient',
  objects: ['rails'],
  kind: 'pathpulse',
  use: 'The backdrop of a rhythm game: lanes of notes stream toward a glowing judgment line. Play it at the middle of the line and stop it when the song ends.',
  find: {
    en: ['rhythm game', 'note highway', 'lanes', 'falling notes', 'music game', 'beat lanes', 'judgment line', 'lane rush', 'dance game'],
    zh: ['节奏游戏', '音符轨道', '下落音符', '判定线', '音乐游戏'],
  },
  events: ['combo'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.4,
  extent: 2.8,
  // The track stands on its line and reaches up: its square sits above the origin.
  center: [0, 2.25],
  // Six wide lanes with the widest gaps are 10.8 units across, and the longest track climbs 7.5 units above its line.
  extentMax: 5.8,
  source: 'rhythm-games/lane-rush',
  params: {
    laneCount: { default: 4, min: 2, max: 6, about: 'How many lanes the track has. Rounded to a whole number.' },
    noteSpeed: { default: 6, min: 3, max: 8, about: 'How many note spaces slide past the line every two seconds: low is a slow song, high a rush. Rounded to a whole number so the loop has no jump.' },
    laneGap: { default: 0.2, min: 0, max: 0.6, about: 'Space between the lanes, in units; 0 puts them edge to edge.' },
    laneWidth: { default: 0.9, min: 0.5, max: 1.3, about: 'Width of one lane, and of its notes, in units.' },
    notes: { default: 3, min: 1, max: 6, about: 'How many of every seven note spaces in a lane hold a note: few is a sparse line, many is a wall of notes. Rounded to a whole number.' },
    length: { default: 5, min: 3, max: 7.5, about: 'Height of the track above the judgment line, in units: how far ahead the player sees the notes coming.' },
    noteSize: { default: 1, min: 0.5, max: 1.5, about: 'How tall each note is, as a share of the usual height.' },
    hitFlash: { default: 1, min: 0, max: 1.5, about: 'How hard the line flashes and how many sparks fly up when a note lands; 0 for none.' },
    guide: { default: 0.025, min: 0, max: 0.08, about: 'Half-width of the thin guide line down the middle of each lane, in units; 0 for none.' },
  },
  variants: {
    mania: {
      about: 'A fast six-lane chart: narrow lanes packed with notes rushing past the line.',
      params: { laneCount: 6, noteSpeed: 8, notes: 5, laneWidth: 0.6, laneGap: 0.05, noteSize: 0.8 },
    },
    chill: {
      about: 'A slow, sparse three-lane track with wide gaps and big soft notes.',
      params: { laneCount: 3, noteSpeed: 3, notes: 2, laneGap: 0.5, noteSize: 1.4, hitFlash: 0.6 },
    },
    sunset: {
      about: 'Warm lanes of amber and rose with gold notes and a hot line.',
      colors: { primary: '#ff8a3c', secondary: '#5a1038', accent: '#ffe14a', core: '#fff4dc' },
    },
    stage: {
      about: 'A tall stage track in cool violet, with a long view ahead, bright guide lines and a heavy flash on every hit.',
      colors: ['#b56bff', '#ff6bd6', '#6bf3ff'], params: { length: 7, guide: 0.06, hitFlash: 1.5, laneCount: 5 },
    },
    gongBeat: {
      about: 'Two broad golden lanes in warm temple reds where one huge note at a time scrolls in and lands with a heavy flash, marking each gong strike.',
      colors: { primary: '#ffb347', secondary: '#c0392b', accent: '#ff6b2b', core: '#ffd166' },
      params: { laneCount: 2, noteSpeed: 3, notes: 1, laneWidth: 1.3, laneGap: 0.45, noteSize: 1.5, hitFlash: 1.5, guide: 0 },
    },
  },
  build(fx) {
    highway(fx, false);
  },
  reduced(fx) {
    highway(fx, true);
  },
});
