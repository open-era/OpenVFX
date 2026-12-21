import { defineEffect, ease, keys, lerp, ramp } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { scopePanel } from '../../shapes/ambient-scope.ts';

/** Seconds of the whole play: the negotiation, the locked line, then the panel closes. 3 s is 45 drawings in toon and 36 in pixel. */
const DURATION = 3;
/** The negotiation ends at this share of the play at most; after it the locked line holds until the panel closes. */
const SPAN = 0.8;
/** Where the panel starts to shut: the height goes first, then the width, like a tube switching off. */
const SHUT = [0.86, 0.91, 0.97] as const;
/** Points in the table of jagged heights, and how many different scribbles it holds. */
const POINTS = 40;
const SCRIBBLES = 24;
/** Panel height as a share of its width. */
const SHAPE = 0.55;

export default defineEffect({
  id: 'ambient.nineties',
  title: 'Modem handshake',
  category: 'ambient',
  use: 'Two machines negotiate a connection: a jagged signal scribbles across a dark panel, each burst of noise narrows and the wave locks into a flat line. Play it as a connecting or loading screen, or over a retro terminal when a link is made.',
  find: {
    en: ['modem handshake', 'dial-up', 'connecting', 'nineties', '90s', 'retro connection', 'oscilloscope', 'signal lock', 'handshake', 'loading screen', 'static noise', 'carrier tone'],
    zh: ['调制解调器握手', '拨号上网', '九十年代', '连接中', '示波器', '信号锁定', '复古连接', '噪声'],
  },
  events: ['ui.confirm', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.5,
  source: 'nineties/modem-handshake',
  params: {
    pitch: { default: 14, min: 6, max: 28, about: 'Tone pitch: how many jagged teeth the scribble has across the panel; low is a slow growl, high a fine whine.' },
    amplitude: { default: 0.75, min: 0.25, max: 0.95, about: 'Height of the loudest burst, as a share of the panel\'s half height.' },
    settle: { default: 0.6, min: 0.3, max: 0.85, about: 'How long the two sides take to agree, as a share of the play: 0.3 locks almost at once, 0.85 negotiates until the last moment.' },
    bursts: { default: 4, min: 2, max: 8, about: 'How many bursts of noise before the line locks. Rounded to a whole number.' },
    scribble: { default: 16, min: 6, max: 30, about: 'How many times a second the jagged line is redrawn: low is a slow, heavy scrawl, high a frantic one.' },
    noise: { default: 14, min: 0, max: 40, about: 'Specks of static thrown off by each burst; 0 for none.' },
    width: { default: 2, min: 1.2, max: 3, about: 'Half the width of the panel, in units; its height follows.' },
    line: { default: 1, min: 0.5, max: 2, about: 'Thickness of the signal line, as a share of the usual thickness.' },
  },
  variants: {
    phosphor: {
      about: 'A green phosphor terminal: the signal in glowing green on a deep green panel, with a calm, slow scribble.',
      colors: ['#39ff6a', '#0a8a35', '#b8ffd0', '#e8ff5a'], params: { scribble: 10, pitch: 10 },
    },
    static: {
      about: 'A bad line: long, loud, crowded with static, and it only just locks at the very end.',
      colors: ['#ff5a3c', '#7a1c8a', '#ffd9a0', '#3cc8ff'], params: { bursts: 8, noise: 40, amplitude: 0.92, settle: 0.85, scribble: 28 },
    },
    quick: {
      about: 'A fast modem: two short bursts and the line is locked, at double speed.',
      speed: 2, params: { bursts: 2, settle: 0.4, pitch: 20, noise: 6 },
    },
    amber: {
      about: 'An amber monochrome monitor: a wide, slow, deep-toned scribble with no static specks.',
      colors: ['#ffb000', '#8a4a00', '#fff1b0', '#ff6a1a'], params: { width: 2.6, pitch: 8, line: 1.4 }, parts: { noise: { off: true } },
    },
  },
  build(fx) {
    const W = fx.p.width;
    const H = W * SHAPE;
    const n = Math.max(1, Math.round(fx.p.bursts));
    const lock = fx.p.settle * SPAN;
    const soft = fx.look.edge > 0.2;
    const line = fx.p.line;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    const D = fx.duration;

    // A table of jagged heights: every redraw is a new row. Mostly teeth that alternate up and down, so it reads as a
    // scrawl and not a wave, with a few that break the rhythm.
    const rows = Array.from({ length: SCRIBBLES }, (_, r) =>
      Array.from({ length: POINTS + 2 }, (_, i) => {
        const tooth = (i % 2 === 0 ? 1 : -1) * (0.3 + 0.7 * fx.rand.next());
        return fx.rand.next() < 0.22 ? (fx.rand.next() * 2 - 1) : tooth * (r % 2 === 0 ? 1 : -1);
      }),
    );
    const frameOf = (u: number, lag = 0): number => Math.floor(Math.max(0, u * D * fx.p.scribble) - lag) % SCRIBBLES;

    /** How loud the signal is at share u of the play: bursts that each narrow, then nothing at all once locked. */
    const level = (u: number): number => {
      if (u >= lock) return 0;
      const v = u / lock;
      const b = v * n;
      const f = b - Math.floor(b);
      const burst = 0.15 + 0.85 * Math.sin(Math.PI * f) ** 0.6;
      return (1 - v) ** 1.25 * burst;
    };
    /** The panel shutting like a tube: its height first, then its width. */
    const shutY = keys([0, 1], [SHUT[0], 1], [SHUT[1], 0]);
    const shutX = keys([0, 1], [SHUT[1], 1], [SHUT[2], 0]);
    // Switching on: the panel opens from a line.
    const opening = keys([0, 0.04], [0.05, 1]);
    const reach = 0.93 * W;
    const wave = (lag: number, zBase: number, zRelief: number) => (s: number, u: number): Vec3 => {
      const row = rows[frameOf(u, lag)] ?? [];
      const pos = s * fx.p.pitch;
      const i = Math.min(POINTS, Math.floor(pos));
      const a = row[i] ?? 0;
      const b = row[i + 1] ?? 0;
      const lvl = level(Math.max(0, u - lag / (D * fx.p.scribble)));
      const y = lerp(a, b, pos - i) * lvl * fx.p.amplitude * H * 0.86;
      const bow = Math.sin(Math.PI * s) * lvl * 0.05;
      const z = zBase + zRelief * (y / Math.max(0.2, H)) + bow;
      return [(2 * s - 1) * reach * shutX(u), y * shutY(u), z * shutY(u)];
    };
    const thick = (k: number) => (u: number) => 0.085 * line * k * (u > SHUT[1] ? Math.max(0, 1 - (u - SHUT[1]) / (SHUT[2] - SHUT[1])) : 1);
    const head = keys([0, 0], [0.09, 1]);
    // The signal is gone with the panel's last width, so no ribbon is left to be cut off at the end.
    const gone = keys([0, 1], [SHUT[2] - 0.02, 1], [SHUT[2], 0]);

    // The panel: a 3D CRT monitor housing built from front, mid and rear upright planes joined by four depth corner ribs.
    const frameW = 0.065 * Math.sqrt(chunk);
    const cols = Math.max(4, Math.round(W * 3));
    const rowsN = Math.max(3, Math.round(H * 3));
    const chassisD = 0.44;
    const panelH = (u: number): number => (H / 0.9) * shutY(u) * opening(u);
    fx.shape(scopePanel, {
      name: 'panel', pos: [0, 0, -chassisD], facing: 'upright', size: [W / 0.9, panelH], color: 'secondary', color2: 'secondary', color3: 'primary',
      p: { width: frameW, cols, rows: rowsN, lit: 0, gloom: 0.12 },
    });
    fx.shape(scopePanel, {
      name: 'panel', pos: [0, 0, -chassisD * 0.5], facing: 'upright', size: [W / 0.9, panelH], color: 'secondary', color2: 'primary', color3: 'primary',
      p: { width: frameW, cols, rows: rowsN, lit: 0, gloom: 0.18 },
    });
    fx.shape(scopePanel, {
      name: 'panel', pos: [0, 0, 0], facing: 'upright', size: [W / 0.9, panelH], color: 'secondary', color2: 'primary', color3: 'accent',
      p: { width: frameW, cols, rows: rowsN, lit: (u) => (u >= lock ? 1 : 0), gloom: 0.28 },
    });
    const ribX = Math.max(0.1, W - 0.045);
    const ribY = Math.max(0.1, H - 0.045);
    const ribAlpha = (u: number): number => (u > SHUT[1] ? Math.max(0, 1 - (u - SHUT[1]) / (SHUT[2] - SHUT[1])) : 1);
    for (const sx of [-1, 1] as const) {
      for (const sy of [-1, 1] as const) {
        fx.ribbon({
          name: 'panel', segments: 2, head: 1, tail: 0, width: frameW * 0.95, taper: () => 1,
          path: (s, u): Vec3 => [sx * ribX, sy * ribY * shutY(u) * opening(u), lerp(0, -chassisD, s)],
          color: ['primary', 'secondary'], alpha: ribAlpha, glow: 0.35,
        });
      }
    }

    // The afterglow of the scribble: behind the live signal on the glass face, bowing gently forward when loud.
    fx.ribbon({
      name: 'trace', path: wave(3, 0.03, 0.03), head, tail: 0, width: thick(1.5), taper: () => 1, color: 'accent', alpha: (u) => 0.75 * gone(u),
      glow: 0.6, segments: 96,
    });
    // The signal itself: floating forward off the screen with jagged spikes pushing toward the viewer.
    fx.ribbon({
      name: 'wave', path: wave(0, 0.11, 0.08), head, tail: 0, width: thick(1), taper: () => 1, color: 'primary', alpha: gone, glow: 1, segments: 96,
    });
    fx.ribbon({
      name: 'wave', path: wave(0, 0.135, 0.08), head, tail: 0, width: thick(0.42), taper: () => 1, color: 'core', alpha: gone, glow: 0.5, segments: 96,
    });

    // Static: a handful of specks thrown off at each burst, spreading forward and back out of the screen plane.
    const hot: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
    for (let k = 0; k < n; k += 1) {
      const mid = ((k + 0.5) / n) * lock;
      const loud = level(mid);
      const count = Math.round(fx.p.noise * (0.4 + 0.6 * loud / 0.85) * fx.intensity);
      if (count > 0) fx.sprites({
        name: 'noise', sprite: 'mote', count, at: Math.max(0, (mid - 0.5 / n * lock * 0.6) * D), emit: (lock / n) * D * 0.6, life: [0.1, 0.24],
        from: { shape: 'box', w: reach * 0.95, h: Math.max(0.2, fx.p.amplitude * H * (0.3 + loud)) }, speed: [0.1, 0.7], drag: 2,
        depthOffset: (p) => 0.12 + (p.r[3] - 0.5) * 0.55 * (0.25 + 0.75 * p.u),
        size: pix ? [0.035, 0.06] : [0.025, 0.055], sizeOver: keys([0, 1], [0.6, 1], [1, 0]), color: [hot, 'accent', 'accent', 'primary'], glow: 1,
      });
    }

    // The lock: a bright sweep arcs forward along the flat line, sparks scatter in depth, and the lamp comes on.
    const tLock = lock * D;
    fx.ribbon({
      name: 'lock', at: tLock, dur: 0.5, loop: false,
      path: (s): Vec3 => [(2 * s - 1) * reach * shutX(Math.min(1, lock + 0.01)), 0, 0.11 + 0.08 * Math.sin(Math.PI * s)],
      head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.35, 0], [1, 1]),
      width: keys([0, 0.2 * line], [1, 0.02 * line]), taper: () => 1, color: ['accent', 'accent', 'core'], glow: 1, segments: 24,
    });
    fx.sprites({
      name: 'lock', sprite: 'spark', count: 10 * fx.intensity, at: tLock, emit: 0.25, life: [0.2, 0.45],
      from: { shape: 'line', from: [-reach, 0], to: [reach, 0] }, dir: Math.PI / 2, spread: 0.7, speed: [0.4, 1.4], drag: 3,
      depthOffset: (p) => 0.12 + (p.r[3] - 0.5) * 0.65 * (0.25 + 0.75 * p.u),
      size: pix ? [0.045, 0.07] : [0.03, 0.06], aspect: [1, 2.5], sizeOver: ramp(1, 0), color: ['accent', 'core', 'accent'], glow: 1,
    });
    if (soft) {
      fx.shape(glow, {
        name: 'glow', pos: [0, 0, -chassisD * 0.5], facing: 'upright', size: [(u) => W * shutX(u) * 1.05, (u) => 0.55 * shutY(u) * (0.7 + 0.3 * H)],
        color: 'primary', color2: 'accent', glow: 1,
        alpha: (u) => (u < lock ? 0.08 + 0.1 * level(u) : 0.3 * (u < SHUT[0] ? 1 : 1 - (u - SHUT[0]) / (SHUT[1] - SHUT[0]))),
        p: { power: 2 },
      });
    }

    // The sounds: a growl of noise at each burst, lower the lower the pitch, and a chime when the line locks.
    const tone = 0.75 + (fx.p.pitch / 28) * 0.7;
    for (let k = 0; k < n; k += 1) {
      fx.sound('zap', { at: (k / n) * tLock, pitch: tone * (1 - 0.06 * k), volume: 0.25 * (1 - k / (n + 1)) });
    }
    fx.sound('sparkle', { at: tLock, pitch: tone });
  },
});
