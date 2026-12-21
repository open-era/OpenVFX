import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { drumCloudBank, drumCloudBolt, drumCloudFlash, drumGroundPulse } from '../../shapes/drum-storm.ts';

type Params = 'beats' | 'span' | 'mass' | 'flash' | 'punch' | 'decay' | 'wisps' | 'jag';

/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Half-height of the main cloud bank quad as a share of its half-width. */
const BANK_H = 0.62;

/** Beat index and phase inside the current beat for layer time u in 0..1. A small beat offset keeps hits off the
 *  exact start of the period. */
function beatFrac(u: number, count: number): readonly [number, number] {
  const b = (((u % 1) + 1) % 1) * count + 0.2;
  const k = Math.floor(b);
  return [((k % count) + count) % count, b - k];
}

/** One drum hit: a snap to full power then a smooth decay over `decay` of the beat. Calm is a slow gentle swell. */
function strike(frac: number, decay: number, calm: boolean): number {
  if (frac < 0 || frac >= 1) return 0;
  if (calm) return 0.36 * Math.sin(Math.PI * frac) ** 2;
  const a = 0.035;
  if (frac < a) return ease.outCubic(frac / a);
  return (1 - clamp01((frac - a) / Math.max(0.08, decay))) ** 2;
}

/** Full and reduced-motion plays share this builder; `calm` turns each hit into a soft steady swell. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { beats, span, mass, flash, punch, decay, wisps, jag } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const count = Math.max(2, Math.round(beats));
  const s = span * k;
  const halfH = BANK_H * s;
  const deckY = 0.72 + halfH;
  const phaseA = fx.rand.next();
  const phaseB = (phaseA + 0.37) % 1;

  // A hit amount: the even/odd spot pair alternates beats; the downbeat carries a little more weight. Live `beat`
  // from the game replaces the fallback rhythm so every flash, swell, ripple and light follows real drum hits.
  const hit = (u: number, parity: number, amount: number): number => {
    const [j, frac] = beatFrac(u, count);
    if (!calm && parity >= 0 && j % 2 !== parity) return 0;
    const w = j === 0 ? 1 : 0.78;
    return clamp01(strike(frac, decay, calm) * w * amount);
  };
  const drive = (fallback: number): number => clamp01(fx.input('beat', fallback));
  const cloudPulse = (u: number): number => drive(hit(u, -1, punch));
  const cloudPower = (u: number): number => drive(0.06 + 0.94 * hit(u, -1, flash * 0.62));
  const flashEven = (u: number): number => drive(0.08 + 0.92 * hit(u, 0, flash * 0.96));
  const flashOdd = (u: number): number => drive(0.08 + 0.92 * hit(u, 1, flash * 0.86));
  const boltEven = (u: number): number => drive(hit(u, 0, flash * 0.94));
  const boltOdd = (u: number): number => drive(hit(u, 1, flash * 0.8));
  const poolPulse = (u: number): number => drive(0.32 + 0.68 * hit(u, -1, flash * 0.55 + punch * 0.28));
  const ripplePulse = (u: number): number => drive(0.16 + 0.84 * hit(u, -1, flash * 0.9));

  // Real smoke: dark cloud body in default looks, recolourable when the game gives colours of its own.
  const cloudRole: Role = fx.recoloured('clouds') ? 'secondary' : 'dark';
  const cloudRole2: Role = fx.recoloured('clouds') ? 'primary' : 'secondary';
  const cloudRole3: Role = fx.recoloured('clouds') ? 'accent' : 'primary';

  // On stop the cloud volumes erode through `open` and fade so nothing is left at the end of the release.
  const cloudClose = flat
    ? { p: { open: keys([0, 1], [0.72, 0]) }, alpha: keys([0, 1], [0.74, 1], [0.8, 0]) }
    : { p: { open: keys([0, 1], [0.86, 0]) }, alpha: keys([0, 1], [0.15, 1], [0.8, 0.3], [0.96, 0]) };
  const flashClose = { size: keys([0, 1], [0.5, 0]), p: { power: keys([0, 1], [0.6, 0]) } };
  const groundClose = { size: keys([0, 1], [0.55, 0]), p: { power: keys([0, 1], [0.6, 0]) } };

  // ---- pool: a lit pool of storm light lying on the floor beneath the cloud, brightening on every drum hit.
  fx.shape(drumGroundPulse, {
    name: 'pool', dur: PERIOD, space: 'ground', pos: [0, 0],
    size: (u) => 0.5 * s * (1 + 0.03 * cloudPulse(u)),
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.2 : 0, alpha: 1,
    p: { power: poolPulse, spread: 0.8, rings: 0, width: 0.06, pool: 1, phase: phaseA },
    close: groundClose,
  });

  // ---- ripples: pairs of drum rings rolling outward across the floor from each strike and fading as it decays.
  fx.shape(drumGroundPulse, {
    name: 'ripples', dur: PERIOD, space: 'ground', pos: [0, 0],
    size: (u) => 0.6 * s * (1 + 0.04 * cloudPulse(u)),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.26 : 0, alpha: 1,
    p: { power: ripplePulse, spread: 0.9, rings: 1, width: 0.075, pool: 0.12, phase: phaseB },
    close: groundClose,
  });

  // ---- clouds: three storm cloud banks in space (back crown, broad belly and front roll), each a ray-marched
  //      smoke volume in three.js whose billowing bank is the ordinary 2D projection. They swell and ripple on
  //      every drum hit and are lit from inside by the flashes.
  const cloudBank = (
    posX: (u: number) => number,
    posY: (u: number) => number,
    sizeX: (u: number) => number,
    sizeY: (u: number) => number,
    thickness: number,
    density: number,
    turbulence: number,
    flow: number,
    band: number,
    sag: number,
    churn: number,
    phase: number,
  ): void => {
    fx.volume({
      name: 'clouds', material: 'smoke', fallback: drumCloudBank, dur: PERIOD,
      pos: (u): Vec2 => [posX(u), posY(u)],
      size: [sizeX, sizeY],
      thickness,
      density: (u) => density * (1 + 0.32 * cloudPulse(u)),
      turbulence,
      flow,
      color: cloudRole, color2: cloudRole2, color3: cloudRole3,
      glow: soft ? 0.12 : 0,
      alpha: 1,
      p: {
        power: cloudPower,
        pulse: cloudPulse,
        open: 1,
        phase,
        band,
        sag,
        churn,
      },
      close: cloudClose,
    });
  };

  cloudBank(
    (u) => -0.38 * s + 0.03 * s * Math.sin(TAU * u + phaseA),
    (u) => deckY + 0.28 * halfH + 0.015 * halfH * Math.sin(TAU * u + phaseB),
    (u) => 0.8 * s * (1 + 0.05 * cloudPulse(u)),
    (u) => 0.84 * halfH * (1 + 0.07 * cloudPulse(u)),
    0.66 + 0.3 * mass,
    0.72 + 0.32 * mass,
    0.6 + 0.45 * mass,
    0.3 + 0.2 * mass,
    0.88, 0.35 + 0.25 * mass, 0.35 + 0.5 * mass, phaseB,
  );
  cloudBank(
    (u) => 0.02 * s * Math.sin(TAU * u + phaseA),
    (u) => deckY + 0.02 * halfH * Math.sin(TAU * u + phaseB),
    (u) => s * (1 + 0.055 * cloudPulse(u)),
    (u) => halfH * (1 + 0.07 * cloudPulse(u)),
    0.78 + 0.35 * mass,
    0.92 + 0.36 * mass,
    0.65 + 0.5 * mass,
    0.34 + 0.2 * mass,
    0.94, 0.45 + 0.3 * mass, 0.45 + 0.5 * mass, phaseA,
  );
  cloudBank(
    (u) => 0.34 * s + 0.03 * s * Math.sin(TAU * u + phaseB),
    (u) => deckY - 0.34 * halfH + 0.02 * halfH * Math.sin(TAU * u + phaseA),
    (u) => 0.72 * s * (1 + 0.06 * cloudPulse(u)),
    (u) => 0.82 * halfH * (1 + 0.08 * cloudPulse(u)),
    0.6 + 0.28 * mass,
    0.8 + 0.32 * mass,
    0.7 + 0.45 * mass,
    0.38 + 0.18 * mass,
    0.84, 0.4 + 0.25 * mass, 0.5 + 0.42 * mass, (phaseA + 0.62) % 1,
  );

  // ---- flash: internal cloud-cavity flashes alternating left and right on successive drum hits.
  fx.shape(drumCloudFlash, {
    name: 'flash', dur: PERIOD, pos: [-0.3 * s, deckY + 0.1 * halfH], size: [0.5 * s, 0.82 * halfH],
    color: 'core', color2: 'accent', color3: 'primary', material: 'lightning',
    glow: soft ? 0.9 : 0, alpha: 1,
    p: { power: flashEven, spot: 0.06, phase: phaseA, flare: 0.85, jag },
    close: flashClose,
  });
  fx.shape(drumCloudFlash, {
    name: 'flash', dur: PERIOD, pos: [0.3 * s, deckY - 0.02 * halfH], size: [0.47 * s, 0.78 * halfH],
    color: 'core', color2: 'accent', color3: 'primary', material: 'lightning',
    glow: soft ? 0.9 : 0, alpha: 1,
    p: { power: flashOdd, spot: -0.06, phase: phaseB, flare: 0.8, jag },
    close: flashClose,
  });

  // ---- bolts: forked in-cloud lightning strikes flickering inside the flash spots on each hit.
  fx.shape(drumCloudBolt, {
    name: 'bolts', dur: PERIOD, pos: [-0.04 * s, deckY + 0.08 * halfH], size: [0.92 * s, 0.85 * halfH],
    color: 'core', color2: 'accent', color3: 'primary', material: 'lightning',
    glow: soft ? 0.85 : 0, alpha: 1,
    p: { power: boltEven, jag, reach: 0.82, tilt: 0.1, width: 0.11, phase: phaseA },
    close: flashClose,
  });
  fx.shape(drumCloudBolt, {
    name: 'bolts', dur: PERIOD, pos: [0.22 * s, deckY + 0.06 * halfH], size: [0.62 * s, 0.58 * halfH],
    color: 'core', color2: 'accent', color3: 'primary', material: 'lightning',
    glow: soft ? 0.85 : 0, alpha: 1,
    p: { power: boltOdd, jag, reach: 0.76, tilt: -0.14, width: 0.095, phase: phaseB },
    close: flashClose,
  });

  // Lights inside the cloud volumes: they light the ray-marched smoke from within on every hit.
  fx.light({
    name: 'flash', dur: PERIOD, pos: [-0.36 * s, deckY + 0.04 * halfH], color: 'core',
    intensity: (u) => 0.2 * (0.5 + 0.5 * mass) + 1.5 * flashEven(u),
    radius: 2.1 * s,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });
  fx.light({
    name: 'flash', dur: PERIOD, pos: [0.36 * s, deckY + 0.02 * halfH], color: 'core',
    intensity: (u) => 0.2 * (0.5 + 0.5 * mass) + 1.4 * flashOdd(u),
    radius: 2.0 * s,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- wisps: spatial vapour puffs torn off the cloud belly, spread through depth, drifting down and sideways.
  const wispSize = (0.14 + 0.1 * mass) * s * (flat ? 1.25 : 1);
  fx.field({
    name: 'wisps', sprite: 'puff', dur: PERIOD,
    rate: wisps * fx.intensity * (calm ? 0.55 : 1),
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: 1.7 * s, h: 0.72 * halfH, d: 0.9 * s, at: [0, deckY - 0.28 * halfH, 0] },
    dir: -Math.PI / 2, spread: 1.15,
    speed: [0.2 + 0.1 * mass, 0.5 + 0.2 * mass],
    gravity: 0.2 + 0.16 * mass, drag: 0.85, dragZ: 0.7,
    size: [wispSize * 0.7, wispSize * 1.35],
    aspect: [1.25, 1.85],
    rot: [0, TAU], spin: [-0.45, 0.45],
    sizeOver: flat ? keys([0, 0.24], [0.22, 1], [0.74, 0.86], [1, 0]) : keys([0, 0.22], [0.24, 0.82], [0.7, 1], [1, 1.18]),
    alpha: flat ? 1 : 0.48,
    alphaOver: flat ? keys([0, 0], [0.12, 1], [0.72, 1], [0.9, 0]) : keys([0, 0], [0.2, 1], [0.7, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.12 : 0,
    flow: { strength: 0.16 + 0.08 * mass, scale: 0.72, scroll: 0.55, z: 0.12 },
    close: flat ? { size: keys([0, 1], [0.3, 0.55], [0.44, 0]) } : { size: keys([0, 1], [0.5, 0]) },
  });

  // Storm ambience, one drum hit per beat and a soft gust as the clouds clear on stop.
  fx.sound('rain', { loop: true, volume: 0.16, pitch: 0.62 });
  for (let i = 0; i < count; i += 1) {
    fx.sound(i === 0 ? 'boom' : 'hit', {
      at: (i * PERIOD) / count,
      volume: i === 0 ? 0.5 : 0.34,
      pitch: i === 0 ? 0.68 : 0.82 + 0.04 * (i % 2),
    });
  }
  fx.sound('whoosh', { when: 'stop', volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'weather.drumbeat-storm-clouds',
  title: 'Drumbeat storm clouds',
  category: 'weather',
  kind: 'fog',
  objects: [],
  use: 'Centre these thunderclouds overhead when a storm should flash internally, swell and roll its floor light in time with drum hits, either following the live beat input or its own steady rhythm.',
  find: {
    en: ['storm clouds flickering to drums', 'thunderclouds flashing on the beat', 'drum synced lightning storm', 'storm cloud pulsing to drum hits', 'rhythm reactive storm clouds', 'clouds flicker with drums'],
    zh: ['随鼓点闪烁的暴风云', '雷暴云跟着鼓点闪烁', '鼓点同步的雷雨云', '乌云随鼓声闪动', '节拍雷暴云'],
  },
  events: ['weather.storm', 'ui.target'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.85,
  extent: 2.7,
  extentMax: 4.2,
  center: [0, 1.15],
  params: {
    beats: { default: 4, min: 2, max: 5, about: 'Drum hits in two seconds when the game gives no live beat, rounded to whole beats.' },
    span: { default: 2.15, min: 1.6, max: 2.9, about: 'Half-width of the storm cloud bank in units.' },
    mass: { default: 0.72, min: 0.4, max: 1, about: 'Fullness and thickness of the cloud bank and its torn vapour.' },
    flash: { default: 0.85, min: 0.4, max: 1, about: 'Brightness and reach of the internal flashes, bolts, floor pool and light.' },
    punch: { default: 0.55, min: 0.15, max: 1, about: 'How hard the cloud swells and ripples on each drum hit.' },
    decay: { default: 0.62, min: 0.32, max: 0.88, about: 'Fraction of a beat the flash lingers before fading.' },
    wisps: { default: 26, min: 0, max: 48, about: 'Vapour puffs torn from the cloud each second; 0 for none.' },
    jag: { default: 0.6, min: 0.2, max: 1, about: 'Zigzag cragginess of the bolts, forks and flash cavity.' },
  },
  variants: {
    warDrums: {
      about: 'Five fast heavy war-drum hits throw a wide crimson cloud with violent swells and bright forks.',
      colors: ['#ff9a3c', '#6e1018', '#ffd27a', '#fff4d6'],
      params: { beats: 5, span: 2.6, mass: 0.9, flash: 1, punch: 0.95, decay: 0.42, jag: 0.85 },
    },
    slowHeartbeat: {
      about: 'Two deep slow beats ripple a dark blue storm with long lingering glows.',
      colors: ['#5cc8ff', '#1d2a63', '#9fe4ff', '#eaf9ff'],
      params: { beats: 2, mass: 0.85, flash: 0.72, punch: 0.35, decay: 0.86, wisps: 18 },
    },
    snareFlurry: {
      about: 'A tight pale storm rattled by fast crisp snare hits and thin jagged bolts.',
      colors: ['#c8fff4', '#20506b', '#ffe066', '#ffffff'],
      params: { beats: 5, span: 1.85, mass: 0.5, flash: 0.95, punch: 0.4, decay: 0.32, wisps: 36, jag: 1 },
    },
    dryVoltage: {
      about: 'A compact bare storm of bright lightning flashes with no loose vapour puffs.',
      colors: ['#e6ff7a', '#3a2e6e', '#ffb347', '#ffffff'],
      params: { beats: 4, span: 2.35, mass: 0.65, flash: 1, punch: 0.7, decay: 0.5, jag: 0.95, wisps: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
