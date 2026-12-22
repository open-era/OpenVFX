import { defineEffect, ease } from '../../core/index.ts';
import { mistyThreadGhost } from '../../shapes/misty-thread-ghost.ts';

export default defineEffect({
  id: 'summon.misty-thread-ghost',
  title: 'Misty ghost with glowing threads',
  category: 'summon',
  use: 'Play at the centre of a haunting to let a misty spirit gather, trail luminous silk and unravel.',
  find: {
    en: ['misty ghost with glowing threads', 'spectral silk', 'floating apparition', 'ghostly filaments', 'wraith emerging from fog'],
    zh: ['缠绕发光丝线的雾状幽灵', '幽魂显形', '漂浮的鬼影', '灵体光丝', '雾中亡灵'],
  },
  events: ['spawn.enemy'],
  timing: 'once', duration: 2.4, extent: 1.94, extentMax: 2.65,
  kind: 'cord', objects: ['ghost'], elemental: true,
  params: {
    breadth: { default: 1, min: 0.76, max: 1.14, about: 'Width of the hood and the reach of both sleeves.' },
    count: { default: 7, min: 3, max: 11, about: 'Number of loose luminous threads.' },
    length: { default: 1, min: 0.64, max: 1.34, about: 'Length of silk hanging from each sleeve.' },
    curl: { default: 1, min: 0.35, max: 1.42, about: 'Sideways bend of the threads and the torn hem.' },
    speed: { default: 1, min: 0.5, max: 1.55, about: 'Pace of the ripples travelling down the veil.' },
    thickness: { default: 0.088, min: 0.052, max: 0.122, about: 'Width of each shining strand.' },
    haze: { default: 1, min: 0.58, max: 1.36, about: 'Size of the mist curls drifting around the spirit.' },
    gaze: { default: 1, min: 0.65, max: 1.45, about: 'Width of the two lights inside the cowl.' },
  },
  variants: {
    lantern: { about: 'A little amber spirit with just three thick trailing cords.', scale: 0.72, colors: ['#ffad49','#87263d','#ffdc78'], params: { count: 3, thickness: 0.085, gaze: 1.38 } },
    funeral: { about: 'A slow violet mourner draped in a long curtain of fine silk.', speed: 0.72, colors: ['#af87ff','#492880','#cabaff'], params: { length: 1.32, count: 11, thickness: 0.055, curl: 0.45 } },
    restless: { about: 'A sea-green phantom tosses short tangled strands as it appears.', colors: ['#43f5bf','#15628a','#b8ffdd'], params: { curl: 1.4, length: 0.73, speed: 1.5, breadth: 1.12, haze: 1.3 } },
    mirrorMist: { about: 'A ghostless veil of pale mist clears into a curtain of many fine cool strands.', colors: ['#86e4ff','#2c6f8d','#b5f3ff'], params: { count: 11, thickness: 0.052, length: 1.34, curl: 0.42, speed: 0.8, haze: 1.36, breadth: 1.06 }, parts: { ghost: { off: true }, mist: { colors: '#a8e9ff', size: 1.18, density: 1.2 } } },
  },
  build(fx) {
    const { breadth, count, length, curl, speed, thickness, haze, gaze } = fx.p as Record<'breadth' | 'count' | 'length' | 'curl' | 'speed' | 'thickness' | 'haze' | 'gaze', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const phase = (u: number) => 8 * speed * u;
    const bob = (u: number) => 0.067 * Math.sin(phase(u) - 1.5);
    const form = (u: number) => ease.outCubic(Math.min(1, u / 0.27)) * ease.outCubic(Math.min(1, Math.max(0, (0.89 - u) / 0.29)));
    const span = (u: number) => 1.75 * k * form(u);
    for (const x of [-0.68, 0, 0.68]) fx.sprites({
      name: 'mist', sprite: 'puff', count: Math.round(8 * fx.intensity), emit: 1.26, life: [0.55, 0.91],
      from: { shape: 'point', at: [x*k,-0.56*k] }, speed: [0.14*k, 0.46*k], gravity: -0.88*k, drag: 1.3,
      size: [0.17*k*haze, 0.38*k*haze], sizeOver: u => Math.sin(Math.PI*u), alpha: flat ? 0.65 : 0.51,
      color: ['secondary', 'primary', 'accent'], glow: 0.18,
    });
    fx.shape(mistyThreadGhost, {
      name: 'ghost', dur: 2.4, size: span, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
      p: { phase, bob, curl, breadth, gaze, haze },
    });
    const strands = Math.round(count);
    for (let i = 0; i < strands; i++) {
      const side = i % 2 ? -1 : 1;
      const lane = Math.floor(i/2) / Math.ceil(strands/2);
      const lag = i * 2.4;
      const path = (s: number, u: number): [number, number] => {
        const t = phase(u);
        const v = 1-s;
        const r = span(u);
        const wave = Math.sin(6.8*v - t + lag) * 0.13 + Math.sin(10*v + 0.7*t + lag) * 0.04;
        const x = 0.62*breadth + v*(0.17 - 0.87*lane) + curl*wave*Math.sin(2.5*v);
        const y = bob(u) + 0.132 + 0.06*Math.sin(t+1.1) - v*length*(0.78 + 0.19*lane + 0.055*Math.cos(lag));
        return [side*x*r, y*r];
      };
      const tail = (u: number) => Math.min(1, Math.max(0, 1 - u*3.8, (u-0.61)*3.7));
      const taper = (s: number) => 0.18 + 0.82*Math.sin(Math.PI*s);
      // Keep a broad halo on the outside cords and leave the crossing strands distinct.
      if (!flat && i < 4) fx.ribbon({
        name: 'threads', dur: 2.4, path, head: 1, tail, taper,
        width: u => 2.6*k*thickness*form(u), color: 'accent', alpha: 0.21, glow: 0.85,
      });
      fx.ribbon({
        name: 'threads', dur: 2.4, path, head: 1, tail, taper,
        width: u => k*thickness*form(u),
        color: ['secondary','accent','core'], glow: 0.82,
      });
    }
    fx.sprites({
      name: 'embers', sprite: 'mote', count: Math.round(3*count*fx.intensity), at: 0.24, emit: 1.2,
      life: [0.38,0.79], from: { shape: 'ring', r: 0.84*k }, speed: [0.07*k,0.49*k], gravity: -0.8*k,
      size: [0.032*k,0.074*k], sizeOver: u => Math.sin(Math.PI*u), color: ['accent','core','primary'], glow: 0.86,
    });
    fx.sound('hit', { volume: 0.16 });
  },
});
