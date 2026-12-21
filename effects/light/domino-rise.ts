import { defineEffect, ease } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { dominoBeacon, risingDomino } from '../../shapes/domino-rise.ts';

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

export default defineEffect({
  id: 'light.domino-rise',
  title: 'Dominoes rising in glowing sequence',
  category: 'light',
  use: 'Place at the centre of a solved chain to raise and illuminate a row of dominoes from left to right.',
  find: {
    en: ['dominoes rising in glowing sequence', 'dominos lighting up one by one', 'luminous domino chain', 'pips glowing as tiles stand up', 'sequential domino levitation'],
    zh: ['多米诺骨牌依次升起发光', '骨牌逐个点亮', '发光骨牌连锁', '多米诺骨牌依次竖起'],
  },
  events: ['combo', 'ui.confirm'],
  timing: 'once', duration: 2.15,
  center: [0, 1.15], extent: 2.65, extentMax: 4.6,
  kind: 'lamprow', objects: ['dominoes'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of dominoes that stand up in turn.' },
    height: { default: 1.52, min: 1.13, max: 1.72, about: 'Height of an upright domino in units.' },
    spacing: { default: 1.24, min: 1.1, max: 1.48, about: 'Distance between hinges in tile widths.' },
    clearance: { default: 0.48, min: 0.22, max: 0.75, about: 'Height of the hovering row above the light pools in tile heights.' },
    sweep: { default: 1, min: 0.6, max: 1.14, about: 'Seconds from the first ignition to the last.' },
    unfold: { default: 0.36, min: 0.23, max: 0.46, about: 'Seconds for each tile to turn upright and float into position.' },
    pipSize: { default: 0.165, min: 0.13, max: 0.195, about: 'Radius of the luminous dots in tile half widths.' },
    flare: { default: 0.24, min: 0.15, max: 0.36, about: 'Radius of the glint above a newly lit tile in tile heights.' },
  },
  variants: {
    jackpot: { about: 'Three large gold dominoes rise quickly with long glints for a prize reveal.',
      colors: ['#ffbc31', '#903117', '#ffef78', '#fffcd8'], params: { count: 3, height: 1.72, sweep: 0.62, flare: 0.36, clearance: 0.65 } },
    runway: { about: 'Seven low, close blue tiles light up in a slow procession for a long chain.',
      colors: ['#41cfff', '#2641bc', '#9bfffa'], params: { count: 7, height: 1.22, spacing: 1.12, clearance: 0.24, sweep: 1.14, unfold: 0.44 } },
    reverse: { about: 'A tall pink and violet wave climbs from the right without the crown glints.',
      mirror: true, colors: ['#ff6cce', '#632498', '#ffc98d'], params: { clearance: 0.74, spacing: 1.4, unfold: 0.25 }, parts: { glints: { off: true } } },
    boathouse: { about: 'Five wide harbor-teal doors lift in turn across a row of boat bays, lit by warm lamps with no sparkles.',
      colors: ['#40b8ad', '#0c3340', '#8fd7cb', '#08242e'], stretch: [1.8, 0.6], scale: 1.08, pitch: 0.78, brightness: 1.08, glow: 1.05,
      params: { count: 5, height: 1.13, spacing: 1.1, clearance: 0.23, sweep: 1.14, unfold: 0.42, pipSize: 0.13 },
      parts: { glints: { off: true }, beams: { glow: 0.9, colors: ['#ffe2a0', '#ffcf7d'] } } },
    placards: { about: 'Seven bright card placards lift overhead in quick sequence for a crowd wave, with no glints or light pools.',
      colors: ['#ffe14d', '#e0853a', '#ff9a3d', '#fff2bd'], stretch: [1.85, 0.62], scale: 1.02, brightness: 1.08, glow: 0.8,
      params: { count: 7, height: 1.34, spacing: 1.1, clearance: 0.72, sweep: 0.82, unfold: 0.27, pipSize: 0.13, flare: 0.15 },
      parts: { glints: { off: true }, beams: { off: true } } },
    gelBeads: { about: 'Five round aqua gel beads swell up from the floor and light one after another with a soft glow and small sparkles.',
      colors: ['#8ffbe8', '#45f0d2', '#d6fff6', '#ffffff'], stretch: [1.5, 0.75], brightness: 1.08, saturation: 1.12, glow: 1.25, edge: 0.55,
      params: { count: 5, height: 1.22, spacing: 1.1, clearance: 0.55, sweep: 1.05, unfold: 0.34, flare: 0.3 },
      parts: { dominoes: { sprite: 'disc', size: 0.7 }, glints: { colors: ['#c8fff4', '#ffffff'], glow: 1.25, size: 1.05 }, beams: { glow: 1.15 } } },
    plywood: { about: 'Five broad tan plywood sheets lift flat in turn across a row with no sparkles or light pools.',
      colors: ['#a86b35', '#d9a45f', '#f2cb8c', '#fff0cc'], stretch: [2.1, 0.6], scale: 1.1, brightness: 1.06, saturation: 1.08, edge: 0.2,
      params: { count: 5, height: 1.5, spacing: 1.2, clearance: 0.72, sweep: 1.12, unfold: 0.46, pipSize: 0.13, flare: 0.15 },
      parts: { dominoes: { sprite: 'square' }, glints: { off: true }, beams: { off: true } } },
  },
  build(fx) {
    const { count, height, spacing, clearance, sweep, unfold, pipSize, flare } = fx.p as
      Record<'count' | 'height' | 'spacing' | 'clearance' | 'sweep' | 'unfold' | 'pipSize' | 'flare', number>;
    const n = Math.round(count);
    const h = height * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const first = fx.rand.int(6);
    const duration = fx.duration;
    const lift = h * clearance * (calm ? 0.35 : 1);
    fx.shape(dominoBeacon, {
      name: 'beams', dur: duration, pos: [0, h * 0.58, -h * 0.36], facing: 'upright',
      size: [h * spacing * 0.5 * ((n - 1) / 2 + 0.85), h * 0.85],
      color: 'primary', color2: 'accent', glow: 0.85,
      p: { count: n, gap: spacing * 0.5, lift: clearance * (calm ? 0.35 : 1), sweep, unfold, calm: calm ? 1 : 0 },
      alpha: u => 1 - smooth((u * duration - 1.78) / 0.31),
    });
    for (let i = 0; i < n; i++) {
      const phase = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing * h * 0.5;
      const start = 0.09 + sweep * phase;
      const t = (u: number) => (u * duration - start) / unfold;
      const open = (u: number) => smooth(u * duration / 0.14) * (1 - smooth((u * duration - 1.68 - phase * 0.11) / 0.29));
      const rise = (u: number) => smooth(t(u));
      const pulse = (u: number) => smooth(t(u) * 3) * (1 - smooth((t(u) - 0.85) * 1.65));
      const pitch = (u: number) => calm ? 0.88 + 0.12 * rise(u) : 0.18 + 0.82 * smooth(t(u) * 1.24);
      const base = (u: number) => lift * (calm ? 0.7 + 0.3 * rise(u) : rise(u)) * open(u);
      const half = (u: number) => 0.5 * h * pitch(u) * open(u);
      // Stand each tile upright on a row that recedes in depth and fans outward, so the 2D projection
      // stays exact while the three.js floor view shows a fan of plates turning in space.
      const rowZ = h * (0.34 * (phase - 0.5) + 0.16 * Math.sin(Math.PI * phase));
      const yaw = (phase - 0.5) * 0.66;
      const facing: readonly [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const depth = (u: number) => rowZ + h * 0.12 * rise(u);
      fx.shape(risingDomino, {
        name: 'dominoes', dur: duration, pos: (u: number): [number, number, number] => [x, base(u) + 0.95 * half(u), depth(u)],
        facing, size: [u => 1.75 * 0.25 * h * open(u), u => 1.75 * half(u)], color: 'secondary', color2: i % 2 ? 'accent' : 'primary', color3: 'core', glow: 0.12,
        p: { top: 1 + (first + i) % 6, bottom: 1 + fx.rand.int(6), pip: pipSize, pitch, charge: rise, pulse },
      });
      const offset = fx.rand.range(-0.12, 0.12) * h;
      fx.shape(burst, {
        name: 'glints', at: start + unfold * 0.78, dur: 0.28, pos: [x + offset, lift + 0.97 * h, rowZ + h * 0.24],
        size: u => h * flare * (calm ? 0.5 : 1) * smooth(u * 4) * (1 - smooth((u - 0.25) / 0.75)),
        rot: fx.rand.range(-0.15, 0.15), color: 'accent', color2: 'core', glow: 0.95,
        p: { spikes: 4, sharp: 2.4, inner: 0.19, jitter: 0 },
      });
      fx.sound('hit', { at: start + unfold * 0.8, volume: 0.19, pitch: 1.1 + 0.72 * phase });
    }
  },
});
