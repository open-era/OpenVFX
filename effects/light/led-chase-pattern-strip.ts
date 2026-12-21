import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ledBeacon, ledLamps, ledRail } from '../../shapes/light-led-chase-pattern-strip.ts';

type Params =
  | 'stripLength'
  | 'lampCount'
  | 'hopSpeed'
  | 'tailLength'
  | 'lampSize'
  | 'pulses'
  | 'stripTilt'
  | 'motes';

const UP = Math.PI / 2;
// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24), and divides 1 s, 2/3 s, 0.5 s passes.
const PERIOD = 2;
// Brief power-on sweep before handing off seamlessly to the standing chase loop.
const OPEN = 0.24;
// Clean close window when stop() is called.
const RELEASE = 0.55;

/** Closing scale curve for standing strip shapes: slight pop then shrink cleanly to zero before release ends. */
function closeIn(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  return 1.06 * (1 - ease.in(clamp01((e - 0.14) / 0.72)));
}

const closeRibbonSize = keys([0, 1], [0.1, 1.05], [0.58, 0]);

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), the strip breathes calmly without hopping. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.stripLength;
  const nLamps = Math.round(fx.p.lampCount);
  const rawPasses = calm ? 0 : Math.round(fx.p.hopSpeed);
  const absPasses = Math.abs(rawPasses);
  const dir = rawPasses < 0 ? -1 : 1;
  const tailFrac = fx.p.tailLength;
  const bulbScale = fx.p.lampSize;
  const numPulses = Math.round(fx.p.pulses);
  const tilt = fx.p.stripTilt;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onDark = fx.look.backdrop !== 'light';
  const breathe = pulse(1);

  const hot = (part: string): Role => (fx.recoloured(part, true) || !onDark ? 'accent' : 'core');
  // Ribbon close: stays solid while thinning in flat themes, then drops alpha to 0 once width is gone so no zero-width
  // ribbon vertices remain on the final frame.
  const closeRibbon = {
    size: closeRibbonSize,
    alpha: flat ? (e: number) => (e < 0.6 ? 1 : 0) : keys([0, 1], [0.46, 1], [0.64, 0]),
  };

  // Strip geometry in local effect units (tilted by `stripTilt` around origin).
  const quadW = 0.64 * L + 0.24;
  const quadH = 0.64 + 0.2 * bulbScale * Math.sqrt(chunk);
  const lampSpanUv = 0.72;
  const lampHalfWorld = quadW * lampSpanUv;
  const stripPoint = (localX: number, localY = 0): Vec2 => [
    localX * cosT - localY * sinT,
    localX * sinT + localY * cosT,
  ];
  const lampX = (idx: number): number => {
    const t = nLamps > 1 ? idx / (nLamps - 1) : 0.5;
    return lerp(-lampHalfWorld, lampHalfWorld, t);
  };
  const closeStrip = flat
    ? { size: (e: number) => (closeIn(e) < 0.34 ? 0 : closeIn(e)) }
    : { size: closeIn };

  // ---- 1. Rail (bench mounting bar with copper traces & terminal end-caps) ----
  const railParams = { halfW: 0.84, halfH: 0.38, bloom: soft ? 0.72 : 0 };
  fx.shape(ledRail, {
    name: 'rail',
    loop: false,
    dur: OPEN,
    size: [(u) => quadW * (0.25 + 0.75 * ease.outBack(u)), (u) => quadH * (0.5 + 0.5 * ease.out(u))],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: railParams,
  });
  fx.shape(ledRail, {
    name: 'rail',
    at: OPEN,
    size: [quadW, quadH],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    p: railParams,
    close: closeStrip,
  });

  // ---- 2. Trail (luminous afterglow streak ribbon sweeping along the copper trace behind each hopping chase pulse) ----
  // Placed between the rail and the lamps so the glowing trace illuminates the strip without obscuring the discrete bulbs.
  const trailDur = absPasses > 0 ? PERIOD / absPasses : PERIOD;
  const trailW = (0.14 + 0.1 * bulbScale) * (flat ? 0.86 : 1.12);
  for (let pIdx = 0; pIdx < numPulses; pIdx += 1) {
    const offset = pIdx / numPulses;
    const sweepSpan = Math.min(0.68, Math.max(0.18, tailFrac / numPulses));
    fx.ribbon({
      name: 'trail',
      at: OPEN,
      dur: trailDur,
      path: (s, u) => {
        if (absPasses === 0) {
          const x = lerp(-lampHalfWorld * 0.88, lampHalfWorld * 0.88, s);
          return stripPoint(x, 0.05 * quadH * Math.sin(s * Math.PI * 2));
        }
        // Keep each pass segment strictly inside [0, 1] along the strip to avoid wrap flyback across the row.
        const phase = (u + offset) % 1;
        const headFrac = dir > 0 ? phase : 1 - phase;
        const tailEnd = dir > 0 ? Math.max(0, headFrac - sweepSpan) : Math.min(1, headFrac + sweepSpan);
        const f = lerp(tailEnd, headFrac, s);
        return stripPoint(lerp(-lampHalfWorld, lampHalfWorld, f), 0);
      },
      head: 1,
      tail: 0,
      width: (u) => {
        if (absPasses === 0) return trailW * (0.5 + 0.35 * breathe(u));
        const phase = (u + offset) % 1;
        // Pinch cleanly to zero right at the strip wrap edge so the restart at lamp 1 is crisp.
        const edge = Math.min(clamp01(phase / 0.06), clamp01((1 - phase) / 0.06));
        return trailW * edge;
      },
      taper: (s) => 0.16 + 0.84 * ease.out(s),
      color: soft ? ['secondary', 'accent', 'primary'] : 'primary',
      alpha: flat ? 1 : 0.84,
      glow: soft ? 0.88 : 0.15,
      segments: 18,
      close: closeRibbon,
    });
  }

  // ---- 3. Lamps (discrete row of LED bulbs with hopping bright spot, stepped afterglow & recessed dark gaps) ----
  const bulbUv = Math.min(0.42, (0.24 + 0.1 * bulbScale) * Math.sqrt(chunk));
  const lampParams = {
    count: nLamps,
    span: lampSpanUv,
    bulb: bulbUv,
    passes: rawPasses,
    tail: tailFrac,
    pulses: numPulses,
    bloom: soft ? 0.96 : 0,
  };
  fx.shape(ledLamps, {
    name: 'lamps',
    loop: false,
    dur: OPEN,
    size: [(u) => quadW * (0.25 + 0.75 * ease.outBack(u)), (u) => quadH * (0.5 + 0.5 * ease.out(u))],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.88 : 0.1,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...lampParams, passes: 0 },
  });
  fx.shape(ledLamps, {
    name: 'lamps',
    at: OPEN,
    size: [quadW, quadH],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.88 : 0.1,
    p: lampParams,
    close: closeStrip,
  });

  // ---- 4. Hopper (bold four-point beacon flare hopping from lamp to lamp on each active chase spot) ----
  // Switches off swiftly on stop() before the rail shrinks shut so it never detaches from the strip end.
  const beaconSize = (0.28 + 0.15 * bulbScale) * Math.sqrt(chunk);
  const closeHopper = flat
    ? { size: (e: number) => (e < 0.34 ? 1 - ease.in(e / 0.34) : 0) }
    : { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.38, 0]) };
  const beaconCount = absPasses === 0 ? 1 : numPulses;
  for (let pIdx = 0; pIdx < beaconCount; pIdx += 1) {
    const pulseShift = (pIdx * nLamps) / numPulses;
    const hopperPos = (u: number): Vec2 => {
      if (absPasses === 0) return stripPoint(0, 0);
      const raw = (((dir * absPasses * u * nLamps + pulseShift) % nLamps) + nLamps) % nLamps;
      const idx = Math.floor(raw);
      return stripPoint(lampX(idx), 0);
    };
    fx.shape(ledBeacon, {
      name: 'hopper',
      at: OPEN,
      pos: hopperPos,
      size: (u) => {
        if (absPasses === 0) return beaconSize * (0.78 + 0.3 * breathe(u));
        const raw = (((dir * absPasses * u * nLamps + pulseShift) % nLamps) + nLamps) % nLamps;
        const pop = 1.18 - 0.3 * ease.out(raw - Math.floor(raw));
        return beaconSize * pop;
      },
      rot: tilt,
      color: 'accent',
      color2: 'accent',
      color3: hot('hopper'),
      glow: soft ? 0.95 : 0.15,
      p: { radius: 0.48, sharp: 2.2, bloom: soft ? 0.96 : 0 },
      close: closeHopper,
    });
  }

  // Moving / breathing strip light anchored on the bench row.
  fx.light({
    name: 'hopper',
    at: OPEN,
    pos: [0, 0.14],
    color: 'accent',
    intensity: (u) => 0.85 + 0.3 * breathe(u),
    radius: 1.5 * L + 0.8,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- 5. Motes (warm air dust motes rising by convection above the glowing bench strip) ----
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const moteSize: readonly [number, number] = pix ? [0.052, 0.085] : [0.068, 0.12];
  const moteSizeOver = pix ? keys([0, 0.4], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.76, 0.72], [1, 0.15]);
  const moteAlphaOver = pix ? undefined : fade(0.12, 0.36);
  const motePaint: readonly Role[] = onDark ? ['accent', 'primary', 'secondary'] : ['accent', 'primary'];

  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: fx.p.motes * fx.intensity,
      life: [0.65, 1],
      from: { shape: 'line', from: stripPoint(-lampHalfWorld, 0.14), to: stripPoint(lampHalfWorld, 0.14) },
      dir: UP,
      spread: 0.55,
      speed: [0.28, 0.62],
      gravity: -1.45,
      drag: 1.0,
      wobble: { amp: calm ? 0.02 : 0.09, freq: 1.3 },
      size: moteSize,
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: motePaint,
      glow: 0.92,
      close: shrinkOut,
    });
    // Crisp power-on spark flick from the strip terminals.
    fx.sprites({
      name: 'motes',
      loop: false,
      sprite: 'spark',
      count: Math.min(12, Math.max(4, Math.round(fx.p.motes * 0.45))) * k,
      emit: 0.12,
      life: [0.22, 0.38],
      from: { shape: 'line', from: stripPoint(-lampHalfWorld, 0), to: stripPoint(lampHalfWorld, 0) },
      dir: UP,
      spread: 1.2,
      speed: [0.6, 1.35],
      gravity: 2.4,
      drag: 1.8,
      size: pix ? [0.04, 0.065] : [0.042, 0.07],
      aspect: pix ? 1 : [1.8, 3],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.75, 0.45], [0.76, 0]) : keys([0, 0.3], [0.2, 1], [1, 0]),
      alphaOver: moteAlphaOver,
      color: [hot('motes'), 'primary', 'secondary'],
      glow: 0.9,
    });
    // Quick upward pop when the strip shuts off.
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'mote',
      count: Math.min(10, Math.max(3, Math.round(fx.p.motes * 0.35))) * k,
      emit: 0.08,
      life: [0.16, 0.24],
      from: { shape: 'line', from: stripPoint(-lampHalfWorld, 0.04), to: stripPoint(lampHalfWorld, 0.04) },
      dir: UP,
      spread: 0.8,
      speed: [0.45, 0.9],
      gravity: -1.0,
      drag: 1.4,
      size: moteSize,
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0),
      color: motePaint,
      glow: 0.9,
    });
  }

  // ---- Feel & sound ----
  fx.feel({ at: 0, shake: 0.05, zoom: 0.01 });
  fx.sound('sparkle', { at: 0, pitch: 1.25, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 0.9 + 0.12 * absPasses, volume: 0.35 });
  fx.sound('pop', { when: 'stop', pitch: 0.85, volume: 0.45 });
}

