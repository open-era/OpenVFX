import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { drawerCabinet, drawerFront, drawerTray } from '../../shapes/sliding-drawer.ts';

const DUR = 1.2;
const clamp = clamp01;
type Controls = 'slide' | 'drawerSize' | 'copies' | 'trail' | 'openTime' | 'overshoot' | 'streakWidth' | 'motes';

function slideDrawer(fx: Fx) {
  const p = fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const { slide, drawerSize, trail, openTime, overshoot, streakWidth } = p;
  const copies = calm ? 2 : Math.max(1, Math.round(p.copies));
  const motes = calm ? Math.min(p.motes, 4) : p.motes;
  const size = drawerSize;
  const grain = fx.rand.range(0, 6.28);
  const wobble = fx.rand.range(0.85, 1.15);

  const travel = slide * k;
  const open = Math.max(0.26, openTime);
  const curve = (t: number): number => {
    const u = clamp(t / open);
    const base = ease.outCubic(u);
    const bump = Math.sin(Math.PI * clamp((u - 0.55) / 0.45));
    return base + (calm ? 0 : overshoot) * bump;
  };
  const xAt = (t: number): number => travel * curve(t);
  const exit = (t: number): number => 1 - ease.smooth(clamp((t - 0.68 * DUR) / (0.28 * DUR)));
  const ghostOut = (t: number): number => ease.smooth(clamp((0.95 * DUR - t) / (0.45 * DUR)));

  const bayY = -0.53 * k;
  const bayLeft = -0.74 * k;
  const frontHalfW = 0.872 * size * k;
  const quadHalfW = 0.94 * size * k;
  const quadHalfH = 0.4 * size * k;
  const trayHalfH = 0.205 * size * k;

  const trayRange = (t: number): [number, number] => {
    const frontLeft = xAt(t) - frontHalfW;
    const xR = frontLeft + 0.06 * size * k;
    const xL = Math.max(bayLeft + 0.03 * k, frontLeft - 1.15 * size * k);
    return [xL, xR];
  };
  const trayHalf = (t: number): number => {
    const [xL, xR] = trayRange(t);
    return Math.max(0, (xR - xL) * 0.5);
  };

  // ---- the cabinet carcass, standing behind the drawer
  fx.shape(drawerCabinet, {
    name: 'cabinet', dur: DUR,
    size: (u) => (flat ? k * exit(u * DUR) : k),
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: (u) => (flat ? 1 : exit(u * DUR)), glow: 0.05,
    p: { grain },
  });

  // ---- speed streaks running back into the bay while the drawer moves
  const streakDur = open * 0.72 + 0.16;
  for (let i = 0; i < 3; i += 1) {
    const laneY = bayY + (i - 1) * 0.28 * size * k;
    const len = (0.95 + 0.15 * wobble) * size * k * (i === 1 ? 0.8 : 1);
    fx.ribbon({
      name: 'streaks', dur: streakDur, segments: 10,
      path: (s, u) => {
        const t = u * streakDur;
        const frontLeft = xAt(t) - frontHalfW;
        const head = Math.max(bayLeft + 0.06 * k, frontLeft + 0.05 * k);
        const tail = Math.max(bayLeft + 0.02 * k, head - len * clamp(t / Math.max(0.05, open)));
        return [tail + (head - tail) * s, laneY] as const;
      },
      width: (u) => {
        const t = u * streakDur;
        const env = ease.out(clamp(t / 0.08)) * (1 - ease.smooth(clamp((t - open * 0.72) / 0.16)));
        return streakWidth * k * (i === 1 ? 0.55 : 1) * env;
      },
      taper: (s) => Math.sin(Math.PI * s) ** 0.65,
      color: ['secondary', 'primary', 'core'], glow: 0.45,
    });
  }

  // ---- the drawer tray emerging from the bay (part of the drawer object)
  fx.shape(drawerTray, {
    name: 'drawer', dur: DUR,
    pos: (u) => {
      const [xL, xR] = trayRange(u * DUR);
      return [(xL + xR) * 0.5, bayY] as const;
    },
    size: [
      (u) => (trayHalf(u * DUR) + 0.28 * trayHalfH) * (flat ? exit(u * DUR) : 1),
      (u) => trayHalfH * (flat ? exit(u * DUR) : 1),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: (u) => (flat ? 1 : exit(u * DUR)), glow: 0.06,
  });

  // ---- ghost copies of the drawer front, trailing along the slide
  for (let i = copies; i >= 1; i -= 1) {
    const frac = i / copies;
    const delay = trail * 0.5 * frac;
    const shrink = 1 - 0.2 * frac;
    const strength = 0.85 - 0.45 * frac;
    const behind = 1 - 0.85 * frac;
    const lift = 0.12 * frac * size * k;
    fx.shape(drawerFront, {
      name: 'ghosts', dur: DUR,
      pos: (u) => {
        const t = u * DUR;
        return [xAt(Math.max(0, t - delay)) * behind, bayY + lift] as const;
      },
      size: [
        (u) => quadHalfW * shrink * (flat ? ghostOut(u * DUR) : 1),
        (u) => quadHalfH * shrink * (flat ? ghostOut(u * DUR) : 1),
      ],
      color: 'accent', color2: 'secondary', color3: 'primary',
      alpha: (u) => (flat ? 1 : strength * ghostOut(u * DUR)), glow: 0.35,
    });
  }

  // ---- the solid drawer front, leading the slide (part of the drawer object)
  fx.shape(drawerFront, {
    name: 'drawer', dur: DUR,
    pos: (u) => [xAt(u * DUR), bayY] as const,
    size: [
      (u) => quadHalfW * (flat ? exit(u * DUR) : 1),
      (u) => quadHalfH * (flat ? exit(u * DUR) : 1),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: (u) => (flat ? 1 : exit(u * DUR)), glow: 0.12,
  });

  // ---- dust motes kicked off the bottom of the bay
  const count = Math.round(motes * fx.intensity);
  if (count > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', count, at: 0.05, emit: Math.max(0.1, open * 0.72),
      life: [0.28, 0.55],
      from: { shape: 'box', w: 0.9 * size * k, h: 0.08 * size * k, at: [0.12 * k, bayY - 0.3 * k] },
      dir: Math.PI * 0.38, spread: 1.3, speed: [0.7, 2.5],
      gravity: 3.2, drag: 1.6, size: [0.035 * k, 0.08 * k],
      sizeOver: (u) => 1 - u * 0.7, alphaOver: fade(0.08, 0.55),
      spin: [-3, 3], color: ['core', 'primary', 'accent'], glow: 0.55,
    });
  }

  fx.sound('whoosh', { volume: 0.42, pitch: 0.82 });
  fx.sound('click', { at: open, volume: 0.32, pitch: 0.92 });
}

