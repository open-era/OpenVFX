import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { firePetal } from '../../shapes/pulsing-flower.ts';

type Control = 'radius' | 'petals' | 'width' | 'beats' | 'squeeze' | 'curl' | 'heart' | 'wisps';

export default defineEffect({
  id: 'fire.pulsing-flower',
  title: 'Pulsing flower of fire',
  category: 'fire',
  use: 'Place at the foot of a fire shrine to suspend a flower of flames that tightens and brightens with each beat.',
  find: {
    en: ['pulsing flower of fire', 'breathing flame blossom', 'contracting fire petals', 'burning lotus'],
    zh: ['脉动的火焰花', '呼吸般开合的火莲', '收缩发亮的火焰花瓣'],
  },
  events: ['fire.burn'],
  kind: 'flame', objects: [], elemental: true,
  timing: 'loop', duration: 2, release: 0.55,
  center: [0, 1.68], extent: 1.92, extentMax: 2.32,
  params: {
    radius: { default: 1.46, min: 1, max: 1.64, about: 'Reach of the open petals in units.' },
    petals: { default: 7, min: 5, max: 9, about: 'Number of flames around the heart.' },
    width: { default: 0.94, min: 0.7, max: 1.12, about: 'Fullness of the flame cups.' },
    beats: { default: 2, min: 1, max: 3, about: 'Contractions per two seconds.' },
    squeeze: { default: 0.32, min: 0.12, max: 0.46, about: 'Fraction of the open reach pulled in at peak heat.' },
    curl: { default: 0.24, min: 0.06, max: 0.37, about: 'Sideways twist of the burning tips.' },
    heart: { default: 0.19, min: 0.12, max: 0.26, about: 'Size of the central bud relative to the flower.' },
    wisps: { default: 12, min: 4, max: 20, about: 'Flame wisps shed per petal each second.' },
  },
  variants: {
    poppy: { about: 'Five broad red flames breathe slowly above a large golden heart.', colors: ['#ff531d', '#a71832', '#ffbc21'], params: { petals: 5, width: 1.1, beats: 1, heart: 0.25 } },
    frostLotus: { about: 'Nine slender blue flames hold a shallow, steady pulse.', colors: ['#39afff', '#3943c3', '#87fcff'], params: { petals: 9, width: 0.74, squeeze: 0.16, curl: 0.09 } },
    fever: { about: 'A small, restless bloom snaps shut in three quick beats.', params: { radius: 1.12, petals: 6, beats: 3, squeeze: 0.45, curl: 0.36, wisps: 19 } },
  },
  build(fx) {
    const { radius, petals, width, beats, squeeze, curl, heart, wisps } = fx.p as Record<Control, number>;
    const n = Math.round(petals);
    const y = 1.68;
    const r = radius * Math.pow(fx.intensity, 0.22);
    const calm = fx.reduced;
    const start = fx.rand.range(-0.2, 0.2);
    const cycles = calm ? 1 : Math.round(beats);
    const pulse = (u: number) => {
      const wave = 0.5 - 0.5 * Math.cos(TAU * u * cycles);
      return calm ? 0.25 + wave * 0.32 : wave * wave;
    };
    const close = { size: keys([0, 1], [0.22, 0.8], [0.73, 0], [1, 0]) };
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'radiance', pos: [0, y], size: u => r * (1.18 - 0.18 * pulse(u)),
        color: 'secondary', color2: 'primary', alpha: u => 0.27 + 0.44 * pulse(u), glow: 0.7, close,
      });
    }

    // Each petal has its own radial axis. As it shortens it thickens towards the viewer.
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + start + TAU * i / n;
      const xAxis = Math.cos(a), yAxis = Math.sin(a);
      const phase = fx.rand.angle();
      const length = r * fx.rand.range(0.94, 1.04);
      const reach = (u: number) => length * (1 - squeeze * pulse(u));
      const breadth = r * width * 1.76 / n;
      const depth = 1.05 + 0.36 * Math.cos(2 * a);
      fx.volume({
        name: 'petals', material: 'fire', fallback: firePetal,
        pos: u => [0.54 * reach(u) * xAxis, y + 0.54 * reach(u) * yAxis],
        size: [u => 1.23 * breadth * (1 - 0.45 * squeeze * pulse(u)), u => 0.58 * reach(u)], rot: a - Math.PI / 2,
        thickness: u => depth + 0.48 * pulse(u), density: u => 1.03 + 0.45 * pulse(u),
        turbulence: 0.46 + curl, flow: calm ? 0.2 : 0.64,
        color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.32,
        alpha: u => 0.84 + 0.16 * pulse(u),
        p: { phase: u => phase + TAU * u * (calm ? 2 : 4), heat: pulse, curl: curl * (calm ? 0.4 : 1), burn: 1 },
        close: {
          size: keys([0, 1], [0.48, 0.84], [0.8, 0]),
          p: { burn: keys([0, 1], [0.18, 0.91], [0.63, 0]) },
          alpha: keys([0, 1], [0.36, 1], [0.7, 0]),
        },
      });
      // Alternate venting tips with quiet ones, leaving gaps between the escaping strands.
      if (i % 2 === 0 && i < n - 1) {
        const x = xAxis * length * 0.48, h = y + yAxis * length * 0.48;
        fx.sprites({
          name: 'wisps', sprite: 'puff', rate: wisps * fx.intensity, life: [0.24, 0.5],
          from: { shape: 'disc', at: [x, h], r: breadth * 0.48 },
          flight: { from3d: { shape: 'sphere', at: [x, h, 0.14 * r * Math.sin(2 * a)], r: breadth * 0.5 }, tilt: 0.32, flowZ: 0.18 },
          dir: a, spread: 0.52, speed: [0.65 * r, 1.13 * r], gravity: -0.95, drag: 0.6,
          size: [0.11 * breadth / fx.look.chunk, 0.32 * breadth / fx.look.chunk], aspect: [1.35, 2], rot: 'velocity',
          sizeOver: keys([0, 0], [0.24, 1], [0.62, 0.61], [1, 0]),
          color: ['accent', 'primary', 'secondary'], glow: 0.58, close: { size: keys([0, 1], [0.31, 0]) },
        });
      }
    }
    fx.shape(disc, {
      name: 'heart', pos: [0, y], size: u => r * heart * (1.04 + 0.16 * pulse(u)),
      color: 'accent', color2: 'core', glow: 0.64, p: { radius: 0.82, hole: -0.1 },
      close: { size: keys([0, 1], [0.41, 1.12], [0.85, 0]) },
    });
    fx.sound('fire', { loop: true, volume: 0.28, pitch: 1.1 });
  },
});
