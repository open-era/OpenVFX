import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

// One turn of the beams. 1 s is a whole number of drawings at 12 and 15 fps, and every lens turns a whole number of
// times in it, so the loop closes exactly.
const PERIOD = 1;
// Seconds the ending takes after stop().
const RELEASE = 0.45;

type Param = 'lenses' | 'spin' | 'reach' | 'spread' | 'barLength' | 'glints' | 'wash' | 'pulse';

/** The role among the three the theme paints that is the bluest, for the cool lenses of a plain light bar. */
function coolest(fx: Fx<Param>): Role {
  const roles: readonly Role[] = ['primary', 'secondary', 'accent'];
  let best: Role = 'primary';
  let top = -Infinity;
  for (const r of roles) {
    const c = fx.look.rgb[r];
    const score = c[2] - c[0] - 0.3 * c[1];
    if (score > top) {
      top = score;
      best = r;
    }
  }
  return best;
}

export default defineEffect({
  id: 'tech.emergency',
  title: 'Emergency light bar',
  category: 'tech',
  kind: 'lightcast',
  objects: ['bar'],
  use: 'An emergency vehicle, alarm or rescue beacon is active. Play it on the roof of the vehicle or the top of the post, and stop it when the call ends.',
  find: {
    en: ['police lights', 'siren', 'light bar', 'emergency lights', 'ambulance', 'beacon', 'rotating light', 'red and blue', 'alarm light', 'rescue'],
    zh: ['警灯', '警笛', '警报灯', '救护车', '旋转灯', '红蓝灯', '应急灯', '救援'],
  },
  events: ['player.lowhealth', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.8,
  extentMax: 5.9,
  params: {
    lenses: { default: 4, min: 2, max: 6, about: 'Lenses along the bar, each throwing its own beam; alternate lenses take the two colours. Rounded to a whole number.' },
    spin: { default: 1, min: -2, max: 2, about: 'Turns each beam makes a second; negative turns the other way, 0 holds the beams still. Rounded to a whole number so the loop has no jump.' },
    reach: { default: 1.8, min: 0.9, max: 3.4, about: 'How far each beam throws, in units.' },
    spread: { default: 1, min: 0.5, max: 2, about: 'Width of each beam where it ends: 0.5 a fine needle, 2 a broad fan.' },
    barLength: { default: 1.6, min: 0.8, max: 2.4, about: 'Length of the light bar, in units.' },
    glints: { default: 14, min: 0, max: 40, about: 'Raindrop glints a second that catch the light on the glass; 0 for none.' },
    wash: { default: 1, min: 0.4, max: 1.8, about: 'Size of the coloured glow thrown over the surface around the bar.' },
    pulse: { default: 0.7, min: 0, max: 1, about: 'How hard each lens flashes as its beam turns toward you; 0 keeps every lens steady.' },
  },
  variants: {
    police: {
      about: 'A patrol car bar: red and blue, four lenses, turning briskly.',
      colors: ['#ff2438', '#2a6bff', '#ffe8ec', '#ffffff'], params: { lenses: 4, pulse: 1, reach: 2.2 },
    },
    amber: {
      about: 'A slow amber hazard beacon: two lenses, one beam each, a lazy fan of warning light.',
      colors: ['#ffa200', '#ff6a00', '#ffd37a', '#fff3d6'], params: { lenses: 2, reach: 2.6, spread: 1.6, glints: 4, pulse: 0.4 }, speed: 0.6,
    },
    rescue: {
      about: 'A green and white rescue light: six small lenses along a long bar with needle beams.',
      colors: ['#3cff9a', '#e8fff2', '#7affc8', '#ffffff'], params: { lenses: 6, barLength: 2.4, spread: 0.6, reach: 1.5 },
    },
    alarm: {
      about: 'A single red alarm: two lenses on a short bar, turned the other way, with no raindrops.',
      colors: ['#ff1f1f', '#ff5a3c', '#ffb0a0', '#ffffff'], params: { lenses: 2, barLength: 0.8, spin: -1, glints: 0, reach: 2.4 },
    },
    stormy: {
      about: 'A bar in a downpour: wide washes, long beams and crowds of glints on the glass.',
      params: { glints: 38, wash: 1.6, reach: 3, spread: 1.4 },
    },
    rainBeacon: {
      about: 'A roof beacon strobing through rain: sharp brief pulses on two amber lenses while drops catch the light.',
      colors: ['#ffc42e', '#ff4420', '#ffe9a0', '#ffffff'], params: { lenses: 2, barLength: 1.1, reach: 2.5, spread: 1.35, glints: 40, wash: 1.6, pulse: 1 }, speed: 1.5,
    },
  },
  build(fx) {
    const n = fx.intensity;
    const N = Math.max(2, Math.min(6, Math.round(fx.p.lenses)));
    const turns = Math.round(fx.p.spin);
    const B = fx.p.barLength;
    const reach = fx.p.reach;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const chunk = fx.look.chunk;
    const pix = fx.look.theme.pixel > 0;
    const light = fx.look.backdrop === 'light';
    // Over a light background core turns deep ink, so there the lens colour is its own highlight.
    const cool = coolest(fx);
    // A plain bar is red and blue; given colours of its own, alternate lenses take primary and secondary, and the
    // highlights and the glints take accent and core, so every colour of a game's combination shows.
    const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
    const lensRole = (part: string, i: number): Role => (i % 2 === 0 ? own(part, 'primary', 'bad') : own(part, 'secondary', cool));
    const hotRole = (part: string, i: number): Role => (light ? lensRole(part, i) : fx.recoloured(part) ? 'core' : 'core');
    // A recoloured part brings its third colour in at the far end of a beam and the heart of a pool of light.
    const accentOf = (part: string, plain: Role): Role => (fx.recoloured(part) ? 'accent' : plain);
    const trimRole = (part: string): Role => own(part, 'accent', 'gold');

    const gap = N > 1 ? B / (N - 1) : 0;
    const lensX = (i: number): number => (i - (N - 1) / 2) * gap;
    // Each beam turns once per `turns`, the neighbouring lens half a turn behind, so beams face each other along the bar.
    const angle = (i: number, u: number): number => TAU * (turns * u + (i % 2) * 0.5 + i * 0.07);
    // How hard lens i is lit: brightest as its beam points at the viewer (the +y of the bar), dimmer as it turns away.
    const level = (i: number, u: number): number => {
      const c = Math.cos(angle(i, u) - Math.PI / 2);
      const lit = c > 0 ? c * c : 0;
      return 1 - fx.p.pulse * (1 - (0.3 + 0.7 * lit));
    };
    const shrinkOut = { size: keys([0, 1], [0.5, 0.6], [1, 0]) };

    // The pools of coloured light thrown on the glass round each lens, soft themes only.
    for (let i = 0; i < N; i += 1) {
      const lens = lensRole('wash', i);
      if (soft) {
        fx.shape(glow, {
          name: 'wash', pos: [lensX(i), 0], size: [(0.55 + gap * 0.5) * fx.p.wash + 0.5, (0.55 + gap * 0.35) * fx.p.wash + 0.35], color: lens, color2: accentOf('wash', lens),
          glow: 1, alpha: (u) => 0.55 * level(i, u), p: { power: 1.6 }, close: { size: keys([0, 1], [1, 0.4]), alpha: keys([0, 1], [0.6, 0]) },
        });
      }
    }

    // The beams: each a band from its lens to `reach`, growing wider toward the end, turning.
    for (let i = 0; i < N; i += 1) {
      const lens = lensRole('beams', i);
      const hot = hotRole('beams', i);
      fx.ribbon({
        name: 'beams',
        path: (s, u) => {
          const a = angle(i, u);
          return [lensX(i) + Math.cos(a) * reach * s, Math.sin(a) * reach * s * 0.8];
        },
        head: 1, tail: 0.04,
        width: 0.7 * fx.p.spread * Math.sqrt(chunk),
        taper: (s) => 0.1 + 0.9 * Math.pow(clamp01(s), 0.7) * Math.sqrt(clamp01(1 - Math.pow(clamp01(s), 6))),
        color: [hot, lens, accentOf('beams', lens)], alpha: soft ? 0.5 : 1, glow: 0.9, segments: 14, close: { size: keys([0, 1], [0.5, 0.7], [0.85, 0]), alpha: keys([0, 1], [0.5, 1], [0.85, 0]) },
      });
    }

    // The lenses: a lit disc with a hot centre on the bar.
    for (let i = 0; i < N; i += 1) {
      const lens = lensRole('lenses', i);
      const hot = hotRole('lenses', i);
      fx.shape(disc, {
        name: 'lenses', pos: [lensX(i), 0], size: 0.36 * Math.sqrt(chunk), color: lens, color2: hot, glow: 1,
        alpha: (u) => (flat ? 1 : 0.35 + 0.65 * level(i, u)), p: { radius: 0.6, bloom: 0.5 }, close: shrinkOut,
      });
    }
    // The housing between the lenses, a thin bar in the shadow colour so the lenses read as set in something.
    fx.shape(disc, {
      name: 'bar', size: [B / 2 + 0.5, 0.13 * chunk], color: 'dark', color2: 'dark', glow: 0, alpha: 0.9, p: { radius: 0.85, bloom: 0 }, close: shrinkOut,
    });

    // Raindrop glints on the glass over the bar: a speck catches the light and goes out.
    fx.sprites({
      name: 'glints', sprite: 'mote', rate: fx.p.glints * n, life: [0.25, 0.5],
      from: { shape: 'box', w: B / 2 + 0.6, h: 0.7 }, speed: 0,
      size: [0.045, 0.085], sizeOver: keys([0, 0], [0.25, 1], [0.6, 0.8], [1, 0]), alphaOver: pix ? undefined : keys([0, 0], [0.2, 1], [0.7, 0.9], [1, 0]),
      color: [trimRole('glints'), 'core', trimRole('glints')], glow: 1, close: shrinkOut,
    });

    fx.light({ name: 'light', pos: [0, 0], color: lensRole('light', 0), radius: 2.6 * fx.p.wash + 0.8, intensity: (u) => 0.5 + 0.4 * level(0, u) });
    fx.sound('sweep', { loop: true, volume: 0.35, pitch: 1.2 });
  },
});