export default defineEffect({
  id: 'trail.drawer-afterimages',
  title: 'Sliding drawer afterimages',
  category: 'trail',
  use: 'Play at the front of a chest of drawers as one drawer slides open, leaving fading ghost outlines of its front behind it.',
  find: {
    en: ['sliding drawer ghost trail', 'cabinet drawer afterimages', 'drawer pull motion echoes', 'sliding drawer speed lines', 'wooden drawer opening with afterimages'],
    zh: ['抽屉滑动残影', '拉开的抽屉拖影', '柜子抽屉残影', '抽屉滑出残影'],
  },
  events: ['chest.open'],
  timing: 'once', duration: DUR, extent: 1.7, extentMax: 2.75, center: [0.62, 0],
  kind: 'echo', objects: ['cabinet', 'drawer'],
  params: {
    slide: { default: 1.3, min: 0.6, max: 1.9, about: 'Distance in units the drawer slides out of its bay.' },
    drawerSize: { default: 1, min: 0.85, max: 1.2, about: 'Size of the drawer front and tray relative to the cabinet.' },
    copies: { default: 3, min: 2, max: 7, about: 'Number of ghost copies trailing the drawer.' },
    trail: { default: 0.3, min: 0.16, max: 0.46, about: 'Seconds of the slide kept as a ghost trail behind the drawer.' },
    openTime: { default: 0.5, min: 0.3, max: 0.64, about: 'Seconds the drawer takes to slide fully open.' },
    overshoot: { default: 0.08, min: 0, max: 0.2, about: 'How far the drawer overshoots its stop before settling, as a share of the slide; 0 for a dead stop.' },
    streakWidth: { default: 0.07, min: 0.025, max: 0.14, about: 'Thickness of the speed streaks beside the drawer.' },
    motes: { default: 10, min: 0, max: 24, about: 'Dust motes kicked off the bay as the drawer slides; 0 for none.' },
  },
  variants: {
    express: {
      about: 'A quick slam with a long amber trail of six ghost outlines.',
      speed: 1.3, colors: ['#ffb347', '#8a3d1c', '#fff0b8'],
      params: { slide: 1.7, copies: 6, trail: 0.4, openTime: 0.34, streakWidth: 0.09 },
    },
    heavy: {
      about: 'A tall slow teal drawer that thuds open with two thick ghosts and more dust.',
      speed: 0.8, colors: ['#3fe0c8', '#1d4f63', '#b7fff0'],
      params: { drawerSize: 1.15, slide: 1, copies: 2, trail: 0.22, openTime: 0.6, overshoot: 0.16, streakWidth: 0.12, motes: 18 },
    },
    afterglow: {
      about: 'A slow replay with seven long violet afterimages hanging in the air.',
      speed: 0.72, colors: ['#c77dff', '#5a2a8a', '#f0d9ff'],
      params: { copies: 7, trail: 0.44, openTime: 0.56, slide: 1.45, motes: 4 },
    },
    dusty: {
      about: 'A brief dusty tug with two pale copies and a big cloud of motes.',
      colors: ['#d9b382', '#6d5336', '#fff2cc'],
      params: { slide: 0.85, copies: 2, trail: 0.2, openTime: 0.36, motes: 22, streakWidth: 0.05 },
    },
  },
  build(fx) { slideDrawer(fx); },
});
