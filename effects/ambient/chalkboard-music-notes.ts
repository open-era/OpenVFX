import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { chalkBoard, chalkNote, chalkStaff } from '../../shapes/ambient-chalkboard-music-notes.ts';

const DURATION = 2.7;
const BOARD_HALF = 2.02;
const WRITE_START = 0.16;

const params = {
  boardSize: { default: 1, min: 0.78, max: 1.3, about: 'Scale of the chalkboard and everything written on it.' },
  count: { default: 4, min: 2, max: 6, about: 'Number of musical notes written across the staff.' },
  writeTime: { default: 1, min: 0.45, max: 1.6, about: 'Seconds taken to rule the staff, draw the clef and write the notes.' },
  noteSize: { default: 0.4, min: 0.26, max: 0.46, about: 'Size of each chalk note before fitting it between its neighbours.' },
  staffGap: { default: 0.16, min: 0.11, max: 0.2, about: 'Spacing between the five ruled staff lines.' },
  wobble: { default: 0.03, min: 0, max: 0.08, about: 'Hand-drawn waver of the chalk lines; 0 for a ruler-straight staff.' },
  chalkGrain: { default: 0.55, min: 0, max: 1, about: 'Roughness and break of the chalk and its dust; 0 for a clean solid line.' },
  dust: { default: 14, min: 3, max: 30, about: 'Chalk dust specks knocked loose from the notes as they are written.' },
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// Control points of the chalk clef: a curling stroke from the lower hook, through the belly and up the top loop.
const CLEF: readonly (readonly [number, number])[] = [
  [0.02, -1.02], [-0.30, -0.96], [-0.44, -0.72], [-0.34, -0.44], [-0.04, -0.20],
  [0.32, -0.08], [0.52, 0.20], [0.42, 0.56], [0.12, 0.80], [-0.24, 0.80],
  [-0.44, 0.54], [-0.36, 0.20], [-0.08, -0.12], [0.22, -0.46], [0.30, -0.84],
  [0.10, -1.06], [-0.22, -1.02], [-0.40, -0.78],
];

function clefAt(s: number): [number, number] {
  const t = clamp01(s) * (CLEF.length - 1);
  const i = Math.min(CLEF.length - 2, Math.floor(t));
  const v = t - i;
  const p0 = CLEF[Math.max(0, i - 1)]!;
  const p1 = CLEF[i]!;
  const p2 = CLEF[i + 1]!;
  const p3 = CLEF[Math.min(CLEF.length - 1, i + 2)]!;
  const axis = (j: 0 | 1) =>
    p1[j] + v * (p2[j] - p0[j] + v * (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j] + v * (3 * (p1[j] - p2[j]) + p3[j] - p0[j]))) / 2;
  return [axis(0), axis(1)];
}

