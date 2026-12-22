import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { sheet } from '../../shapes/weather-sheet.ts';

/** One cycle of the fall, in seconds: three drawings in toon and four in pixel, so every stream loops exactly. */
const PERIOD = 1;
const RELEASE = 0.8;

export default defineEffect({
  id: 'weather.sky-islands',
  title: 'Ledge waterfall',
  category: 'weather',
  kind: 'liquid',
  objects: ['ledge'],
  use: 'A river spills over the edge of a floating island or cliff into the clouds: play it with the origin half way down the fall and stop it when the water runs dry.',
  find: {
    en: ['waterfall', 'ledge spill', 'sky island', 'floating island', 'water over a cliff', 'river falling into clouds', 'cascade', 'mist fall', 'spray'],
    zh: ['瀑布', '空中岛', '浮空岛', '悬崖水流', '云海瀑布', '水雾'],
  },
  events: ['weather.fog'],
  source: 'sky-islands/ledge-spill',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.5,
  extent: 5.2,
  center: [0, -0.7],
  // At a fall of 9 units under the widest sheet, ledge and cloud bank.
  extentMax: 7.8,
  params: {
    width: { default: 0.95, min: 0.5, max: 3, about: 'Width of the sheet of water at the lip, in units.' },
    height: { default: 5.5, min: 3, max: 9, about: 'How far the water falls before it vanishes, in units.' },
    flow: { default: 3, min: 1, max: 6, about: 'How fast the streaks run down the sheet, as a whole number of streak cycles a second: 1 a lazy slide, 6 a rush.' },
    spray: { default: 1, min: 0, max: 3, about: 'How much spray bursts off the sheet, thickening toward its foot: 0 for none.' },
    drops: { default: 1, min: 0, max: 3, about: 'How many loose droplets peel off the sheet and fall on their own: 0 for none.' },
    mist: { default: 1, min: 0, max: 2, about: 'How thick the white cloud bank at the foot of the fall is: 0 for none, 2 a heavy fog.' },
    cloud: { default: 1, min: 0.5, max: 2, about: 'How wide the mist at the foot spreads, as a share of the usual width.' },
    ledge: { default: 1.6, min: 0.6, max: 3, about: 'Length of the rock ledge the water slides over, in units.' },
  },
  variants: {
    torrent: {
      about: 'A roaring torrent: a wide, fast sheet with thick spray and a heavy mist.',
      params: { width: 2.4, flow: 5, spray: 2.2, drops: 2, mist: 1.5, cloud: 1.4 }, speed: 1.2,
    },
    muddySurge: {
      about: 'A broad rush of muddy brown water throws up pale tan spray and flecks of foam.',
      colors: ['#80502e', '#52341f', '#c49764', '#eac491'],
      params: { width: 3, height: 5.4, flow: 6, spray: 3, drops: 2.6, mist: 0.5, cloud: 1.1 },
      parts: {
        ledge: { off: true },
        spray: { size: 1.18, colors: ['#d7b583', '#a67a4d', '#efd5aa', '#fff1d4'] },
        drops: { size: 1.3 },
      },
      density: 1.45, speed: 1.3, glow: 0.22,
    },
    trickle: {
      about: 'A thin trickle: a narrow, slow thread of water with a little spray and light mist.',
      params: { width: 0.6, flow: 1, spray: 0.4, drops: 0.6, mist: 0.5, cloud: 0.7 },
    },
    lava: {
      about: 'A lavafall: a glowing orange sheet over a dark ledge, with hot spray instead of mist.',
      colors: ['#ff6a1a', '#7a1a00', '#ffc04d', '#fff0b0'], params: { flow: 2, mist: 0.4, spray: 1.6 }, glow: 1.5,
    },
    frozen: {
      about: 'A half-frozen fall: icy blue water crawling slowly, with sparse drops and no spray.',
      colors: ['#7fd6ff', '#2f6fbf', '#e6f6ff', '#ffffff'], params: { flow: 1, spray: 0, drops: 0.5, width: 1.6 }, speed: 0.8,
    },
    frozenSpray: {
      about: 'Icy water spray and crystalline droplets suspended nearly motionless in midair with no ledge or sheet.',
      colors: ['#8ce2ff', '#2b78c6', '#dff7ff', '#ffffff'],
      params: { width: 2.5, height: 3.6, flow: 1, spray: 3, drops: 3, mist: 1.5, cloud: 1.2 },
      parts: { ledge: { off: true }, sheet: { off: true }, spray: { size: 2.2 }, drops: { size: 2.4 } },
      density: 2, intensity: 1.4, gravity: 0, speed: 0.4, glow: 1.5,
    },
    seedMist: {
      about: 'Golden seeds drift through a veil of cool mist at the foot of a waterfall.',
      colors: ['#419eaa', '#286880', '#9be1d8', '#e7fff8'],
      params: { width: 2.4, height: 4.2, flow: 2, spray: 2.4, drops: 2.5, mist: 2, cloud: 1.55 },
      parts: {
        ledge: { off: true },
        sheet: { stretch: [0.52, 1] },
        mist: { colors: ['#b6efe9', '#def9ff', '#8adcd3', '#ffffff'] },
        spray: { size: 2.1 },
        drops: { colors: ['#cb7814', '#79421a', '#f4ae26', '#ffea87'], size: 3, stretch: [1.4, 0.9], offset: [0, -0.85] },
      },
      gravity: 0.12, density: 1.65, speed: 0.68, glow: 0.35,
    },
    windTornSpray: {
      about: 'A crosswind pulls a burst of water droplets into thin trailing wisps of spray.',
      colors: ['#80cce0', '#489aba', '#c2edf6', '#f4feff'],
      params: { width: 0.55, height: 3, spray: 3, drops: 2.3, mist: 0 },
      parts: {
        ledge: { off: true }, sheet: { off: true }, mist: { off: true },
        spray: { size: 1.8, stretch: [2.3, 0.46], rotation: 0.16, offset: [-1.45, 0.25] },
        drops: { size: 1.85, stretch: [1.1, 0.59], rotation: 0.1, offset: [-1.5, -0.08] },
      },
      wind: 6.2, gravity: 0.06, density: 1.6, glow: 0.32,
    },
    mistSpill: {
      about: 'Soft pale mist pouring slowly over a dark ledge into a wide pooling fog bank with no water sheet or droplets.',
      colors: ['#b8cddc', '#849eb2', '#d8e6f0', '#eef5fa'],
      params: { width: 1.6, height: 3, flow: 1, spray: 3, drops: 0, mist: 2, cloud: 1.9, ledge: 2.8 },
      parts: {
        ledge: { colors: ['#566472', '#3a4654', '#728292', '#8c9cac'], size: 1.25 },
        sheet: { off: true },
        spray: { size: 2.8, offset: [0.2, 0.28], stretch: [1, 1.25] },
      },
      density: 1.8, intensity: 1.3, speed: 0.65, glow: 0.35,
    },
    glacierFall: {
      about: 'A bright blue waterfall plunges over a pale ice lip straight into a glacier hole, with no mist bank at its foot.',
      colors: ['#1f8fff', '#134a8f', '#7fd4ff', '#d8f6ff'],
      params: { width: 1.25, height: 7, flow: 4, spray: 1.2, drops: 2.4, mist: 0, cloud: 0.6, ledge: 1.3 },
      parts: {
        ledge: { colors: ['#9fd4f2', '#4f8fc4', '#cdeeff', '#ffffff'], size: 1.1 },
        sheet: { colors: ['#1f8fff', '#134a8f', '#7fd4ff', '#d8f6ff'] },
        mist: { off: true },
        drops: { colors: ['#7fd4ff', '#1f8fff', '#d8f6ff', '#ffffff'], size: 1.3, stretch: [0.75, 1.5] },
      },
      density: 1.15, speed: 1.2, glow: 0.65,
    },
  },
  build(fx) {
    const p = fx.p;
    const n = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const onDark = fx.look.backdrop !== 'light';
    const H = p.height;
    const lipY = H / 2;
    const footY = -H / 2;
    // The sheet's own quad is a little wider than the water, so its sides and spreading foot sit inside it.
    const Wq = p.width * 0.75 + 0.2;
    const cells = Math.round(p.flow);

    // ---- colours: water is the main colour with the hot core in its streaks; rock the second and third; mist the hot core.
    const mistRole = (part: string): Role => (fx.recoloured(part) ? 'secondary' : onDark ? 'core' : 'accent');
    const sprayPaint: readonly Role[] = onDark ? ['core', 'primary', 'secondary', 'core', 'accent'] : ['primary', 'accent', 'secondary', 'primary'];

    // ---- the cloud bank the fall vanishes into.
    if (soft && p.mist > 0) {
      fx.shape(glow, {
        name: 'mist', pos: [0, footY + 0.2], size: [(1.8 * p.cloud + p.width * 0.6 + 0.6), 1.4 * p.cloud + 0.6], color: mistRole('mist'), color2: 'primary', glow: 0.9,
        alpha: (u) => Math.min(0.7, 0.3 * p.mist) * (0.9 + 0.1 * Math.sin(2 * Math.PI * u)), p: { power: 1.2 },
      });
    }
    if (soft && p.mist > 0) {
      fx.sprites({
        name: 'mist', sprite: 'puff', rate: 7 * p.mist * p.cloud * n, life: PERIOD,
        from: { shape: 'box', w: 1.6 * p.cloud + p.width, h: 0.9 * p.cloud, at: [0, footY + 0.3] }, dir: Math.PI / 2, spread: 3, speed: [0.15, 0.7], drag: 0.8,
        size: [0.7, 1.3], sizeOver: keys([0, 0.7], [0.5, 1], [1, 1.25]), rot: [-0.4, 0.4], spin: [-0.3, 0.3],
        color: [mistRole('mist'), fx.recoloured('mist') ? 'accent' : 'primary'], alpha: 0.2, alphaOver: fade(0.3, 0.5), glow: 0.5,
      });
    }

    // ---- the rock ledge the water slides over, rounding down at its lip.
    const rock = Math.max(0.45, 0.3 * chunk);
    fx.ribbon({
      name: 'ledge', segments: 12,
      path: (s, u) => {
        const lip = s > 0.8 ? ((s - 0.8) / 0.2) ** 2 * 0.28 : 0;
        return [-p.ledge * (1 - s) - lip * 0.1, lipY + 0.05 - lip + 0.03 * Math.sin(2 * Math.PI * (u + 1.7 * s))];
      },
      head: 1, tail: 0, width: rock, taper: (s) => 0.55 + 0.45 * Math.min(1, (1 - s) * 3), color: ['secondary', 'accent', 'secondary'], alpha: 1, glow: 0.2,
    });

    // ---- the sheet of water: streaks running down, spreading, dissolving into the white at its foot, drying up from the
    // lip when stopped.
    // The quad reaches a little above the lip, so the water starts well inside it.
    const room = 0.3;
    fx.shape(sheet, {
      name: 'sheet', pos: [0, room / 2], size: [Wq, (H + room) / 2], color: 'primary', color2: fx.recoloured('sheet') ? 'secondary' : 'core', color3: 'accent', glow: 0.8,
      alpha: 1,
      p: { width: (p.width / 2) / Wq, widen: 0.35, rows: 0.55 + 0.13 * H, cells, lip: (H - room) / (H + room) },
      // The water dries up from the lip down and is gone by 0.7 of the release; the rest is only for the last drawings.
      close: { p: { keep: (e) => Math.max(0, 1 - 1.4 * e) }, size: keys([0, 1], [0.75, 1], [1, 0]), alpha: keys([0, 1], [0.75, 1], [1, 0]) },
    });

    // ---- spray: thin through the upper fall, thickening toward the foot.
    if (p.spray > 0) {
      const base = {
        name: 'spray', sprite: (flat ? 'mote' : 'puff') as 'mote' | 'puff', life: [0.5, 1] as const, dir: 0, spread: Math.PI, speed: [0.3, 1.2] as const, drag: 0.9, gravity: 1.2,
        sizeOver: keys([0, 0.5], [0.5, 1], [1, 1.3]), color: sprayPaint, glow: 0.6,
      };
      fx.sprites({
        ...base, rate: 6 * p.spray * n, size: flat ? [0.06 * chunk, 0.1 * chunk] : [0.12 * chunk, 0.2 * chunk], from: { shape: 'box', w: p.width * 1.1, h: H * 0.35, at: [0, lipY - H * 0.28] },
        alpha: soft ? 0.35 : 1, alphaOver: soft ? fade(0.15, 0.6) : undefined,
      });
      fx.sprites({
        ...base, rate: 18 * p.spray * n, size: flat ? [0.08 * chunk, 0.14 * chunk] : [0.2 * chunk, 0.36 * chunk], from: { shape: 'box', w: p.width * 1.3, h: H * 0.3, at: [0, footY + H * 0.16] },
        alpha: soft ? 0.5 : 1, alphaOver: soft ? fade(0.15, 0.6) : undefined,
      });
    }

    // ---- droplets: peel off the sheet's edges and fall on their own, real gravity.
    if (p.drops > 0) {
      fx.sprites({
        name: 'drops', sprite: 'mote', rate: 9 * p.drops * n, life: [0.45, 0.9],
        from: { shape: 'box', w: p.width * 1.2, h: H * 0.7, at: [0, 0] }, dir: 0, spread: Math.PI, speed: [0.6, 1.8], gravity: 9, drag: 0.3,
        size: [0.05 * chunk, 0.085 * chunk], sizeOver: keys([0, 0.6], [0.2, 1], [0.85, 0.9], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.35),
        color: onDark ? ['core', 'accent', 'primary'] : ['primary', 'accent', 'secondary'], glow: 0.8,
        close: { size: keys([0, 1], [0.5, 0]) },
      });
    }

    fx.light({ name: 'mist', pos: [0, footY], color: 'primary', intensity: 0.5 + 0.2 * p.mist, radius: 3 + p.cloud * 2 });
    fx.sound('rain', { loop: true, volume: Math.min(0.8, 0.3 + 0.1 * p.width + 0.05 * p.flow), pitch: 0.65 });
  },
});

