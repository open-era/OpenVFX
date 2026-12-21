import { clamp01, defineEffect, keys, type Fx } from '../../core/index.ts';
import { goldBuff } from '../../shapes/gold-scratch-polish.ts';

type Control = 'length' | 'height' | 'scratches' | 'depth' | 'pad' | 'shine' | 'stroke';

function polish(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, height, scratches, depth, pad, shine, stroke } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const grain = fx.rand.next();
    const tilt = fx.rand.range(0.08, 0.21);
    const open = keys([0, 0], [0.05, 0.85], [0.1, 1], [0.81, 1], [0.88, 0.74], [0.97, 0]);
    const travel = (u: number) => {
      const t = clamp01((u - 0.11) / stroke);
      return t * (0.45 + 0.55 * t * (3 - 2 * t));
    };
    const finish = (u: number) => clamp01((u - 0.11 - stroke * 0.9) / 0.22);
    const rub = (u: number) => calm ? 0 : 0.086 * Math.sin(17 * travel(u) + grain);
    // In the painted pass the wall is centred at -0.02 and the working face at +0.035.
    // Raise both from the same lower edge as the clipped-corner casting opens.
    const scale = (u: number) => k * open(u);
    const foot = 0.74 * height;
    const casting = (x: number, y: number, cy: number) => {
      const dx = (x - 0.14) * length, dy = (y - 0.14) * height;
      const mid = foot + cy * height;
      const w = x * length, h = y * height;
      return [[-dx, mid - h], [dx, mid - h], [w, mid - dy], [w, mid + dy],
        [dx, mid + h], [-dx, mid + h], [-w, mid + dy], [-w, mid - dy]] as const;
    };
    // Keep the gouges tight against the satin while the fold rides above it.
    const layers = [[0, 'bullion', 0.204], [4, 'satin', 0.207], [1, 'scratches', 0.21],
      [2, 'cloth', 0.25], [3, 'glints', 0.28]] as const;
    for (const [pass, name, z] of layers) {
      const tinted = fx.recoloured(name);
      const body = tinted ? 'primary' : 'gold';
      const shadow = tinted ? 'secondary' : 'gold';
      const highlight = tinted ? 'accent' : 'core';
      if (pass === 0) {
        const ingot = { name, dur: fx.duration, size: scale, color: body, color2: shadow,
          color3: highlight, fallback: 'none', emissive: 0 } as const;
        fx.mesh({ ...ingot, geometry: { kind: 'extrude', outline: casting(0.92, 0.72, -0.02),
          depth: height * 0.38, bevel: height * 0.021 } });
        fx.mesh({ ...ingot, geometry: { kind: 'extrude', outline: casting(0.895, 0.645, 0.035),
          depth: height * 0.4, bevel: height * 0.016 } });
      }
      fx.shape(goldBuff, {
        name, dur: fx.duration, facing: 'upright',
        pos: u => [0, foot * scale(u), height * z * scale(u)],
        size: [u => length * k * open(u), u => height * k * open(u)],
        color: pass === 0 ? body : pass === 2 ? 'secondary' : pass === 3 ? highlight : shadow,
        color2: pass === 2 ? 'primary' : pass === 4 ? body : shadow,
        color3: highlight, glow: pass === 3 ? 0.32 : 0,
        p: { pass, grain, tilt, travel, finish, rub, count: scratches, depth, pad, shine },
      });
    }
    fx.sound('sparkle', { at: fx.duration * (0.12 + stroke), pitch: 1.13, volume: 0.16 });
  };
}

export default defineEffect({
  id: 'ambient.gold-scratch-polish', category: 'ambient', title: 'Polishing scratches out of gold',
  use: 'Centre on a gold bar during restoration to wipe away the scored lines and reveal a mirror finish.',
  find: {
    en: ['polishing scratches out of gold', 'buffing scratches off bullion', 'gold bar scratch removal', 'polishing cloth on metal', 'restore scratched gold to a mirror shine'],
    zh: ['抛光去除黄金划痕', '擦亮金条', '金属划痕修复', '抛光布擦拭黄金', '黄金镜面抛光'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.6, center: [0, 1.35], extent: 2.5, extentMax: 3.1,
  kind: 'sweep', objects: ['bullion', 'satin', 'cloth'],
  params: {
    length: { default: 2.38, min: 1.85, max: 3, about: 'Half length of the work area along the buffing pass.' },
    height: { default: 1.88, min: 1.45, max: 2.2, about: 'Half height of the work area across the bar.' },
    scratches: { default: 7, min: 3, max: 8, about: 'Number of scored grooves on the unpolished side.' },
    depth: { default: 0.018, min: 0.009, max: 0.026, about: 'Width of the dark cut and its raised lip relative to the work height.' },
    pad: { default: 0.18, min: 0.12, max: 0.26, about: 'Half width of the folded cloth in bar lengths from centre to end.' },
    shine: { default: 0.85, min: 0.42, max: 1, about: 'Contrast of the reflected window and size of the final glints.' },
    stroke: { default: 0.53, min: 0.35, max: 0.62, about: 'Fraction of the play spent wiping from left to right.' },
  },
  variants: {
    fineBuff: { about: 'A slim cloth gives lightly marked gold a quick high polish.', speed: 1.25,
      params: { scratches: 3, depth: 0.011, pad: 0.12, shine: 1, stroke: 0.39 } },
    roseGold: { about: 'A broad slow pass lifts deep scuffs from a rose gold ingot.',
      colors: ['#f69265', '#863c30', '#ffe4c3'], params: { scratches: 8, depth: 0.026, stroke: 0.62, pad: 0.25 } },
    silverPlate: { about: 'A tall silver plate clears to a cool satin finish without a visible cloth.',
      colors: ['#a8c8df', '#425470', '#f4fcff'], params: { height: 2.19, length: 1.9, shine: 0.52 }, parts: { cloth: { off: true } } },
  },
  build: polish(false), reduced: polish(true),
});