export default defineEffect({
  id: 'light.led-chase-pattern-strip',
  title: 'LED Chase Pattern Strip',
  category: 'light',
  kind: 'lamprow',
  objects: ['rail'],
  use: 'A workbench or corridor strip of tiny LED lamps chases in a steady hopping loop with a fading afterglow trail: place it along a panel, runway or console and stop it when powered off.',
  find: {
    en: ['led', 'led strip', 'chase light', 'marquee', 'lamp chain', 'runway lights', 'sequencer', 'blinking strip', 'neon strip'],
    zh: ['跑马灯', '灯带', 'LED灯条', '追光灯带', '串联灯泡', '霓虹灯带'],
  },
  events: ['objective', 'ui.target', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.5,
  center: [0, 0.35],
  extentMax: 4.5,
  elemental: true,
  source: 'led-chase-pattern-strip/hopping-lamp-chain-cascade',
  params: {
    stripLength: {
      default: 3,
      min: 1.5,
      max: 4.6,
      about: 'Length of the bench LED strip in units; 3 spans a standard control panel or doorway.',
    },
    lampCount: {
      default: 8,
      min: 4,
      max: 16,
      about: 'Number of discrete LED lamps mounted in a row along the strip; rounded to a whole number.',
    },
    hopSpeed: {
      default: 1,
      min: -3,
      max: 3,
      about: 'Full passes the bright chase spot hops down the strip per 2 s loop; negative chases right to left, 0 holds steady. Rounded to a whole number so the loop has no jump.',
    },
    tailLength: {
      default: 0.34,
      min: 0.12,
      max: 0.75,
      about: 'Share of the lamp row lit by the fading afterglow trail behind each hopping bright spot.',
    },
    lampSize: {
      default: 1,
      min: 0.6,
      max: 1.65,
      about: 'Size of each LED bulb and hopping flare: 0.6 is fine indicator dots, 1.65 bold marquee bulbs.',
    },
    pulses: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Number of simultaneous bright chase pulses walking along the strip; rounded to a whole number.',
    },
    stripTilt: {
      default: 0,
      min: -0.65,
      max: 0.65,
      about: 'Tilt angle of the LED strip in radians: 0 lies horizontal, positive slants upward to the right.',
    },
    motes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Warm dust motes drifting upward above the lit lamp strip per second; 0 for none.',
    },
  },
  variants: {
    marquee: {
      about: 'A warm-amber theatre marquee: twelve big golden bulbs chasing in double-pulse formation with crisp halos.',
      colors: ['#ffc845', '#6e3b14', '#fff5b0'],
      params: { lampCount: 12, hopSpeed: 2, pulses: 2, lampSize: 1.45, tailLength: 0.26 },
    },
    runway: {
      about: 'A long aviation guide strip: rapid cyan beacon pulses streaking across fourteen lamps with long afterglow tails.',
      colors: ['#38d9ff', '#16386e', '#a8f7ff'],
      params: { stripLength: 4.2, lampCount: 14, hopSpeed: 3, tailLength: 0.56, lampSize: 0.9 },
    },
    hazard: {
      about: 'A caution warning bar: bold crimson-amber pulses reversing right-to-left with three chasing spots and no dust motes.',
      colors: ['#ff4824', '#5c1414', '#ffd038'],
      params: { hopSpeed: -2, pulses: 3, lampCount: 9, lampSize: 1.35, tailLength: 0.22, motes: 0 },
    },
    steelRailPulse: {
      about: 'A single blue-white pulse runs along a steel rail, leaving a short cyan trail.',
      colors: ['#39d7ff', '#0865ab', '#b6f6ff'],
      params: { stripLength: 3.9, lampCount: 16, hopSpeed: 2, tailLength: 0.23, lampSize: 0.85, motes: 0 },
      parts: {
        rail: { colors: ['#b1becb', '#526071', '#edf5fc'] },
        hopper: { size: 0.7 },
        lamps: { off: true },
      },
    },
    workbench: {
      about: 'A compact vintage green-phosphor bench test strip tilted slightly, with six crisp diodes and gentle dust motes.',
      colors: ['#4ce87a', '#1b4d32', '#d4ff78'],
      speed: 0.75,
      params: { stripLength: 2.1, lampCount: 6, stripTilt: 0.22, tailLength: 0.4, motes: 8 },
    },
    stringLights: {
      about: 'A slow warm-white festoon strand: sixteen tiny bulbs on a slanting cord, chasing in sequence without the mounting rail.',
      colors: ['#ffcf7a', '#7a531f', '#fff7dc'],
      speed: 0.5,
      params: { stripLength: 3.4, lampCount: 16, lampSize: 0.95, stripTilt: -0.32, tailLength: 0.42, motes: 6 },
      parts: {
        rail: { off: true },
        trail: { off: true },
        hopper: { size: 0.55 },
      },
    },
    bunting: {
      about: 'A string of warm golden bulbs hung on a gentle slant, with a bright pulse chasing bulb to bulb along the bunting.',
      colors: ['#ffb44d', '#7a3d12', '#ffe6a8'],
      speed: 0.85,
      params: { stripLength: 3.4, lampCount: 14, hopSpeed: 1, lampSize: 0.92, stripTilt: -0.3, tailLength: 0.34, pulses: 1, motes: 5 },
      parts: {
        rail: { off: true },
        hopper: { size: 0.8 },
      },
    },
    chargingRack: {
      about: 'A vertical drone charging rack: electric green indicators climb bay by bay up an upright strip on a sturdy graphite rail.',
      colors: ['#3dffa8', '#0f4a3c', '#e0fff2'],
      speed: 0.7,
      params: { stripLength: 3.2, lampCount: 9, hopSpeed: 1, tailLength: 0.34, lampSize: 1.3, motes: 0 },
      parts: {
        rail: { colors: ['#6a7785', '#2a323c', '#c3d2df'], rotation: Math.PI / 2, stretch: [1, 1.35] },
        trail: { rotation: Math.PI / 2 },
        lamps: { rotation: Math.PI / 2 },
        hopper: { rotation: Math.PI / 2, size: 0.8 },
      },
    },
    beatChase: {
      about: 'A beat-synced club strip: a bright hot-pink pulse steps from lamp to lamp on every beat at 120 BPM, with a short crisp trail and no dust.',
      colors: ['#ff2bd6', '#3a0a5c', '#4dfcff'],
      glow: 1.15,
      params: { lampCount: 4, hopSpeed: 1, pulses: 1, lampSize: 1.05, tailLength: 0.22, motes: 0 },
    },
    amberGripper: {
      about: 'A short, compact amber strip of indicator LEDs chasing tight along a dark steel robot arm rail with no dust.',
      colors: ['#ffb01f', '#3a2410', '#ffe08a'],
      glow: 1.05,
      params: { stripLength: 1.6, lampCount: 6, hopSpeed: 2, tailLength: 0.25, lampSize: 0.85, pulses: 1, motes: 0 },
      parts: {
        rail: { colors: ['#5a6470', '#232a33', '#aebac7'] },
        hopper: { size: 0.75 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
