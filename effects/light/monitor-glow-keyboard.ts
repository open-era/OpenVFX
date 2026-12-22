import { defineEffect, fade, keys, TAU, clamp01 } from '../../core/index.ts';
import {
  keyboardTray, keyboardKeys, deskSpill, keyWash, screenFace, monitorBezel, monitorStand,
  makeTrayGeometry, makeKeysGeometry, panelOutline, standOutline,
  PANEL_DEPTH, PANEL_POS, STAND_DEPTH, STAND_POS, SCREEN_POS, PANEL_HALF_W, PANEL_HALF_H, SCREEN_HALF_W, SCREEN_HALF_H,
  TRAY_HALF_X, TRAY_HALF_Y, quadHalf,
} from '../../shapes/monitor-glow-keyboard.ts';

type Control = 'flicker' | 'bandWidth' | 'sweep' | 'reach' | 'screenGlow' | 'beam' | 'motes';

// Solid props built once and kept immutable: the tray, the 61 keycaps standing on it, and the monitor's panel and
// pedestal. All are in effect units; the keyboard lies on the ground at the origin, the monitor stands behind it.
const trayGeometry = { kind: 'custom' as const, ...makeTrayGeometry() };
const keysGeometry = { kind: 'custom' as const, ...makeKeysGeometry() };
const panelGeometry = { kind: 'extrude' as const, outline: panelOutline(), depth: PANEL_DEPTH, bevel: 0.022 };
const standGeometry = { kind: 'extrude' as const, outline: standOutline(), depth: STAND_DEPTH, bevel: 0.012 };

// Light shafts fan from the screen down onto the keys: where each starts on the screen, where it lands, and its width.
const SHAFTS: readonly { sx: number; kx: number; kz: number; w: number }[] = [
  { sx: -0.48, kx: -1.15, kz: -0.30, w: 0.34 },
  { sx: 0.0, kx: 0.0, kz: 0.08, w: 0.46 },
  { sx: 0.48, kx: 1.15, kz: 0.34, w: 0.34 },
];

