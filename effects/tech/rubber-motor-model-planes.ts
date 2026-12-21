import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  winderClickFlash,
  winderDial,
  winderGearTrain,
  winderHousing,
  winderPawl,
} from '../../shapes/tech-rubber-motor-model-planes.ts';

type Params =
  | 'size'
  | 'clickRate'
  | 'gearGlint'
  | 'turnCount'
  | 'gearTeeth'
  | 'pawlSwing'
  | 'strandTension'
  | 'sparks';

// Two seconds is an exact integer number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// Snappy mount onto the bench before the standing sustained loop takes over cleanly past attack.
const OPEN = 0.26;
// Clean ratchet lock and retract after stop().
const RELEASE = 0.55;

/** Clean solid scale-down close over release: brief lock-swell then shrinks smoothly to 0 before the end. */
function shutScale(endAt: number): (e: number) => number {
  return (e) => {
    if (e < 0.16) return 1 + 0.06 * ease.out(e / 0.16);
    if (e >= endAt) return 0;
    return 1.06 * (1 - ease.in((e - 0.16) / (endAt - 0.16)));
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { size, clickRate, gearTeeth, turnCount, gearGlint: glint, pawlSwing: swing, strandTension: tension, sparks } = fx.p as Record<Params, number>;
  const S = size * 1.15;
  const clicks = Math.round(clickRate);
  const teeth = Math.round(gearTeeth);
  const turns = Math.round(turnCount);
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // Per-play seeded variation so different seeds produce visibly distinct crank angles and wood grain.
  const phase = fx.rand.next();
  const grainPhase = fx.rand.next();
  const crankTurns = Math.max(1, Math.round(clicks / 3));

  const introGrow = (u: number): number => 0.2 + 0.8 * ease.outBack(u);
  const anchorX = -0.10 * S;
  const anchorY = 0.02 * S;
  const base = 0.85 * S;
  const hub = base + 0.06 * S;
  const away = (2 - Math.sqrt(3)) * hub;
  const growPos = (pos: readonly [number, number, number]) => (u: number): [number, number, number] => {
    const g = introGrow(u);
    return [anchorX + (pos[0] - anchorX) * g, base + anchorY + (pos[1] - base - anchorY) * g, pos[2] * g];
  };
  const introAlpha = flat ? 1 : fade(0.14, 0);
  const closeBody = flat
    ? { size: shutScale(0.76) }
    : { size: shutScale(0.76), alpha: keys([0, 1], [0.5, 1], [0.78, 0]) };
  const closeDetail = flat
    ? { size: shutScale(0.42) }
    : { size: shutScale(0.42), alpha: keys([0, 1], [0.25, 1], [0.44, 0]) };

  // ---- 1. Wooden hand-winder housing & bench plinth (`housing`)
  const housingPos = [-0.10 * S, base - 0.22 * S, -away - 0.11 * S] as const;
  fx.mesh({ name: 'housing', at: OPEN, size: S, pos: [-0.1 * S, away + 0.29 * S, base - 0.22 * S],
    geometry: { kind: 'extrude', depth: 0.36, bevel: 0.022, outline: [
      [-0.7, -0.52], [0.76, -0.52], [0.76, -0.37], [0.76, -0.06], [0.72, -0.03],
      [0.32, -0.03], [0.28, 0.15], [0.17, 0.15], [0.06, 0.31], [-0.14, 0.4], [-0.34, 0.31],
      [-0.44, 0.15], [-0.58, 0.15], [-0.66, 0.05], [-0.7, -0.37],
    ] }, color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none', close: closeBody });
  for (const main of [true, false]) {
    const n = main ? teeth : 8;
    const outline = Array.from({ length: 4 * n }, (_, i): [number, number] => {
      const tooth = i % 4;
      const a = TAU * (Math.floor(i / 4) + (main ? [0.04, 0.48, 0.68, 0.86] : [0.08, 0.36, 0.56, 0.84])[tooth]!) / n;
      const r = tooth === 1 || tooth === 2 ? (main ? 0.62 : 0.3) : (main ? 0.45 : 0.18);
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    fx.mesh({ name: 'gears', at: OPEN, size: S, pos: [(main ? -0.24 : 0.54) * S, away, hub],
      geometry: { kind: 'extrude', depth: 0.2, outline }, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.12, emissive: 0,
      tilt: u => {
        const tick = calm ? 0 : u * clicks;
        const f = tick - Math.floor(tick);
        const angle = (tick + 0.28 * (f - f ** 2.4) - phase) * TAU / n;
        return main ? angle : -angle - 0.39;
      }, fallback: 'none', close: closeDetail });
  }
  const housingW = 1.24 * S;
  const housingH = 0.76 * S;
  const housingP = { clicks, jolt: calm ? 0 : 1, phase: grainPhase, solid };

  fx.shape(winderHousing, { facing: 'upright',
    name: 'housing',
    loop: false,
    dur: OPEN,
    pos: growPos(housingPos),
    size: [(u) => housingW * introGrow(u), (u) => housingH * introGrow(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.12,
    alpha: introAlpha,
    p: { ...housingP, jolt: 0 },
    close: closeBody,
  });
  fx.shape(winderHousing, { facing: 'upright',
    name: 'housing',
    at: OPEN,
    pos: housingPos,
    size: [housingW, housingH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.12,
    p: housingP,
    close: closeBody,
  });

  // ---- 2. Turn-count index arc curving over the upper gear rim (`turnDial`)
  const dialPos = [-0.24 * S, base + 0.52 * S, -away] as const;
  const dialW = 0.98 * S;
  const dialH = 0.62 * S;
  const dialP = { turns, clicks, calm: calmFlag, solid };

  fx.shape(winderDial, { facing: 'upright',
    name: 'turnDial',
    loop: false,
    dur: OPEN,
    pos: growPos(dialPos),
    size: [(u) => dialW * introGrow(u), (u) => dialH * introGrow(u)],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    alpha: introAlpha,
    p: { ...dialP, calm: 1 },
    close: closeDetail,
  });
  fx.shape(winderDial, { facing: 'upright',
    name: 'turnDial',
    at: OPEN,
    pos: dialPos,
    size: [dialW, dialH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    p: dialP,
    close: closeDetail,
  });

  // ---- 3. Wound twisted rubber strand extending right from the pinion hook (`strand`)
  const strandStart = 0.80 * S;
  const strandLen = 0.84 * tension * S;
  const strandCoils = 1.6 + turns * 0.28 + tension * 0.8;
  const strandAmp = (0.062 + 0.062 * tension) * S;
  const strandClose = {
    size: keys([0, 1], [0.4, 0]),
    alpha: keys([0, 1], [0.36, 1], [0.42, 0]),
  };

  for (const sign of [1, -1] as const) {
    fx.ribbon({
      name: 'strand',
      at: OPEN * 0.5,
      path: (s, u) => {
        const x = strandStart + s * strandLen;
        const env = Math.sin(s * Math.PI);
        const a = s * strandCoils * TAU - (calm ? 0 : u * clicks * TAU) + sign * 1.1;
        return [x, hub + sign * strandAmp * env * Math.sin(a), -away + 0.104 * S + sign * strandAmp * env * Math.cos(a)];
      },
      width: (0.068 + 0.026 * tension) * S * (flat ? 1.2 : 1.0),
      taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
      color: sign > 0 ? ['secondary', 'primary', 'accent'] : ['accent', 'accent', 'core'],
      alpha: 0.96,
      glow: 0.3,
      segments: 20,
      close: strandClose,
    });
  }

  // ---- 4. Meshed brass gear train, hook shaft & revolving hand crank (`gears`)
  const gearsPos = [0.06 * S, hub, -away + 0.104 * S] as const;
  const gearsW = 1.04 * S;
  const gearsH = 0.90 * S;
  const gearsP = { teeth, clicks, crankTurns, glint, phase, calm: calmFlag, solid };

  fx.shape(winderGearTrain, { facing: 'upright',
    name: 'gears',
    loop: false,
    dur: OPEN,
    pos: growPos(gearsPos),
    size: [(u) => gearsW * introGrow(u), (u) => gearsH * introGrow(u)],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.36,
    alpha: introAlpha,
    p: { ...gearsP, calm: 1 },
    close: closeBody,
  });
  fx.shape(winderGearTrain, { facing: 'upright',
    name: 'gears',
    at: OPEN,
    pos: gearsPos,
    size: [gearsW, gearsH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.36,
    p: gearsP,
    close: closeBody,
  });

  // ---- 5. Side-mounted brass ratchet pawl & tension leaf spring (`pawl`)
  const pawlPos = [-0.88 * S, base + 0.24 * S, -away + 0.16 * S] as const;
  const pawlS = 0.48 * S;
  const pawlP = { clicks, swing, glint, calm: calmFlag, solid };

  fx.shape(winderPawl, { facing: 'upright',
    name: 'pawl',
    loop: false,
    dur: OPEN,
    pos: growPos(pawlPos),
    size: (u) => pawlS * introGrow(u),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.42,
    alpha: introAlpha,
    p: { ...pawlP, calm: 1 },
    close: closeDetail,
  });
  fx.shape(winderPawl, { facing: 'upright',
    name: 'pawl',
    at: OPEN,
    pos: pawlPos,
    size: pawlS,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.42,
    p: pawlP,
    close: closeDetail,
  });

  // ---- 6. Faint flash of light jumping across the pawl on every click (`clickFlash`)
  // When the game recolours clickFlash alone, let primary carry the single colour strongly rather than washing to white.
  const flashCore: Role = fx.recoloured('clickFlash', true) ? 'primary' : 'core';
  const flashPos = [-0.74 * S, base + 0.38 * S, -away + 0.19 * S] as const;
  const flashW = 0.62 * S;
  const flashH = 0.56 * S;
  const flashP = { clicks, glint, swing, calm: calmFlag, solid };

  fx.shape(winderClickFlash, {
    name: 'clickFlash',
    at: OPEN,
    pos: flashPos,
    size: [flashW, flashH],
    color: 'accent',
    color2: flashCore,
    color3: 'primary',
    glow: 0.9,
    p: flashP,
    close: closeDetail,
  });

  // Opening engage click flash & snappy stop lock-click flash (finishes before body shrinks away).
  fx.shape(winderClickFlash, {
    name: 'clickFlash',
    loop: false,
    at: 0.08,
    dur: 0.22,
    pos: flashPos,
    size: [flashW * 0.9, flashH * 0.9],
    color: 'accent',
    color2: flashCore,
    color3: 'primary',
    glow: 0.9,
    p: { clicks: 1, glint: glint * 1.1, swing, calm: calmFlag, solid },
  });
  fx.shape(winderClickFlash, {
    name: 'clickFlash',
    when: 'stop',
    at: 0.0,
    dur: 0.20,
    pos: flashPos,
    size: [flashW * 1.05, flashH * 1.05],
    color: 'accent',
    color2: flashCore,
    color3: 'primary',
    glow: 0.95,
    p: { clicks: 1, glint: glint * 1.25, swing, calm: calmFlag, solid },
  });

  // Click-synced warm light right at the pawl-to-tooth contact point.
  fx.light({
    name: 'clickFlash',
    at: OPEN,
    pos: [-0.62 * S, base + 0.46 * S],
    color: 'accent',
    intensity: (u) => {
      if (calm) return 0.45 * glint;
      const c = (u * clicks) % 1;
      return (0.25 + 0.95 * Math.exp(-c * 7)) * glint;
    },
    radius: 2.2 * S,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 7. Fine brass click sparks flicking off the pawl with real gravity (`sparks`)
  // Max life 0.5 s divides PERIOD = 2 s cleanly so the sustained stream loops without jump.
  const sparkRate = sparks * fx.intensity;
  const sparkOrigin = { shape: 'disc' as const, r: 0.08 * S, at: [-0.62 * S, base + 0.46 * S] as const };
  const sparkClose = { size: keys([0, 1], [0.35, 0]) };
  const sparkSizeOver = pix ? keys([0, 0.4], [0.15, 1], [0.7, 0.75], [1, 0]) : fall(0.35);
  const sparkAlphaOver = pix ? undefined : fade(0.06, 0.35);

  if (sparks > 0) {
    fx.sprites({
      name: 'sparks',
      at: OPEN * 0.6,
      sprite: 'spark',
      rate: calm ? sparkRate * 0.45 : sparkRate,
      life: [0.24, 0.5],
      from: sparkOrigin, depthOffset: p => -away + S * (0.19 + (p.r[3] - 0.5) * p.u * 0.7),
      dir: 2.15,
      spread: calm ? 0.65 : 1.15,
      speed: calm ? [0.65 * S, 1.3 * S] : [1.35 * S, 2.75 * S],
      gravity: 5.4 * S,
      drag: 1.5,
      size: [0.052 * S, 0.086 * S],
      aspect: pix ? [1.2, 1.8] : [2.0, 3.4],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'primary', 'accent'],
      glow: 0.95,
      close: sparkClose,
    });

    // Opening engage spark puff.
    fx.sprites({
      name: 'sparks',
      loop: false,
      at: 0.1,
      sprite: 'mote',
      count: Math.max(3, Math.round(sparks * 0.4 * k)),
      life: [0.22, 0.4],
      from: sparkOrigin, depthOffset: p => -away + S * (0.19 + (p.r[3] - 0.5) * p.u * 0.7),
      dir: 2.0,
      spread: 1.3,
      speed: calm ? [0.6 * S, 1.1 * S] : [1.2 * S, 2.4 * S],
      gravity: 4.8 * S,
      drag: 2.0,
      size: [0.055 * S, 0.09 * S],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    // Stop lock-click spark snap (finishes well before RELEASE ends).
    fx.sprites({
      name: 'sparks',
      when: 'stop',
      at: 0.03,
      sprite: 'spark',
      count: Math.max(4, Math.round(sparks * 0.55 * k)),
      life: [0.18, 0.34],
      from: sparkOrigin, depthOffset: p => -away + S * (0.19 + (p.r[3] - 0.5) * p.u * 0.7),
      dir: 2.1,
      spread: 1.4,
      speed: calm ? [0.7 * S, 1.3 * S] : [1.6 * S, 3.1 * S],
      gravity: 5.8 * S,
      drag: 2.2,
      size: [0.055 * S, 0.09 * S],
      aspect: pix ? [1.2, 1.8] : [2.2, 3.6],
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: pix ? undefined : ramp(1, 0.25, ease.out),
      color: ['core', 'primary', 'accent'],
      glow: 1,
    });
  }

  // ---- Audio & camera feel
  fx.sound('coin', { at: 0.06, pitch: 1.75, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 1.2 + clicks * 0.05, volume: 0.4 });
  fx.sound('pop', { when: 'stop', pitch: 1.55, volume: 0.65 });

  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.035, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.055 });
  }
}

export default defineEffect({
  id: 'tech.rubber-motor-model-planes',
  title: 'Rubber-Motor Model Planes',
  category: 'tech',
  source: 'rubber-motor-model-planes/hand-winder-click-count',
  use: 'Place on a workshop bench or craft station while winding a rubber-motor mechanism: the wooden hand winder turns its brass gear train, clicks its side ratchet pawl with a flash of light, counts turns and tensions the strand until stopped.',
  find: {
    en: [
      'rubber motor model planes',
      'hand winder',
      'ratchet pawl',
      'gear train',
      'click count',
      'winding crank',
      'clockwork ratchet',
      'bench winder',
      'turn counter',
    ],
    zh: ['橡皮筋航模', '手摇绕线器', '棘轮棘爪', '齿轮组', '绕圈计数', '机械发条'],
  },
  events: ['charge.gather'],
  kind: 'orbit', objects: ['housing', 'turnDial', 'strand', 'gears', 'pawl'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.35,
  center: [0.1, 1.0375],
  // At size 1.55 (S = 1.7825) and strandTension 1.8, strand extends to ~4.12 units right (4.02 from center [0.1, 0.06]).
  extentMax: 4.3,
  params: {
    size: {
      default: 1.0,
      min: 0.65,
      max: 1.55,
      about: 'Overall scale of the hand winder assembly in units; 1.0 fits a compact bench prop.',
    },
    clickRate: {
      default: 4,
      min: 2,
      max: 8,
      about: 'Ratchet clicks per 2 s winding loop; higher values crank faster and flash the pawl more often. Rounded to a whole number.',
    },
    gearGlint: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Strength and reach of the sliding brass gear sheen and the jumping pawl click flash.',
    },
    turnCount: {
      default: 6,
      min: 2,
      max: 12,
      about: 'Number of turn-count index ticks along the upper counter arc and coils along the rubber strand. Rounded to a whole number.',
    },
    gearTeeth: {
      default: 12,
      min: 8,
      max: 16,
      about: 'Teeth round the main ratchet wheel; 8 draws chunky cogs, 16 fine clockwork teeth. Rounded to a whole number.',
    },
    pawlSwing: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'How far the brass ratchet pawl kicks up on each tooth and how wide its click arc reaches.',
    },
    strandTension: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Length and twist amplitude of the wound rubber strand extending from the pinion hook.',
    },
    sparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Fine brass click sparks flicked off the pawl per second while winding; 0 for none.',
    },
  },
  variants: {
    brassClockwork: {
      about: 'Warm polished brass gears on a walnut bench with fine teeth, vivid sheen and bright high clicks.',
      colors: ['#f5c542', '#8c4e27', '#ff8c2e'],
      params: { gearTeeth: 16, gearGlint: 1.7, clickRate: 6, turnCount: 10 },
      pitch: 1.25,
    },
    overwind: {
      about: 'A fast, high-tension wind with rapid clicks, wide pawl kicks, a taut strand and hot sparks.',
      colors: ['#ff5e3a', '#4a235a', '#ffe047'],
      params: { clickRate: 8, pawlSwing: 1.8, gearGlint: 1.6, strandTension: 1.5, sparks: 24, turnCount: 12 },
      shake: 1.6,
      speed: 1.2,
    },
    miniBench: {
      about: 'A compact pocket winder with chunky teeth, slow steady clicks and a gentle workshop rattle.',
      colors: ['#6ee7b7', '#2b5876', '#facc15'],
      params: { size: 0.68, gearTeeth: 8, clickRate: 2, turnCount: 4, sparks: 4, strandTension: 0.5 },
      volume: 0.65,
      shake: 0.4,
    },
    quietCheck: {
      about: 'A slow inspection wind with no sparks or strand, showing only the bare gears, pawl and counter arc.',
      colors: ['#56ccf2', '#2f4b7c', '#ff9f43'],
      params: { clickRate: 3, turnCount: 8, gearGlint: 1.2, sparks: 0 },
      parts: { strand: { off: true }, sparks: { off: true } },
      volume: 0.5,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