/** Shared builder for the full-motion play and its calm reduced-motion version. */
function write(fx: Fx<keyof typeof params>, calm: boolean): void {
  const { boardSize, count, writeTime, noteSize, staffGap, wobble, chalkGrain, dust } =
    fx.p as Record<keyof typeof params, number>;
  const D = fx.duration;
  const k = fx.intensity ** 0.12;
  const bs = boardSize * k;
  const n = Math.max(2, Math.round(count));

  // The board, staff, clef and notes hold on the board. At the end soft themes fade them together, while flat themes
  // shrink the whole board and its notation toward the centre so nothing is left floating outside the slate.
  const flat = fx.look.solid > 0;
  const exitStart = Math.min(D - 0.5, Math.max(D * 0.68, WRITE_START + writeTime + 0.34));
  const exitU = exitStart / D;
  const life = flat ? keys([0, 0], [0.05, 1]) : keys([0, 0], [0.05, 1], [exitU, 1], [1, 0]);
  const exitT = (t: number) => 1 - smooth((t - exitStart) / (D - exitStart));
  const scaleAt = (u: number) => (flat ? exitT(u * D) : 1);

  const boardHalf = BOARD_HALF * bs;
  const staffHalfW = 1.46 * bs;
  const staffH = bs * (2 * staffGap + 0.12);
  const gapUnits = staffGap * bs;
  const staffRate = 2 * staffGap + 0.12;

  // 1. The framed slate board (object part).
  fx.shape(chalkBoard, {
    name: 'board', dur: D, size: (u: number) => boardHalf * scaleAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: life, glow: 0,
    p: {
      halfW: 0.86, halfH: 0.53, frame: 0.066, corner: 0.05,
      pigment: fx.recoloured('board') ? 0.82 : 0.24, grain: chalkGrain,
    },
  });

  // 2. Five chalk staff lines ruled across the slate from the left.
  const staffEnd = WRITE_START + 0.56 * writeTime;
  fx.shape(chalkStaff, {
    name: 'staff', dur: D, size: [(u: number) => staffHalfW * scaleAt(u), (u: number) => staffH * scaleAt(u)],
    color: 'primary', color2: 'core', color3: 'secondary', alpha: life, glow: 0.06,
    p: {
      span: 0.94,
      gap: staffGap / staffRate,
      stroke: 0.035 / staffRate,
      progress: (u: number) => calm ? 1 : ease.smooth(clamp01((u * D - WRITE_START) / Math.max(0.12, staffEnd - WRITE_START))),
      wobble: (wobble * 0.85) / staffRate,
      grain: chalkGrain,
    },
  });

  // 3. The clef, drawn as a curling chalk stroke along the left of the staff.
  const clefUnit = staffGap * 3.3 * bs;
  const clefX = -staffHalfW * 0.94 + 0.30 * bs;
  const clefWidth = 0.47 * staffGap * bs;
  const clefStart = WRITE_START + 0.08 * writeTime;
  const clefEnd = WRITE_START + 0.58 * writeTime;
  fx.ribbon({
    name: 'clef', dur: D, segments: 72,
    path: (s: number, u: number) => {
      const [dx, dy] = clefAt(s);
      const sc = scaleAt(u);
      return [(clefX + dx * clefUnit) * sc, dy * clefUnit * sc];
    },
    head: (u: number) => calm ? 1 : ease.inOut(clamp01((u * D - clefStart) / Math.max(0.12, clefEnd - clefStart))),
    tail: 0,
    width: (u: number) => clefWidth * (calm ? ease.out(clamp01((u * D) / 0.16)) : 1) * scaleAt(u),
    taper: (s: number) => 0.60 + 0.40 * smooth(Math.min(s, 1 - s) / 0.09),
    color: ['accent', 'core'], alpha: flat ? keys([0, 1], [0.97, 1], [0.985, 0], [1, 0]) : keys([0, 1], [exitU, 1], [1, 0]), glow: 0.14,
  });

  // 4. Notes written one after another across the staff, each staying where it was written.
  const notesX0 = -0.47 * bs;
  const notesX1 = 1.27 * bs;
  const spacing = (notesX1 - notesX0) / (n - 1);
  const quad = Math.min(noteSize * bs, spacing * 0.82);
  const steps = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
  const perNoteDust = Math.max(1, Math.round((dust * fx.intensity * (calm ? 0.5 : 1)) / n));
  for (let j = 0; j < n; j++) {
    const t = j / (n - 1);
    const pair = j % 3 === 1;
    const pitch = steps[Math.floor(fx.rand.next() * steps.length)] ?? 0;
    const x = notesX0 + (notesX1 - notesX0) * t + fx.rand.range(-0.03, 0.03) * bs;
    const pitchY = pitch * gapUnits;
    const anchor = pair ? 0.34 : 0.44;
    const y = pitchY + anchor * quad;
    const noteStart = WRITE_START + writeTime * (0.18 + 0.54 * t);
    const noteDur = writeTime * 0.28;
    const accentNote = pair || j % 2 === 1;
    fx.shape(chalkNote, {
      name: 'notes', dur: D, pos: (u: number) => [x * scaleAt(u), y * scaleAt(u)], size: (u: number) => quad * scaleAt(u),
      color: accentNote ? 'accent' : 'primary', color2: 'core', color3: accentNote ? 'primary' : 'accent',
      alpha: life, glow: 0.08,
      p: {
        pair: pair ? 1 : 0,
        draw: (u: number) => calm ? 1 : ease.smooth(clamp01((u * D - noteStart) / noteDur)),
        weight: pair ? 0.92 : 1,
        grain: chalkGrain,
      },
    });

    // 5. Chalk dust knocked loose while the note is written; falls under the game's gravity.
    const dustAt = calm ? 0.06 : noteStart + 0.02;
    const dustEmit = calm ? 0.12 : noteDur * 0.55;
    const room = D - 0.16 - dustAt - dustEmit;
    const maxLife = Math.max(0.2, Math.min(0.85, room));
    const minLife = Math.max(0.16, maxLife * 0.45);
    fx.sprites({
      name: 'dust', sprite: 'mote', at: dustAt, emit: dustEmit, count: perNoteDust,
      from: { shape: 'box', w: quad * 0.55, h: quad * 0.85, at: [x, pitchY + quad * 0.18] },
      speed: [0.12, calm ? 0.45 : 0.85], gravity: calm ? 2 : 3.6, drag: 1.6,
      life: [minLife, maxLife],
      size: [0.018 * bs, 0.04 * bs], sizeOver: (u: number) => 1 - u * 0.7,
      alphaOver: (u: number) => 1 - u * u, color: ['core', 'primary', 'accent'], glow: 0.45,
    });
  }

  // 6. Sounds: a tap as the slate appears, a soft stroke for the staff and a tick for each note.
  fx.sound('click', { at: 0.04, pitch: 0.82, volume: 0.22 });
  fx.sound('sweep', { at: calm ? 0.06 : WRITE_START, pitch: 1.15, volume: 0.14 });
  for (let j = 0; j < n; j++) {
    const t = j / (n - 1);
    const noteStart = WRITE_START + writeTime * (0.18 + 0.54 * t);
    fx.sound('tick', { at: calm ? 0.1 + 0.06 * j : noteStart, pitch: 1.12 + 0.07 * (j % 3), volume: 0.2 });
  }
  fx.sound('chime', { at: calm ? 0.3 : WRITE_START + writeTime, pitch: 1.2, volume: 0.13 });
  fx.signal('written', WRITE_START + writeTime);
}