export default defineEffect({
  id: 'light.monitor-glow-keyboard',
  title: 'Monitor glow flickers across keyboard',
  category: 'light',
  use: 'Centre on a computer keyboard on a desk while a monitor behind it throws flickering screen light across the keys.',
  find: {
    en: ['monitor glow flickers across keyboard', 'screen light across computer keys', 'flickering monitor light on keyboard', 'desk keyboard lit by a screen'],
    zh: ['显示器光闪烁扫过键盘', '屏幕光映在电脑键盘上', '键盘上的屏幕反光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2.55,
  center: [0, 0.1],
  kind: 'glow',
  objects: ['keyboard', 'monitor'],
  elemental: true,
  params: {
    flicker: { default: 0.72, min: 0.2, max: 1, about: 'Depth of the screen light flicker: 0.2 is a steady glow and 1 a strong waver.' },
    bandWidth: { default: 0.36, min: 0.16, max: 0.72, about: 'Width of the moving band of screen light across the keys, in effect units.' },
    sweep: { default: 0.62, min: 0.2, max: 1, about: 'Contrast of the band of light that sweeps across the keys.' },
    reach: { default: 1, min: 0.75, max: 1.35, about: 'How far the glow spreads across the keys and the desk around them.' },
    screenGlow: { default: 0.85, min: 0.45, max: 1.15, about: 'Brightness of the lit monitor screen.' },
    beam: { default: 0.75, min: 0.35, max: 1, about: 'Width and strength of the light shafts from the screen to the keys.' },
    motes: { default: 16, min: 6, max: 32, about: 'Dust motes drifting in the screen light.' },
  },
  variants: {
    calm: {
      about: 'A steady, even screen glow with a soft wide band and almost no flicker.',
      params: { flicker: 0.24, bandWidth: 0.58, sweep: 0.34, reach: 1.12, screenGlow: 0.8, beam: 0.55, motes: 12 },
      speed: 0.8,
    },
    crt: {
      about: 'A cold blue-white screen that flickers hard, with a narrow quick band sweeping the keys.',
      colors: ['#8fe6ff', '#143a5c', '#d6f6ff', '#ffffff'],
      params: { flicker: 1, bandWidth: 0.2, sweep: 0.9, reach: 0.9, screenGlow: 1.1, beam: 0.6, motes: 10 },
      speed: 1.25,
    },
    wide: {
      about: 'A wide bright wash with broad light shafts and a cloud of dust in the beam.',
      params: { flicker: 0.6, bandWidth: 0.62, sweep: 0.7, reach: 1.3, screenGlow: 1.05, beam: 1, motes: 30 },
    },
    dim: {
      about: 'A dim narrow streak of screen light in a dark room with only a few motes.',
      params: { flicker: 0.55, bandWidth: 0.2, sweep: 0.5, reach: 0.82, screenGlow: 0.5, beam: 0.35, motes: 8 },
    },
  },
  build(fx) {
    const { flicker, bandWidth, sweep, reach, screenGlow, beam, motes } = fx.p as Record<Control, number>;
    const flat = fx.look.solid > 0 ? 1 : 0;
    const calm = fx.reduced ? 0.38 : 1;
    const ph1 = fx.rand.next() * TAU;
    const ph2 = fx.rand.next() * TAU;
    const ph3 = fx.rand.next() * TAU;
    const shift = fx.rand.next();
    // Screen brightness: a smooth waver with whole cycles per loop so the loop closes on itself.
    const base = (u: number) => 0.70 + 0.19 * Math.sin(TAU * 2 * u + ph1) + 0.075 * Math.sin(TAU * 5 * u + ph2) + 0.035 * Math.sin(TAU * 7 * u + ph3);
    const flick = (u: number) => 1 - flicker * calm * clamp01(1 - base(u)) * 0.92;
    // The light band crosses left to right and sits off the keyboard at both ends of the loop.
    const sweepX = (u: number) => -3.2 + 6.4 * ((u + shift) % 1);
    const sweepAmt = sweep * (fx.reduced ? 0.55 : 1);
    const scroll = (u: number) => u;
    const closeSize = keys([0, 1], [0.28, 1], [0.86, 0]);
    const closeAlpha = keys([0, 1], [0.45, 1], [0.9, 0]);

    // Desk pool of screen light, under the keyboard.
    fx.shape(deskSpill, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.004], size: [2.34, 1.58],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.45, close: { size: closeSize },
      p: { flat, flick, reach, sweepX, bandW: bandWidth, sweepAmt },
    });

    // Monitor: pedestal, housing and its lit screen, standing behind the keyboard.
    fx.mesh({
      name: 'monitor', geometry: standGeometry, size: 1, pos: [STAND_POS[0]!, STAND_POS[1]!, STAND_POS[2]!],
      variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.08,
      close: { size: closeSize },
      fallback: {
        shape: monitorStand,
        spec: { pos: [0, 0.36], size: [quadHalf(0.32), quadHalf(0.36)], color: 'secondary', color2: 'primary', color3: 'accent', close: { size: closeSize } },
      },
    });
    fx.mesh({
      name: 'monitor', geometry: panelGeometry, size: 1, pos: [PANEL_POS[0]!, PANEL_POS[1]!, PANEL_POS[2]!],
      variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.08,
      close: { size: closeSize },
      fallback: {
        shape: monitorBezel,
        spec: { pos: [0, 1.16], size: [quadHalf(PANEL_HALF_W), quadHalf(PANEL_HALF_H)], color: 'secondary', color2: 'primary', color3: 'accent', close: { size: closeSize } },
      },
    });
    fx.shape(screenFace, {
      name: 'monitor', pos: [SCREEN_POS[0]!, SCREEN_POS[1]!, SCREEN_POS[2]!], facing: 'upright',
      size: [quadHalf(SCREEN_HALF_W), quadHalf(SCREEN_HALF_H)], color: 'primary', color2: 'core', color3: 'accent',
      glow: 0.65, close: { size: closeSize },
      p: { flat, flick, scroll, gain: screenGlow },
    });

    // Keyboard: the tray and the keycaps standing on it, lying on the desk at the origin.
    fx.mesh({
      name: 'keyboard', geometry: trayGeometry, size: 1, pos: [0, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.38, emissive: 0.03,
      close: { size: closeSize },
      fallback: {
        shape: keyboardTray,
        spec: {
          space: 'ground', pos: [0, 0, 0.05], size: [quadHalf(TRAY_HALF_X), quadHalf(TRAY_HALF_Y)],
          color: 'secondary', color2: 'primary', color3: 'accent', close: { size: closeSize },
        },
      },
    });
    fx.mesh({
      name: 'keyboard', geometry: keysGeometry, size: 1, pos: [0, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.03,
      close: { size: closeSize },
      fallback: {
        shape: keyboardKeys,
        spec: {
          space: 'ground', pos: [0, 0, 0.17], size: [quadHalf(1.56), quadHalf(0.56)],
          color: 'secondary', color2: 'primary', color3: 'accent', close: { size: closeSize },
        },
      },
    });

    // Screen light washed across the keycaps.
    fx.shape(keyWash, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.186], size: [quadHalf(TRAY_HALF_X), quadHalf(TRAY_HALF_Y)],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.55, close: { size: closeSize },
      p: { flat, flick, sweepX, bandW: bandWidth, reach, sweepAmt, scroll },
    });

    // Light shafts fanning from the screen down to the keys.
    for (let i = 0; i < SHAFTS.length; i++) {
      const sh = SHAFTS[i]!;
      fx.ribbon({
        name: 'beam',
        color: ['core', 'accent', 'primary'],
        width: (u) => sh.w * beam * (0.80 + 0.20 * (flick(u + 0.09 * i) - 0.4)),
        alpha: flat > 0 ? 1 : 0.5,
        glow: 0.5,
        segments: 16,
        taper: (s) => Math.sin(Math.PI * clamp01(s)),
        close: { size: closeSize, alpha: closeAlpha },
        path: (s) => {
          const t = s;
          const x = sh.sx * (1 - t) + sh.kx * t;
          const y = 0.82 * (1 - t) + 0.185 * t;
          const z = -1.14 * (1 - t) + sh.kz * t;
          return [x, y, z];
        },
      });
    }

    // Dust motes drifting through the screen light between the monitor and the keys.
    fx.field({
      name: 'dust', sprite: 'mote',
      rate: motes * 2.8 * fx.intensity,
      life: [1.0, 1.5],
      from3d: { shape: 'box', at: [0, 0.72, -0.35], w: 2.5, h: 1.05, d: 1.45 },
      speed: [0.02, 0.10],
      gravity: 0.12,
      drag: 0.5,
      flow: { strength: fx.reduced ? 0.05 : 0.14, z: 0.06, scale: 0.85, scroll: 0.6 },
      size: [0.028, 0.058],
      sizeOver: fade(0.22, 0.35),
      alphaOver: fade(0.22, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // A real light at the screen for hosts that model lighting (it never replaces the painted glow).
    fx.light({
      name: 'glow', color: 'primary', radius: 3.4, pos: [0, 1.02, -0.92],
      intensity: (u) => 0.38 * screenGlow * flick(u), close: { alpha: (u) => 1 - u },
    });
    fx.sound('hum', { loop: true, volume: 0.16 });
  },
});
