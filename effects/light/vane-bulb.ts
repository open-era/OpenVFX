import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { millGlass, millStand, millWheel, millWindow } from '../../shapes/vane-bulb.ts';

const cycle = 8;
const tau = 2 * Math.PI;

function build(fx: Fx) {
  const { radius, count, reach, height, tilt, rim, tint, foot, reflection } = fx.p as
    Record<'radius' | 'count' | 'reach' | 'height' | 'tilt' | 'rim' | 'tint' | 'foot' | 'reflection', number>;
  const start = fx.rand.range(0, tau);
  const drift = fx.rand.range(-0.028, 0.028);
  const size = radius * Math.sqrt(fx.intensity);
  const lift = 0.877 * size;
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.18, 0.94], [0.62, 0.24], [0.84, 0], [1, 0]) };
  const body = { size, pos: [0, lift] as const, close, dur: cycle, glow: 0 };
  const meshBase = { size, pos: [0, 0, lift] as [number, number, number], close, dur: cycle, fallback: 'none' as const };
  const angle = (u: number) => start + (fx.reduced ? 0.065 * Math.sin(tau*u) : tau*u + 0.095*Math.sin(tau*u));
  const sphereProfile = Array.from({ length: 13 }, (_, j) => {
    const t = -Math.PI * 0.5 + (j / 12) * Math.PI;
    return [j === 0 || j === 12 ? 0 : 0.692 * Math.cos(t), 0.125 + 0.692 * Math.sin(t)] as const;
  });
  const glassLathe = { kind: 'lathe' as const, segments: 24, profile: sphereProfile };
  const standLathe = {
    kind: 'lathe' as const, segments: 18,
    profile: [
      [foot * 0.9, -0.877], [foot * 0.86, -0.75], [foot * 0.58, -0.73],
      [foot * 0.7, -0.59], [foot * 0.84, -0.55], [0.038, -0.51], [0.022, 0.125],
    ] as const,
  };

  // Draw the 3D lathe glass globe and fluted stand first so 2D keeps millGlass/millStand crisp on top.
  fx.mesh({
    ...meshBase, name: 'glass', geometry: glassLathe,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : Math.min(0.32, tint * 0.95), rim: 0.62, emissive: 0.12,
  });
  fx.shape(millGlass, { ...body, name: 'glass', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rim, tint: u => tint * (1 + (fx.reduced ? 0 : 0.08) * Math.cos(2 * angle(u))) } });
  fx.mesh({
    ...meshBase, name: 'stand', geometry: standLathe,
    color: 'accent', color2: 'secondary', color3: 'core',
    alpha: flat ? 1 : 0.9, rim: 0.52, emissive: 0.12,
  });
  fx.shape(millStand, { ...body, name: 'stand', color: 'accent', color2: 'secondary', color3: 'core', p: { foot } });
  const n = Math.round(count);
  const ribClose = {
    size: close.size,
    alpha: flat ? keys([0, 1], [0.09, 1], [0.1, 0]) : keys([0, 1], [0.08, 1], [0.16, 0]),
  };
  for (let i = 0; i < n; i++) {
    const off = (tau * i) / n;
    fx.ribbon({
      name: 'vanes', dur: cycle, segments: 2, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => {
        const a = angle(u) + off;
        const r = 0.693 * reach * size;
        return [r * Math.cos(a), lift + (0.125 + (s * 2 - 1) * height) * size, -r * Math.sin(a)];
      },
      width: u => 0.614 * reach * size * Math.max(0.1, Math.abs(Math.cos(angle(u) + off))),
      alpha: flat ? 1 : 0.82,
      color: ['secondary', 'primary', 'accent'], glow: 0, close: ribClose,
    });
  }
  fx.shape(millWheel, { ...body, name: 'vanes', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { phase: angle, count: n, reach, height, tilt } });
  fx.shape(millWindow, { ...body, name: 'reflection', color: 'core', color2: 'primary',
    p: { width: reflection, offset: drift } });
  fx.sound('hit', { when: 'stop', pitch: 1.6, volume: 0.045 });
}

export default defineEffect({
  id: 'light.vane-bulb', title: 'Slow vanes in a dim glass bulb', category: 'light',
  use: 'Center the spindle of a tabletop light mill at the play point to show faint light turning its foil vanes.',
  find: {
    en: ['dim glass bulb slow vanes', 'light mill', 'radiometer', 'slowly turning foil paddles', 'glass globe rotor'],
    zh: ['暗淡玻璃球内缓慢转动的叶片', '光辐射计', '光力风车', '玻璃泡内的转子'],
  },
  kind: 'orbit', objects: ['glass', 'stand', 'reflection'], events: ['ambient.fireflies'],
  timing: 'loop', duration: cycle, release: 0.65, center: [0, 1.4], extent: 1.65, extentMax: 2.15,
  params: {
    radius: { default: 1.6, min: 1.05, max: 2.1, about: 'Overall half-size of the bulb and its base.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of foil vanes on the spindle.' },
    reach: { default: 0.53, min: 0.4, max: 0.58, about: 'Distance from the needle to each outer edge as a fraction of the half-size.' },
    height: { default: 0.135, min: 0.085, max: 0.19, about: 'Half-height of the upright foil faces.' },
    tilt: { default: 0.42, min: 0.27, max: 0.6, about: 'Depth of the projected orbit seen from above.' },
    rim: { default: 0.028, min: 0.017, max: 0.054, about: 'Thickness of the glass edge.' },
    tint: { default: 0.26, min: 0.12, max: 0.52, about: 'Amount of coloured light caught inside the glass.' },
    foot: { default: 0.24, min: 0.18, max: 0.33, about: 'Half-width of the fluted foot.' },
    reflection: { default: 0.05, min: 0.029, max: 0.09, about: 'Width of the reflected window on the glass.' },
  },
  variants: {
    dusk: { about: 'Three tall copper blades coast in the last light of day.', speed: 0.55,
      colors: ['#d88a49', '#553850', '#ffce86'], params: { count: 3, height: 0.18, tint: 0.16 } },
    sunlit: { about: 'Six narrow sails spin briskly in a bright, broad globe.', speed: 1.85,
      colors: ['#63cecf', '#2d5097', '#ffdd76'], params: { count: 6, tilt: 0.58, height: 0.09, reach: 0.57, tint: 0.43 } },
    pocket: { about: 'A small instrument with a wide base and a heavy glass wall sits on a crowded shelf.',
      params: { radius: 1.1, foot: 0.32, rim: 0.052, tilt: 0.3, reflection: 0.075 } },
  },
  build, reduced: build,
});
