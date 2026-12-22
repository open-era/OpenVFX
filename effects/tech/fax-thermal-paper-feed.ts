import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { faxPlatenChassis, faxPlatenRollers, faxThermalSheet } from '../../shapes/tech-fax-thermal-paper-feed.ts';

type Params =
  | 'gripPressure'
  | 'rollerSpeed'
  | 'feedScale'
  | 'sheetLength'
  | 'printDensity'
  | 'rippleWave'
  | 'scanWidth'
  | 'fluffRate';

// Two seconds: exact whole frame counts in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.52;
const UP = Math.PI / 2;

/** Both normal and reduced-motion versions share one builder; `calm` steadies ripples and omits camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { gripPressure: grip, rollerSpeed, feedScale: S, sheetLength: sheetL, printDensity: dens, rippleWave, scanWidth: scanW, fluffRate } = fx.p as Record<Params, number>;
  const spd = Math.round(rollerSpeed);
  const rip = rippleWave * (0.55 + 0.45 * grip);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const phase = fx.rand.next();
  const mount = 1.25 * S;
  const gap = S * fx.rand.range(0.18, 0.24);

  const chassisSize: readonly [number, number] = [1.26 * S, 0.80 * S];
  const sheetSize: readonly [number, number] = [0.90 * S, 1.32 * sheetL];
  const rollerSize: readonly [number, number] = [1.14 * S, 0.68 * S];
  const sheetHalfW = 0.60 * sheetSize[0];
  const sheetHalfH = 0.76 * sheetSize[1];
  const rollerSep = (0.58 - 0.30 * Math.min(1, Math.max(0, grip * 0.55))) * rollerSize[1];
  const rollerEdgeX = 0.78 * rollerSize[0];

  // Solid closing curves over release: rollers unclamp briefly with a click, then rollers, paper & chassis shrink cleanly to 0.
  const closeChassis = {
    p: { open: keys([0, 1], [0.14, 1], [0.64, 0]) },
    size: keys([0, 1], [0.64, 1], [0.76, 0]),
  };
  const closeSheet = {
    p: { open: keys([0, 1], [0.10, 1.02], [0.54, 0]) },
    size: keys([0, 1], [0.54, 1], [0.66, 0]),
  };
  const closeRollers = {
    p: {
      grip: keys([0, 1], [0.22, 0.3]),
      open: keys([0, 1], [0.16, 1], [0.58, 0]),
    },
    size: keys([0, 1], [0.58, 1], [0.70, 0]),
  };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  const chassisBase = { speed: spd, solid: flat ? 1 : 0, calm: calm ? 1 : 0 };
  const sheetBase = { speed: spd, ripple: rip, density: dens, phase, solid: flat ? 1 : 0, calm: calm ? 1 : 0 };
  const rollerBase = { grip, speed: spd, solid: flat ? 1 : 0, calm: calm ? 1 : 0 };

  // ---- Soft-theme warm thermal glow behind the feed throat (kept restrained so rollers stay crisp).
  if (soft) {
    fx.shape(glow, {
      name: 'chassis',
      facing: 'upright',
      pos: [0, mount, -gap * 2.2],
      at: OPEN * 0.4,
      size: [1.15 * S, 0.82 * S],
      color: 'primary',
      color2: 'core',
      glow: 0.65,
      alpha: (u) => (0.16 + 0.10 * Math.min(1.5, grip)) * (0.82 + 0.18 * pulse(spd)(u)),
      p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.52, 0]), size: keys([0, 1], [0.52, 0.75]) },
    });
  }

  // ---- Retro fax feed chassis bay: bevelled extruded housing block behind the upright recessed bay card.
  const chassisOutline = Array.from({ length: 20 }, (_, i): [number, number] => {
    const corner = Math.floor(i / 5);
    const a = (corner + (i % 5) / 4) * Math.PI * 0.5;
    return [
      1.26 * ((corner === 0 || corner === 3 ? 0.76 : -0.76) + 0.14 * Math.cos(a)),
      0.80 * ((corner < 2 ? 0.56 : -0.56) + 0.14 * Math.sin(a)),
    ];
  });
  fx.mesh({
    name: 'chassis',
    at: OPEN * 0.5,
    pos: [0, gap * 1.45, mount],
    geometry: { kind: 'extrude', outline: chassisOutline, depth: (gap * 1.9) / S, bevel: Math.min(0.06, (gap * 0.45) / S) },
    size: S,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    emissive: soft ? 0.08 : 0,
    rim: 0.24,
    fallback: 'none',
    close: { size: keys([0, 1], [0.14, 1], [0.54, 0]) },
  });
  const chassisPlane = { facing: 'upright', pos: [0, mount, -gap * 0.45] } as const;
  fx.shape(faxPlatenChassis, {
    name: 'chassis',
    ...chassisPlane,
    loop: false,
    dur: OPEN,
    size: chassisSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.22 : 0.06,
    p: { ...chassisBase, open: ramp(0.28, 1, ease.outBack) },
    close: closeChassis,
  });
  fx.shape(faxPlatenChassis, {
    name: 'chassis',
    ...chassisPlane,
    at: OPEN,
    size: chassisSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.22 : 0.06,
    p: { ...chassisBase, open: 1 },
    close: closeChassis,
  });

  // ---- Advancing sheet of thermal paper passing through the platen slot with stepped ripples & curling 3D edges.
  const paperPlane = { facing: 'upright', pos: [0, mount, gap * 0.06] } as const;
  fx.shape(faxThermalSheet, {
    name: 'paper',
    ...paperPlane,
    loop: false,
    dur: OPEN,
    size: sheetSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.36 : 0.08,
    p: { ...sheetBase, open: ramp(0.24, 1, ease.outCubic) },
    close: closeSheet,
  });
  fx.shape(faxThermalSheet, {
    name: 'paper',
    ...paperPlane,
    at: OPEN,
    size: sheetSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.36 : 0.08,
    p: { ...sheetBase, open: 1 },
    close: closeSheet,
  });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'paper',
      at: OPEN,
      segments: 16,
      path: (s, u) => {
        const yNorm = 1 - 2 * s;
        const stepPhase = u * spd * 4;
        const tick = calm ? 0 : Math.exp(-((stepPhase % 1) * 5.0));
        const rippleZ = calm ? 0 : Math.sin(s * TAU * 1.5 + phase * TAU) * 0.05 * rip * (0.35 + 0.65 * tick);
        const curlZ = yNorm > 0 ? -gap * 0.75 * yNorm * yNorm : gap * 1.05 * yNorm * yNorm;
        return [side * sheetHalfW, mount + yNorm * sheetHalfH, gap * 0.14 + curlZ + rippleZ];
      },
      tail: 0,
      head: 1,
      width: S * (flat ? 0.04 : 0.048),
      taper: () => 1,
      color: ['primary', 'core', 'accent'],
      alpha: flat ? 1 : 0.78,
      glow: soft ? 0.58 : 0.1,
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // ---- Twin rubber platen rollers standing proud in front of the paper, joined to the housing by side brackets.
  const rollerPlane = { facing: 'upright', pos: [0, mount, gap * 0.9] } as const;
  fx.shape(faxPlatenRollers, {
    name: 'rollers',
    ...rollerPlane,
    loop: false,
    dur: OPEN,
    size: rollerSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.22 : 0.08,
    p: {
      ...rollerBase,
      grip: ramp(0.15, grip, ease.outCubic),
      open: ramp(0.32, 1, ease.outBack),
    },
    close: closeRollers,
  });
  fx.shape(faxPlatenRollers, {
    name: 'rollers',
    ...rollerPlane,
    at: OPEN,
    size: rollerSize,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.22 : 0.08,
    p: { ...rollerBase, open: 1 },
    close: closeRollers,
  });
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'rollers',
      at: OPEN,
      segments: 12,
      path: (s) => {
        const zFront = gap * 0.9;
        const zBack = -gap * 0.6;
        if (s < 1 / 3) {
          const t = s * 3;
          return [side * rollerEdgeX, mount + rollerSep, zBack + (zFront - zBack) * t];
        }
        if (s < 2 / 3) {
          const t = (s - 1 / 3) * 3;
          return [side * rollerEdgeX, mount + rollerSep * (1 - 2 * t), zFront];
        }
        const t = (s - 2 / 3) * 3;
        return [side * rollerEdgeX, mount - rollerSep, zFront + (zBack - zFront) * t];
      },
      tail: 0,
      head: 1,
      width: S * (flat ? 0.055 : 0.062),
      taper: () => 1,
      color: ['secondary', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.85,
      glow: soft ? 0.42 : 0.08,
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // ---- Luminous thermal printhead / grip contact line sweeping across the roller nip.
  // Keep alpha near 1 and close by width -> 0 so toon and pixel never show grey streaks.
  const lineW = scanW * (flat ? Math.max(1.15, chunk * 0.9) : 1);
  fx.ribbon({
    name: 'scanLine',
    at: OPEN * 0.6,
    path: (s, u) => {
      const x = (s - 0.5) * 1.48 * S;
      const stepPhase = u * spd * 4;
      const tick = calm ? 0 : Math.exp(-((stepPhase % 1) * 5.0));
      const y = calm ? 0 : Math.sin(s * TAU * 1.5 + phase * TAU) * 0.032 * rip * (0.35 + 0.65 * tick);
      return [x, mount + y, gap * 1.08 + Math.sin(s * Math.PI) * gap * 0.34];
    },
    width: (u) => lineW * (0.78 + 0.22 * pulse(spd * 2)(u)),
    taper: (s) => Math.sin(s * Math.PI) ** 0.5,
    color: ['accent', 'core', 'primary'],
    alpha: flat ? 1 : 0.94,
    glow: soft ? 0.95 : 0.14,
    segments: 18,
    close: { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.36, 1], [0.44, 0]) },
  });

  // ---- Fine paper fluff & warm thermal motes lifting gently off the roller nip with real buoyant negative gravity.
  // Max life 1.0 s divides PERIOD (2 s) cleanly so the looping stream closes seamlessly.
  const fluffScale = flat && !pix ? 0.72 : 1;
  const fluffSize: readonly [number, number] = pix
    ? [0.055, 0.085]
    : [0.055 * fluffScale, 0.095 * fluffScale];
  fx.sprites({
    name: 'fluff',
    sprite: 'mote',
    rate: fluffRate * (0.65 + 0.18 * spd) * fx.intensity,
    life: [0.55, 1.0],
    from: { shape: 'box', w: 1.32 * S, h: 0.24 * S, at: [0, mount + 0.04 * S] },
    depthOffset: (p) => gap * 0.85 + (p.r[3] - 0.5) * 0.65 * S * (0.35 + 0.65 * p.u),
    dir: UP,
    spread: 1.1,
    speed: [0.22, 0.55],
    gravity: -1.15,
    drag: 1.7,
    size: fluffSize,
    sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.8], [1, 0.2]),
    alphaOver: pix ? undefined : fade(0.12, 0.32),
    wobble: calm ? undefined : { amp: 0.06, freq: 1.4 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.88 : 0.18,
    close: shrinkOut,
  });

  // Soft mechanical stop-click puff of tiny specks when the rollers halt (finishes cleanly before release ends).
  if (fluffRate > 0) {
    fx.sprites({
      name: 'fluff',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(4, fluffRate * 0.45) * k,
      emit: 0.06,
      life: [0.14, 0.22],
      from: { shape: 'box', w: 1.2 * S, h: 0.22 * S, at: [0, mount] },
      depthOffset: (p) => gap * 0.9 + (p.r[3] - 0.5) * 0.55 * S * p.u,
      dir: -UP,
      spread: 1.4,
      speed: [0.45, 1.15],
      gravity: 2.2,
      drag: 2.0,
      size: [0.05, 0.08],
      aspect: pix ? [1, 1.4] : [1.4, 2.2],
      sizeOver: fall(0.3),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'accent'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- Thermal printhead nip point light.
  fx.light({
    name: 'light',
    pos: [0, mount],
    at: OPEN * 0.4,
    color: 'primary',
    intensity: (u) => (0.6 + 0.35 * Math.min(1.5, grip)) * (0.8 + 0.2 * pulse(spd * 2)(u)),
    radius: 2.4 * S,
    close: { alpha: keys([0, 1], [0.56, 0]) },
  });

  // ---- Mechanical clamp, steady stepper hum, and soft stop click.
  fx.sound('pop', { at: 0.05, pitch: 0.9, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 0.85, volume: 0.22 });
  fx.sound('pop', { when: 'stop', pitch: 1.25, volume: 0.5 });
  if (!calm) {
    fx.feel({ shake: 0.02, zoom: 0.008 });
    fx.feel({ when: 'stop', shake: 0.02 });
  }
}

export default defineEffect({
  id: 'tech.fax-thermal-paper-feed',
  title: 'Fax thermal paper feed',
  category: 'tech',
  objects: ['chassis', 'paper', 'rollers'],
  kind: 'orbit',
  source: 'fax-thermal-paper-feed/rubber-platen-grip',
  use: 'Two ribbed rubber platen rollers close onto a sheet of thermal fax paper and pull it forward in stepped ticks with gentle grip ripples and dotted scanlines; place on a terminal, printer or retro data feed and stop once the page finishes.',
  find: {
    en: [
      'fax machine',
      'thermal paper',
      'paper feed',
      'platen rollers',
      'rubber rollers',
      'printer feed',
      'receipt feed',
      'stepper feed',
      'scanline print',
    ],
    zh: ['传真机', '热敏纸', '走纸', '橡胶压辊', '滚轮进纸', '打印机', '热敏打印'],
  },
  events: ['ambient.dust', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.85,
  center: [0, 1.25],
  extentMax: 2.85,
  elemental: true,
  params: {
    gripPressure: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'How tightly the two rubber platen rollers squeeze onto the thermal sheet and how deeply each step ripples the paper.',
    },
    rollerSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Stepped feed cycles per 2 s period controlling roller turn rate and sheet advance; rounded to a whole number.',
    },
    feedScale: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Overall width and scale of the fax feed housing and platen rollers, in units.',
    },
    sheetLength: {
      default: 1.15,
      min: 0.7,
      max: 1.65,
      about: 'Length of the thermal paper sheet extending above and below the roller grip, in units.',
    },
    printDensity: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Boldness and line spacing of the dotted thermal fax rows printed down the sheet.',
    },
    rippleWave: {
      default: 1.0,
      min: 0.0,
      max: 2.0,
      about: 'Strength of the paper ripple buckling across the grip on each step; 0 keeps the sheet flat.',
    },
    scanWidth: {
      default: 0.08,
      min: 0.04,
      max: 0.16,
      about: 'Thickness of the glowing thermal printhead grip line running across the roller nip.',
    },
    fluffRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine paper fluff and thermal static motes lifting from the platen rollers per second; 0 for none.',
    },
  },
  variants: {
    beigeOffice: {
      about: 'Classic warm beige desk fax feeding pale cream thermal paper smoothly between dark bronze rubber rollers.',
      colors: ['#ffe0a3', '#8c6d53', '#ff9d3b'],
      params: { gripPressure: 1.0, rollerSpeed: 2, printDensity: 1.1 },
    },
    thermalRush: {
      about: 'Urgent high-speed fax transmission with tight roller grip, deep paper ripples, bold amber burn line and brisk fluff.',
      colors: ['#ff5e3a', '#422c4d', '#ffd644'],
      params: { gripPressure: 1.65, rollerSpeed: 4, rippleWave: 1.8, scanWidth: 0.14, fluffRate: 24 },
    },
    blueprintFax: {
      about: 'Technical cyan schematic feed: cobalt housing advancing long crisp cyan thermal sheets at a calm single-step pace.',
      colors: ['#4be8ff', '#1e4273', '#a8ffea'],
      params: { gripPressure: 0.75, rollerSpeed: 1, sheetLength: 1.45, printDensity: 1.5 },
    },
    compactReceipt: {
      about: 'Narrow compact receipt printer bay with a short paper strip, light roller pressure and no lifting paper fluff.',
      params: { feedScale: 0.72, sheetLength: 0.78, gripPressure: 0.6, fluffRate: 0 },
      volume: 0.6,
    },
    heavyPlaten: {
      about: 'Wide industrial plotter feed pulling a long dense sheet firmly through oversized rollers with a broad glowing print bar.',
      params: { feedScale: 1.32, sheetLength: 1.55, gripPressure: 1.5, printDensity: 1.5, scanWidth: 0.13, fluffRate: 20 },
      pitch: 0.8,
    },
    tautRubber: {
      about: 'Tight charcoal rubber platen rollers clamped hard together with the rubber loop drawn taut, no paper sheet, no ripple and a slow single-step pull.',
      colors: ['#ff5a36', '#22242a', '#d8dde6'],
      params: { gripPressure: 1.8, rollerSpeed: 1, rippleWave: 0, printDensity: 0.35, scanWidth: 0.04, fluffRate: 0 },
      parts: { paper: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
