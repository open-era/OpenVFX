import { defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { frozenLip, pendantIce } from '../../shapes/pendant-ice.ts';

const turn = Math.PI * 2;
const close = { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 };

export default defineEffect({
  id: 'ice.swaying-icicles', title: 'Swaying icicles dripping meltwater', category: 'ice',
  use: 'Place at the lip of a frozen roof or cave to let the thawing icicles swing and shed drops in a breeze.',
  find: {
    en: ['swaying icicles dripping meltwater', 'swinging ice pendants', 'icy eaves dripping', 'melting icicle tips', 'cave thaw'],
    zh: ['摇摆的冰柱滴水', '屋檐冰凌融化', '冰锥随风摆动', '冰洞滴水'],
  },
  events: ['weather.snow'], kind: 'drops', objects: ['ledge', 'icicles'], elemental: true,
  timing: 'loop', duration: 3, release: 0.52, attack: 0.12,
  extent: 2.05, center: [0, -1.67], extentMax: 2.65,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of icicles along the lip.' },
    span: { default: 3, min: 2.3, max: 3.7, about: 'Distance between the outer roots.' },
    length: { default: 1.88, min: 1.2, max: 2.35, about: 'Length of the longest ice pendant.' },
    width: { default: 0.31, min: 0.2, max: 0.4, about: 'Half-width at the broad frozen root.' },
    sway: { default: 0.29, min: 0.07, max: 0.43, about: 'Peak swing angle in radians.' },
    bead: { default: 0.102, min: 0.065, max: 0.14, about: 'Radius of a ripe drop at the tip.' },
    gather: { default: 0.83, min: 0.44, max: 1.32, about: 'Seconds for a bead of water to gather before release.' },
  },
  variants: {
    cavern: { about: 'Three heavy pendants move slowly under a cavern roof.', speed: 0.69, params: { count: 3, length: 2.3, width: 0.39, sway: 0.13 } },
    fringe: { about: 'A close fringe of short, thin needles leaks fine drops.', params: { count: 7, length: 1.25, width: 0.22, bead: 0.07 } },
    gust: { about: 'A gust rocks the ice wide and shakes off fat beads.', speed: 1.22, params: { sway: 0.42, bead: 0.14, gather: 0.48, span: 3.6 } },
  },
  build(fx) {
    const { count, span, length, width, sway, bead, gather } = fx.p as Record<
      'count' | 'span' | 'length' | 'width' | 'sway' | 'bead' | 'gather', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const swing = sway * (fx.reduced ? 0.19 : 1);
    const lip = (s: number) => k * (0.048 * Math.sin(15 * s + phase) + 0.034 * Math.cos(27 * s));
    const reach = k * (span + 2.1 * width);
    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1) - 0.5;
      const root = lane * span * k;
      const top = lip(0.5 + root / reach);
      const long = i === Math.floor(n / 2);
      const h = length * k * (long ? 1 : fx.rand.range(0.53, 0.88));
      const half = Math.min(width, span * 0.54 / (n - 1)) * k * fx.rand.range(0.84, 1.08);
      const angle = phase - 1.4 * lane + fx.rand.range(-0.2, 0.2);
      const grain = fx.rand.next();
      const depth = fx.rand.range(-0.14, 0.14) * k;
      // Rotate a rigid length about the eave in two planes. The ice face follows its xy projection.
      const tilt = (u: number) => swing * Math.sin(2 * turn * u + angle);
      const pitch = (u: number) => swing * 0.48 * Math.cos(2 * turn * u + angle);
      const projected = (u: number) => h * Math.cos(pitch(u));
      const tipX = (u: number) => root + projected(u) * Math.sin(tilt(u));
      const tipY = (u: number) => top - projected(u) * Math.cos(tilt(u));
      fx.shape(pendantIce, {
        name: 'icicles', pos: u => [(root + tipX(u)) / 2, (top + tipY(u)) / 2],
        rot: tilt, size: [half, u => projected(u) / 1.8], close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
        p: { grain, turn: u => tilt(u) * 2.7 },
      });
      const r = bead * k * fx.rand.range(0.92, 1.07);
      const release = (0.07 + ((i * 0.618 + grain * 0.15) % 1) * 0.87) * 1.5;
      const wet = (u: number) => Math.max(0, 1 - ((release + 3 - u * 3) % 1.5) / gather);
      const radius = (u: number) => r * ease.out(wet(u));
      fx.shape(disc, {
        name: 'beads', close, pos: u => [tipX(u), tipY(u) - radius(u) * (wet(u) - 0.32)],
        size: [u => 2 * radius(u), u => 2 * radius(u) * (1 + 0.42 * wet(u) ** 3)],
        color: 'primary', color2: 'core', p: { radius: 0.47, hole: -0.3, bloom: 0 }, glow: 0.28,
      });
      const t = release / 3;
      const x = tipX(t), y = tipY(t) - r, z = depth + h * Math.sin(pitch(t));
      const vx = (tipX(t + 0.001) - tipX(t - 0.001)) / 0.006;
      fx.sprites({
        name: 'drops', at: release, dur: 1.5, close, sprite: 'disc', count: 1,
        from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, z], r: 0.012 * k }, tilt: -pitch(t) },
        dir: vx < 0 ? Math.PI : 0, spread: 0, speed: Math.abs(vx) * 0.45, gravity: 8.8 * k,
        life: 0.62, size: 1.05 * r / fx.look.chunk, aspect: 1.39, rot: -Math.PI / 2,
        sizeOver: u => 1 - ease.smooth(Math.max(0, (u - 0.67) / 0.33)),
        color: ['core', 'primary', 'accent'], glow: 0.18,
      });
      if (long) fx.sound('pop', { at: release, volume: 0.17, pitch: 1.38 });
    }
    fx.shape(frozenLip, {
      name: 'ledge', close: { size: u => Math.max(0, 1 - 6 * u) },
      size: [reach / 1.86, 0.3 * k], color: 'primary', color2: 'secondary', color3: 'core',
      p: { phase, gleam: u => turn * u + phase }, glow: 0.05,
    });
  },
});
