import { defineEffect, keys, materialShape, materialPaint } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ferryBow, ferryLight, harbourFog } from '../../shapes/ship-fog.ts';

type Params = 'shipSize' | 'beam' | 'shine' | 'gap' | 'height' | 'billow' | 'drift' | 'wake';
const dur = 3.2;

function crossing(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const show = keys([0, 0], [0.13, 1], [0.8, 1], [0.98, 0]);
  const passage = keys([0, 0], [0.14, 0], [0.49, 0.95], [0.68, 1], [0.91, 0]);
  const ship = (u: number) => k * p.shipSize * show(u) * (calm ? 0.88 : 0.48 + 0.64 * u);
  const roll = { roll: p.billow, drift: p.drift * (calm ? 0.15 : 1) };
  fx.shape(harbourFog, {
    name: 'seaFog', dur, size: [(u) => 3.6 * k * show(u), (u) => p.height * k * show(u)],
    color: 'secondary', color2: 'accent', color3: 'primary',
    p: { ...roll, gap: (u) => -0.22 + (p.gap + 0.12) * passage(u) },
    glow: 0, alpha: flat ? 1 : 0.84,
  });
  fx.shape(ferryBow, {
    name: 'ship', dur, size: ship, color: 'primary', color2: 'secondary', color3: 'core',
    p: { beam: p.beam }, glow: 0,
  });
  fx.shape(ferryLight, {
    name: 'beacon', dur, size: (u) => 1.5 * ship(u), color: 'core', color2: 'accent',
    p: { shine: p.shine }, glow: 1, alpha: flat ? 0.78 : 1,
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      fx.ribbon({
        name: 'wake', dur, color: materialPaint('water'),
        path: (s, u) => {
          const r = ship(u);
          const curl = Math.sin(9 * s + i - u * (calm ? 2 : 13));
          return [side * r * (0.04 + s * (p.wake - 0.18 * i)),
            r * (-0.65 + s * 0.27 - i * 0.12 + 0.037 * curl)];
        },
        width: (u) => ship(u) * (0.1 - 0.024 * i) * passage(u),
        alpha: keys([0, 0], [0.25, 0], [0.42, 1], [0.72, 1], [0.88, 0]),
        taper: (s) => Math.sin(Math.PI * s), glow: 0.4,
      });
    }
  }
  fx.shape(harbourFog, {
    name: 'mist', dur, size: [(u) => 3.25 * k * show(u), (u) => p.height * k * show(u) * 0.92],
    ...materialShape('steam'),
    p: { ...roll, gap: (u) => -0.25 + (p.gap + 0.25) * passage(u) },
    glow: 0, alpha: flat ? 1 : 0.76,
  });
  fx.sound('whoosh', { at: 0.42, pitch: 0.52, volume: 0.48 });
}

export default defineEffect({
  id: 'smoke.ship-fog',
  title: 'Glowing ship parting thick fog',
  category: 'smoke',
  use: 'Play at the centre of a harbour entrance to reveal an approaching ship between banks of rolling fog.',
  find: {
    en: ['glowing ship parting thick fog', 'ferry emerging from mist', 'ship bow and mast light', 'sea fog opening'],
    zh: ['发光的船驶出浓雾', '船头破雾', '海雾散开', '渡轮航灯'],
  },
  events: ['spawn'],
  timing: 'once', duration: dur, extent: 3.6, extentMax: 3.6,
  kind: 'fog', objects: ['ship'],
  params: {
    shipSize: { default: 1.97, min: 1.4, max: 2.35, about: 'How large the ship appears as it approaches.' },
    beam: { default: 1, min: 0.74, max: 1.33, about: 'Width of the bow and decks.' },
    shine: { default: 1, min: 0.52, max: 1.35, about: 'Spread of the beacon and window light.' },
    gap: { default: 0.44, min: 0.3, max: 0.62, about: 'How far the banks pull apart.' },
    height: { default: 2.55, min: 1.9, max: 3.2, about: 'Vertical reach of the fog banks.' },
    billow: { default: 1, min: 0.65, max: 1.8, about: 'Number of billows along each bank.' },
    drift: { default: 1, min: 0.4, max: 1.9, about: 'Speed of the rolling mist.' },
    wake: { default: 1.16, min: 0.7, max: 1.38, about: 'Length of the curling bow waves.' },
  },
  variants: {
    whiteMist: {
      about: 'Thick white mist parts to leave an empty channel.',
      colors: ['#f5faff', '#c9d5e0', '#e8edf3', '#ffffff'],
      parts: { ship: { off: true }, beacon: { off: true }, wake: { off: true } },
      params: { height: 3.18, gap: 0.48, billow: 0.78 },
    },
    ghostFerry: {
      about: 'A tall spectral ferry lights a narrow channel in green haze.',
      colors: ['#52eed5', '#184055', '#8daa83', '#f6ffa9'],
      params: { beam: 0.78, shipSize: 2.3, shine: 1.32, gap: 0.36 }, speed: 0.78,
    },
    dawnPilot: {
      about: 'A small pilot boat cuts quickly through low apricot fog.',
      colors: ['#ffcb96', '#754460', '#fc8262', '#ffe8ae'],
      params: { height: 1.94, shipSize: 1.44, beam: 1.25, wake: 1.36 }, speed: 1.32,
    },
    stoneFog: {
      about: 'Thick slate-grey fog rolls heavily across a stone entrance.',
      colors: ['#bcc5cc', '#4e5860', '#85919a', '#dfe6eb'],
      parts: { ship: { off: true }, beacon: { off: true }, wake: { off: true } },
      params: { height: 3.2, gap: 0.3, billow: 0.72, drift: 0.5 }, speed: 0.82,
    },
    pondweedPath: {
      about: 'Dense green pondweed banks part slowly to open a narrow water path.',
      colors: ['#3d8546', '#163a21', '#74b34f', '#b4e078'],
      parts: { ship: { off: true }, beacon: { off: true }, wake: { off: true } },
      params: { height: 3.05, gap: 0.62, billow: 1.76, drift: 0.45 }, speed: 0.85,
    },
    whitecapGlow: {
      about: 'Glowing white breakers curl through pale luminous sea mist with no ship.',
      colors: ['#f6fdff', '#2f7d94', '#9fe8f5', '#ffffff'],
      parts: {
        ship: { off: true }, beacon: { off: true },
        wake: { colors: '#8fe8fb', size: 1.9, glow: 4.5, brightness: 1.2 },
        mist: { brightness: 1.2 },
      },
      params: { shipSize: 2.35, height: 2.65, gap: 0.55, billow: 1.45, wake: 1.38, drift: 1.05 },
      glow: 2,
    },
  },
  build(fx) { crossing(fx, false); },
  reduced(fx) { crossing(fx, true); },
});
