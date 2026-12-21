import { defineEffect, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lyricLine } from '../../shapes/ambient-karaoke.ts';

type ParamName =
  | 'syllables' | 'lineWidth' | 'letterHeight' | 'wipeSpeed' | 'edgeSoftness' | 'syllableGap'
  | 'letterWeight' | 'outline' | 'tempo' | 'brush' | 'lockHeat' | 'sparks';

/** One lyric line. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
const RELEASE = 0.6;
const UP = Math.PI / 2;
/** The wipe's share of the period at wipeSpeed 1; the rest is the finished line held, then drained back to its outline. */
const WIPE = 0.7;
/** Share of the period at which the filled letters start to drain back to their outline, ready for the next line. */
const DRAIN = 0.88;

const fr = (x: number): number => x - Math.floor(x);

function compose(fx: Fx<ParamName>, calm: boolean): void {
  const n = Math.round(fx.p.syllables);
  const W = fx.p.lineWidth / 2;
  const SPAN = 0.96;
  const gh = fx.p.letterHeight;
  const gap = fx.p.syllableGap;
  const g = gap / 2;
  const tempo = fx.p.tempo;
  const cw = (2 * W) / n;
  const chunk = fx.look.chunk;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  // The wipe's own share of the period, and the width of its soft edge as the shape draws it (a flat style
  // keeps a short, clean one).
  const wipe = Math.min(0.85, WIPE / fx.p.wipeSpeed);
  const sw = Math.max(fx.p.edgeSoftness * (0.3 + 0.7 * fx.look.edge), 0.001);
  const heat = 0.08 * fx.p.lockHeat * (calm ? 0.3 : 1);
  const quadW = W / SPAN;
  // Half the line's quad height: room for tall ascenders, subtle descenders and the wipe halo.
  const quadH = gh * 1.9 + 0.25;

  // Mirrors the shape's timing: syllable i's slice of the timeline.
  const startOf = (i: number): number => (i + 0.15 * tempo * fr(i * 0.618 + 0.2)) / n;
  const lenOf = (i: number): number => (0.8 - 0.25 * tempo * fr(i * 0.7548 + 0.4)) / n;
  const endOf = (i: number): number => startOf(i) + lenOf(i);
  // x of a point `l` (0 to 1 over the letters) along syllable i.
  const cellX = (i: number, l: number): number => -W + (i + g + (1 - 2 * g) * l) * cw;
  const ease3 = (x: number): number => x * x * (3 - 2 * x);
  const tAt = (u: number): number => Math.min(1, u / wipe);

  // Where the brush and bouncing cursor are, and how strongly the brush is on (0 between syllables), at timeline t.
  const brushAt = (t: number): { x: number; on: number; hop: number } => {
    const x0 = cellX(0, -sw / 2);
    for (let i = 0; i < n; i += 1) {
      const s = startOf(i);
      const e = endOf(i);
      if (t < s) {
        const from = i > 0 ? endOf(i - 1) : 0;
        const xPrev = i > 0 ? cellX(i - 1, 1 + sw / 2) : x0;
        const k = Math.max(0, Math.min(1, (t - from) / Math.max(s - from, 1e-6)));
        return { x: xPrev + (cellX(i, -sw / 2) - xPrev) * ease3(k), on: 0, hop: Math.sin(Math.PI * k) * 0.9 };
      }
      if (t <= e) {
        const raw = (t - s) / (e - s);
        const f = ease3(raw);
        return {
          x: cellX(i, f * (1 + sw) - sw / 2),
          on: Math.min(1, raw * 10, (1 - raw) * 10),
          hop: Math.sin(Math.PI * raw) * 0.55,
        };
      }
    }
    return { x: cellX(n - 1, 1 + sw / 2), on: 0, hop: 0 };
  };
  const brushX = (u: number): number => brushAt(tAt(u)).x;
  const brushOn = (u: number): number => brushAt(tAt(u)).on;
  const bw = 0.26 * fx.p.brush * Math.sqrt(chunk);
  const cursorR = (0.38 + 0.24 * fx.p.brush) * Math.sqrt(chunk);
  const cursorBall = cursorR * 0.54;
  const cursorY = (u: number): number => gh * 1.28 + cursorBall * 0.95 + (calm ? 0.12 * gh : brushAt(tAt(u)).hop * gh * 0.85);
  const cursorVis = keys([0, 0], [0.03, 1], [DRAIN, 1], [0.97, 0], [1, 0]);
  const barLow = -gh * 1.12;
  const barHigh = gh * 1.32;

  // ---- the lyric line: hollow letters, filled syllable by syllable. At the end of every period the fill
  // drains back to the outline (the shape's `erode`), so the loop joins up and the next line starts empty. When
  // stopped, the letters shrink cleanly to zero well before the release ends.
  const closing = { size: keys([0, 1], [0.15, 0.95], [0.62, 0]), p: { height: keys([0, 1], [0.62, 0.45]) } };
  fx.shape(lyricLine, {
    name: 'lyrics', size: [quadW, quadH], color: 'primary', color2: 'secondary', color3: 'core', glow: 0.55,
    close: closing,
    p: {
      syl: n, span: SPAN, height: gh, fat: fx.p.letterWeight, line: 0.075 * fx.p.outline * Math.sqrt(chunk), gap, soft: fx.p.edgeSoftness,
      t: tAt, erode: keys([0, 0], [DRAIN, 0], [0.995, gh * 1.25]), heat, dim: 0.9, tempo,
    },
  });

  // ---- the brush: a bright bar that rides the front of the fill, pulsing on at the start of each syllable and
  // off as it locks in. Soft styles add a pool of light under the brush in the same part.
  fx.ribbon({
    name: 'brush', path: (s, u) => [brushX(u), barLow + s * (barHigh - barLow)], width: (u) => bw * brushOn(u), taper: (s) => 0.35 + 0.65 * Math.sin(Math.PI * s),
    color: ['accent', 'accent', 'core', 'accent', 'accent'], glow: 1, close: { alpha: keys([0, 1], [0.45, 0]), size: keys([0, 1], [0.45, 0]) },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'brush', size: [0.65 * fx.p.brush + 0.35, gh * 1.65 + 0.25], pos: (u) => [brushX(u), 0], color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => 0.55 * brushOn(u), close: { alpha: keys([0, 1], [0.45, 0]), size: keys([0, 1], [0.45, 0]) }, p: { power: 1.4 },
    });
  }

  // ---- cursor: the bouncing karaoke beat ball that hops above each syllable as it is sung.
  fx.shape(disc, {
    name: 'cursor', size: (u) => cursorR * cursorVis(u), pos: (u) => [brushX(u), cursorY(u)],
    color: 'accent', color2: 'core', glow: 0.9, close: { size: keys([0, 1], [0.45, 0]) },
    p: { radius: 0.54, hole: -0.1, bloom: 0.7 },
  });

  // ---- sparks: a shower thrown up from each syllable the moment it locks in. One layer per syllable, in
  // one part. They all end well before the period does.
  for (let i = 0; i < n; i += 1) {
    const cx = (cellX(i, 0) + cellX(i, 1)) / 2;
    fx.sprites({
      name: 'sparks', at: endOf(i) * wipe * PERIOD, sprite: 'spark', count: fx.p.sparks * Math.sqrt(fx.intensity) * (calm ? 0.5 : 1),
      emit: 0.04, life: [0.3, 0.55],
      from: { shape: 'box', w: cw * (1 - gap), h: gh * 1.2, at: [cx, 0] }, dir: UP, spread: 1.5, speed: [1.1, 2.9], drag: 2.3, gravity: 3.2,
      size: [0.09, 0.16], aspect: [1.5, 2.8], sizeOver: fall(0.3), ...(pixel ? {} : { alphaOver: fall(0.5) }),
      color: ['accent', 'accent', 'core'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.light({
    name: 'light', pos: [0, 0], color: 'accent',
    intensity: (u) => 0.25 + 0.45 * brushOn(u), radius: W + 1, close: { alpha: keys([0, 1], [0.45, 0]) },
  });
  fx.sound('sweep', { loop: true, volume: 0.35 });
  fx.sound('sparkle', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.karaoke',
  title: 'Karaoke lyric wipe',
  category: 'ambient',
  kind: 'hud',
  objects: [],
  use: 'A sing-along line of lyrics in a karaoke scene: a bright brush crosses the words one syllable at a time and each syllable locks in as it is sung. Play it where the lyric line sits; stop it when the song ends.',
  find: {
    en: ['karaoke', 'lyrics', 'lyric wipe', 'sing along', 'singalong', 'syllable highlight', 'word highlight', 'subtitle fill', 'music game lyrics', 'follow the bouncing ball'],
    zh: ['卡拉OK', '歌词', '歌词高亮', '逐字填色', '跟唱', '字幕扫光'],
  },
  events: ['ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 4.8,
  extentMax: 7.5,
  source: 'karaoke/syllable-brush-wipe',
  params: {
    syllables: { default: 5, min: 3, max: 6, about: 'Syllables in the line, each filled in its own turn. Rounded to a whole number.' },
    lineWidth: { default: 8, min: 5, max: 12, about: 'Width of the whole lyric line, in units.' },
    letterHeight: { default: 0.5, min: 0.3, max: 0.9, about: 'Half the height of the tallest letter, in units: 0.3 small print, 0.9 big stage lettering.' },
    wipeSpeed: { default: 1, min: 0.9, max: 2.4, about: 'How fast the brush crosses the line: 2.4 finishes it in under half the period and holds the filled line; 0.9 sings right to the end.' },
    edgeSoftness: { default: 0.35, min: 0, max: 1, about: 'How soft the front of the fill is inside a letter: 0 is a hard edge, 1 a long gradient from hollow to filled (flat styles keep a clean edge).' },
    syllableGap: { default: 0.22, min: 0.1, max: 0.5, about: 'Empty space between syllables, as a share of each one: 0.1 runs them close, 0.5 spaces them wide apart.' },
    letterWeight: { default: 0.72, min: 0.48, max: 0.88, about: 'How much of its slot each letter fills: 0.48 thin letters, 0.88 fat ones.' },
    outline: { default: 1, min: 0.5, max: 2, about: 'Thickness of the hollow outline the letters wait in, and keep round the fill.' },
    tempo: { default: 0.6, min: 0, max: 1, about: 'How unevenly the syllables are sung: 0 gives every syllable the same length and the same beat, 1 lets some linger and others hurry.' },
    brush: { default: 1, min: 0.3, max: 2, about: 'Width of the bright brush and size of the bouncing beat cursor that ride the front of the fill.' },
    lockHeat: { default: 1, min: 0, max: 2, about: 'How long a syllable stays white-hot after it locks in, as a multiple of the usual flash; 0 for none.' },
    sparks: { default: 10, min: 0, max: 20, about: 'Sparks thrown up from each syllable as it locks in; 0 for none.' },
  },
  variants: {
    duet: {
      about: 'Two singers: a pink and blue line with a longer, steadier wipe, for a duet or a call-and-response chorus.',
      colors: ['#ff4fa3', '#5ad1ff', '#fff3a0'], params: { syllables: 6, lineWidth: 10, tempo: 0.2, wipeSpeed: 0.9 },
    },
    ballad: {
      about: 'A slow love song: a wide soft fill, a broad warm brush and long glowing syllables, with few sparks.',
      colors: ['#ff9a5a', '#c2336a', '#ffe0b0'], params: { edgeSoftness: 1, brush: 1.6, lockHeat: 2, sparks: 2, tempo: 1, syllableGap: 0.14 }, speed: 0.85,
    },
    mini: {
      about: 'A small caption line for a corner of the screen: short, light letters, a few sparks and a quiet sound.',
      params: { syllables: 4, lineWidth: 5, letterHeight: 0.32, sparks: 3, brush: 0.6 }, volume: 0.6,
    },
    crisp: {
      about: 'A sharp, rhythmic wipe: hard-edged fill, a thin brush, even syllables and no bouncing cursor, like a scoreboard counting words.',
      params: { edgeSoftness: 0, brush: 0.4, lockHeat: 0, tempo: 0, outline: 1.5, wipeSpeed: 1.6 },
      parts: { cursor: { off: true } },
    },
    radio: {
      about: 'Radio caption subtitles: small plain words spaced apart and highlighted one word at a time in amber, with no brush, cursor, sparks or glow.',
      colors: ['#ffbe2e', '#aebccd', '#fff3c4'],
      params: { syllables: 4, lineWidth: 8.2, letterHeight: 0.42, letterWeight: 0.68, outline: 1.3, edgeSoftness: 0.08, syllableGap: 0.42, tempo: 0, wipeSpeed: 1.15, brush: 0.4, lockHeat: 0, sparks: 0 },
      parts: { brush: { off: true }, cursor: { off: true }, sparks: { off: true }, light: { off: true } },
      volume: 0.7,
    },
    finale: {
      about: 'The last chorus: big heavy letters, a fast wipe and a shower of sparks as every syllable locks in.',
      colors: ['#ffd24a', '#ff5a3c', '#fff7d6'], params: { letterHeight: 0.8, letterWeight: 0.86, sparks: 20, lockHeat: 2, wipeSpeed: 1.5, lineWidth: 11 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
