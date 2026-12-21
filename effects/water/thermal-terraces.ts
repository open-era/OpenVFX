import { defineEffect } from '../../core/index.ts';
import { terrace } from '../../shapes/thermal-terraces.ts';

export default defineEffect({
  id: 'water.thermal-terraces',
  title: 'Colour-changing hot springs',
  category: 'water',
  use: 'Place at the centre of a healing spring to send a wave of colour down steaming mineral terraces.',
  find: {
    en: ['stepped hot springs change color', 'terraced thermal pools', 'steaming mineral springs', 'rainbow travertine pools', 'hot spring hue cascade'],
    zh: ['梯田温泉变色', '彩色钙华池', '阶梯式温泉', '温泉蒸汽', '温泉池逐层变色'],
  },
  events: ['buff.regen', 'heal'],
  timing: 'loop', duration: 6, release: 0.65,
  extent: 2.65, extentMax: 3.6,
  kind: 'liquid', objects: ['limestone'], elemental: true,
  params: {
    tiers: { default: 4, min: 3, max: 5, about: 'Number of spring basins down the slope.' },
    radius: { default: 2.18, min: 1.6, max: 2.8, about: 'Half-width of the lowest terrace.' },
    spacing: { default: 0.83, min: 0.65, max: 1.02, about: 'Distance between neighbouring vents along the ground.' },
    lip: { default: 0.12, min: 0.065, max: 0.21, about: 'Width of the pale mineral shelf around the water.' },
    lag: { default: 0.23, min: 0.09, max: 0.34, about: 'Fraction of a colour cycle between adjacent pools.' },
    steam: { default: 8, min: 3, max: 16, about: 'Steam puffs per second from each warm pool.' },
    buoyancy: { default: 1.6, min: 0.65, max: 2.6, about: 'Upward acceleration of the vapour.' },
    ripple: { default: 0.85, min: 0.32, max: 1.5, about: 'Strength of bright ripples around the vents.' },
  },
  variants: {
    turquoise: { about: 'Broad turquoise pools with thick chalk lips for a quiet mountain spa.',
      colors: ['#24ddc3', '#1469a3', '#95f7df', '#fff8e5'], params: { tiers: 3, radius: 2.6, lip: 0.18, steam: 4 }, speed: 0.72 },
    sulphur: { about: 'Close amber and copper steps send up dense plumes in a volcanic field.',
      colors: ['#ffd052', '#d24d25', '#93be5c', '#fff5c2'], params: { tiers: 5, spacing: 0.71, steam: 15, buoyancy: 2.25, radius: 1.86 } },
    moonwell: { about: 'A narrow chain of violet and blue pools pulses under the moon.',
      colors: ['#7775ff', '#36328c', '#e994ff', '#e3fbff'], params: { radius: 1.68, spacing: 1, lag: 0.32, ripple: 1.4 }, speed: 1.2 },
  },
  build(fx) {
    const { tiers, radius, spacing, lip, lag, steam, buoyancy, ripple } = fx.p as Record<
      'tiers' | 'radius' | 'spacing' | 'lip' | 'lag' | 'steam' | 'buoyancy' | 'ripple', number>;
    const count = Math.round(tiers);
    const k = Math.sqrt(fx.intensity);
    const bend = fx.rand.next() * Math.PI * 2;
    const motion = fx.reduced ? 0.25 : 1;
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const x = Math.sin(bend + i * 1.8) * (0.36 - 0.2 * f) * k;
      const away = (0.5 - f) * (count - 1) * spacing * k;
      const width = radius * k * (0.64 + 0.36 * f);
      const depth = spacing * k * (0.98 + 0.19 * f);
      const seed = fx.rand.next() * 6.28;
      const vent = (fx.rand.next() - 0.5) * 0.62;
      const pool = {
        space: 'ground' as const, pos: [x, away] as const, size: [width, depth] as const,
        close: { size: (u: number) => Math.max(0, 1 - ((1.35 + 0.24*f)*u) ** 2) }, glow: 0,
      };
      const p = { seed, lip, phase: lag * i, vent, ripple, motion };
      fx.shape(terrace, { ...pool, name: 'limestone', color: 'core', color2: 'secondary', color3: 'primary', p: { ...p, pass: 0 } });
      fx.shape(terrace, { ...pool, name: 'pools', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...p, pass: 1 } });
      fx.field({
        name: 'steam', space: 'ground', sprite: 'puff', rate: steam * fx.intensity, life: [0.65, 1],
        from3d: { shape: 'box', w: width * 0.26, h: 0.16*depth, d: 0.06*k, at: [x + vent*width, away + 0.1*depth, 0.04*k] },
        speed: [0.03*k, 0.12*k], gravity: -0.7*buoyancy*k*motion, gravityZ: buoyancy*k*motion, drag: 0.62,
        flow: { strength: 0.13*k*motion, z: 0.08*k, scale: 2, scroll: 1 },
        size: [0.15*k, 0.31*k], aspect: [1.15, 1.65], rot: [1.27, 1.87],
        sizeOver: u => Math.sin(Math.PI*u) * (0.55+1.3*u),
        color: ['primary', 'core', 'core'], alpha: fx.look.solid ? 0.32 : 0.62, alphaOver: u => 1-u*u, glow: 0.1,
        close: { size: u => Math.max(0, 1-3*u) },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.82 });
  },
});