export default defineEffect({
  id: 'ambient.chalkboard-music-notes',
  title: 'Music notes written on a chalkboard',
  category: 'ambient',
  use: 'Centre on a lesson or music prompt to write a short staff and several chalk notes on a small framed chalkboard, where they stay in place before fading.',
  find: {
    en: ['music notes appear on chalkboard', 'chalk music notation on a board', 'blackboard music lesson', 'treble clef and notes drawn in chalk', 'classroom song notes', 'chalkboard melody'],
    zh: ['黑板上出现音符', '粉笔写乐谱', '音乐课板书', '黑板上的五线谱和音符', '粉笔画音符'],
  },
  events: ['levelup', 'ui.confirm'],
  timing: 'once', duration: DURATION, extent: 2.04, extentMax: 2.66,
  kind: 'glyph', objects: ['board'], params,
  variants: {
    yellowChalk: {
      about: 'A classic green board with pale cream chalk and golden notes for a friendly lesson.',
      colors: ['#f3e6b0', '#2b4a3f', '#ffd166'],
      params: { chalkGrain: 0.72, writeTime: 0.8, count: 5 },
    },
    fastSketch: {
      about: 'A hurried scribble of six notes written quickly with extra flying chalk dust.',
      params: { writeTime: 0.45, count: 6, noteSize: 0.38, dust: 28, staffGap: 0.19 },
    },
    bareChalk: {
      about: 'Just the chalk staff and notes written on your own board or page, with no slate drawn.',
      objects: false,
      params: { count: 5, noteSize: 0.42, staffGap: 0.17 },
    },
    wobblyBoard: {
      about: 'A large, wobbly hand-drawn board with big loose notes and heavy chalk grain.',
      params: { boardSize: 1.24, wobble: 0.075, chalkGrain: 0.92, staffGap: 0.19, noteSize: 0.44, count: 5 },
    },
  },
  build(fx) { write(fx, false); },
  reduced(fx) { write(fx, true); },
});
