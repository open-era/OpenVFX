import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { crank, varnishStar } from '../../shapes/polished-wooden-crank-glint.ts';

export default defineEffect({
  id: 'light.polished-wooden-crank-glint',
  title: 'Polished wooden crank glint',
  category: 'light',
  use: 'Centre on a winding mechanism when a turn of its wooden crank catches the light and reveals the handle.',
  find: {
    en: ['polished wooden crank glint', 'varnished hand crank catching light', 'wooden winding handle sparkle', 'shine on a lacquered crank arm', 'light sweeping over a turned wooden grip'],
    zh: ['抛光木摇柄闪光', '木质手摇曲柄反光', '光掠过上漆的木把手', '木摇把亮斑'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.6, extent: 1.85, extentMax: 2.55,
  kind: 'glints', objects: ['crank'],
  params: {
    radius: { default: 1.7, min: 1.12, max: 2.12, about: 'Scale of the crank and the reflected light together.' },
    breadth: { default: 0.138, min: 0.098, max: 0.19, about: 'Half-width of the carved arm at its ends.' },
    grip: { default: 0.176, min: 0.128, max: 0.224, about: 'Thickness of the turned wooden handle.' },
    rings: { default: 4, min: 2, max: 7, about: 'Number of grain bands across the grip.' },
    turn: { default: 0.4, min: 0.12, max: 0.64, about: 'Clockwise travel of the crank in radians.' },
    beam: { default: 0.206, min: 0.102, max: 0.33, about: 'Breadth of the divided window reflection.' },
    sweep: { default: 0.94, min: 0.66, max: 1.08, about: 'Time in seconds for the glint to run from pivot to grip.' },
    flare: { default: 0.44, min: 0.24, max: 0.61, about: 'Reach of the star points where the varnish catches the light.' },
  },
  variants: {
    walnut: { about: 'A slow, narrow gleam picks out the dense grain of a dark walnut winch.', colors: ['#ac592f', '#521f17', '#ffc779', '#fff9dc'], params: { rings: 6, breadth: 0.187, turn: 0.18, sweep: 1.08, beam: 0.13 } },
    maple: { about: 'A wide cream reflection crosses a slim maple crank as it winds forward.', colors: ['#f6c273', '#9a5023', '#fff4c1', '#ffffff'], params: { rings: 2, breadth: 0.104, grip: 0.139, turn: 0.62, beam: 0.31, sweep: 0.77 } },
    redLacquer: { about: 'Bright pinpoints race across a stout red lacquer grip.', colors: ['#dd3826', '#551333', '#ffb34a', '#fffdeb'], params: { grip: 0.216, turn: 0.29, flare: 0.58, sweep: 0.67 } },
  },
  build(fx) {
    const { radius, breadth, grip, rings, turn, beam, sweep, flare } = fx.p as Record<'radius' | 'breadth' | 'grip' | 'rings' | 'turn' | 'beam' | 'sweep' | 'flare', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const open = keys([0, 0], [0.13, 1], [0.82, 1], [0.976, 0]);
    const start = 0.215;
    const angle = (time: number) => 0.57 + turn * (fx.reduced ? 0.45 : 1 - ease.smooth(clamp01((time - start) / sweep)));
    const phase = fx.rand.next() * Math.PI * 2;
    const stock = { breadth, grip, rings: Math.round(rings), phase, beam };
    const tinted = fx.recoloured('crank');
    fx.shape(crank, {
      name: 'crank', dur: fx.duration, size: u => scale * ease.smooth(open(u)), glow: 0,
      color: tinted ? 'primary' : 'gold', color2: 'secondary', color3: tinted ? 'accent' : 'core',
      p: { ...stock, stain: tinted ? 1 : 0, angle: u => angle(u * fx.duration) },
    });
    const shine = fx.recoloured('sheen');
    fx.shape(crank, {
      name: 'sheen', at: start, dur: sweep, size: scale, glow: 0.42,
      color: shine ? 'secondary' : 'gold', color2: shine ? 'accent' : 'core', color3: shine ? 'core' : 'light',
      p: { ...stock, angle: u => angle(start + u * sweep), shine: 1,
        sweep: u => fx.reduced ? 0.68 : -0.69 + u * 3.03,
        beam: u => fx.reduced ? beam * Math.sin(Math.PI * u) ** 2 + 0.0001 : beam },
    });
    // Follow the reflected band in local wood coordinates as the pin swings round the boss.
    const tilt = 0.1 + 0.28 * fx.rand.next();
    const catches = [[-0.19, 0.52], [0.68, 0.93], [1.24, 0.47], [1.58, 0.85]] as const;
    const recolour = fx.recoloured('glints');
    for (const [distance, strength] of fx.reduced ? [catches[1]] : catches) {
      const peak = (distance + 0.69) / 3.03;
      const span = 0.19 + 0.17 * strength;
      const onset = peak - 0.43 * span;
      const length = scale * flare * strength * (fx.reduced ? 0.53 : 1);
      fx.shape(varnishStar, {
        name: 'glints', at: start + sweep * onset, dur: sweep * span,
        size: keys([0, 0], [0.43, length], [0.57, 0.84 * length], [1, 0]),
        rot: u => tilt + (fx.reduced ? 0 : 0.39 * u), glow: 0.64,
        color: recolour ? 'primary' : 'core', color2: recolour ? 'accent' : 'gold', color3: recolour ? 'core' : 'light',
        pos: u => {
          if (distance < 0) return [scale * -0.61, scale * -0.148];
          const a = angle(start + sweep * (onset + u * span));
          const along = Math.min(distance, 1.04);
          const cross = distance < 1 ? breadth * 0.61 : 0;
          const x = -0.48 + along * Math.cos(a) - cross * Math.sin(a);
          const y = -0.37 + along * Math.sin(a) + cross * Math.cos(a);
          if (distance < 1) return [scale * x, scale * y];
          const h = distance - 1.04 + 0.14 * grip;
          return [scale * (x + 0.342 * h - 0.38 * grip), scale * (y - 0.94 * h - 0.138 * grip)];
        },
      });
    }
    fx.sound('chime', { at: start + sweep * 0.452, volume: 0.16, pitch: 1.32 });
  },
});
