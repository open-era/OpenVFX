import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustCap, dustJet, dustVent } from '../../shapes/lunar-geyser.ts';

type Params = 'size' | 'rise' | 'capWidth' | 'jetWidth' | 'curl' | 'billow' | 'grains' | 'skirt';

const DUR = 3.3;

/**
 * Shared builder for the vent eruption. `calm` is the reduced-motion version: the dust still climbs into the
 * same mushroom silhouette, but the convective roll and puff spin turn slow and the camera stays still.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, rise, capWidth, jetWidth, curl, billow, grains, skirt } = fx.p;
  const n = fx.intensity;
  const S = size * Math.sqrt(n);
  const H = rise * S;
  const capW = capWidth * S;
  const jetW = jetWidth * S;
  const soft = fx.look.edge > 0.2;
  // Flat themes enlarge small marks; scale puff bodies back so the cloud keeps its footprint.
  const P = S / Math.sqrt(fx.look.chunk);

  // ---- 1. Dark vent crater at the foot of the jet, rimmed with pale lunar grit.
  const ventW = 1.15 * S * (0.8 + 0.2 * skirt);
  const ventH = 0.5 * S * (0.8 + 0.2 * skirt);
  fx.shape(dustVent, {
    name: 'vent', dur: DUR * 0.97, pos: [0, 0.04 * S], size: [ventW, ventH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
    p: {
      radius: 0.86, mouth: 0.3, rag: 1,
      thin: keys([0, 0], [0.8, 0], [0.94, 0.5], [1, 1]),
    },
  });

  // ---- 2. Low rolling skirt of heavy dust spreading out along the ground on both sides.
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'skirt', at: 0.04, sprite: 'puff',
      count: Math.max(2, Math.round(7 * skirt * n)), emit: 0.35,
      life: [0.9, 1.7],
      from: { shape: 'box', w: 0.45 * S * (0.7 + 0.3 * skirt), h: 0.1 * S, at: [side * 0.16 * S, 0.16 * S] },
      dir: side < 0 ? Math.PI : 0, spread: 0.34,
      speed: [0.75 * S * skirt, 1.9 * S * skirt], drag: 1.9, gravity: 0.55 * S,
      size: [0.28 * P * (0.8 + 0.2 * skirt), 0.54 * P * (0.8 + 0.2 * skirt)],
      sizeOver: keys([0, 0.42], [0.18, 1.02], [0.72, 1.2], [1, 0]),
      rot: [0, TAU], spin: calm ? 0 : [-0.7, 0.7],
      color: ['primary', 'secondary', 'secondary'],
      alpha: soft ? 0.62 : 0.9, alphaOver: fade(0.08, 0.42), glow: 0.04,
      each: p => { p.rgb[0] *= 0.66; p.rgb[1] *= 0.66; p.rgb[2] *= 0.66; },
    });
  }

  // ---- 3. Cap path: a quick climb out of the vent, then a slow roll outward and a gentle drift.
  const capDur = DUR * 0.975;
  const ct = (sec: number): number => sec / capDur;
  const capCy = (u: number): number => {
    const t = u * capDur;
    const climb = ease.outCubic(Math.min(1, t / 1.3));
    const drift = Math.max(0, (t - 1.35) / 1.87) * 0.06;
    return H * (0.12 + 0.88 * climb + drift);
  };
  const capRx = (u: number): number => {
    const t = u * capDur;
    const spread = ease.outCubic(Math.min(1, Math.max(0, (t - 0.05) / 1.35)));
    const drift = Math.max(0, (t - 1.4) / 1.8) * 0.08;
    return capW * (0.2 + 0.8 * spread + drift);
  };
  const capRy = (u: number): number => {
    const t = u * capDur;
    const swell = ease.outCubic(Math.min(1, t / 1.2));
    return capW * (0.2 + 0.43 * swell + 0.04 * Math.max(0, (t - 1.35) / 1.85));
  };

  const capHalfW = 1.42 * capW;
  const capHalfH = 1.02 * capW;

  // ---- 4. Cold vent jet: a narrow waisted column that carries the cap up, then tears into wisps.
  const jetHalfW = Math.max(3.4 * jetW, 1.1 * S);
  const jetMargin = 0.12 * S;
  const jetSpan = (u: number): number => Math.max(0.08 * S, capCy(u) - capRy(u) * 0.2);
  const jetHalfH = (u: number): number => 0.5 * (jetSpan(u) + jetMargin);
  fx.shape(dustJet, {
    name: 'jet', dur: capDur,
    pos: (u) => [0, jetHalfH(u)],
    size: [jetHalfW, jetHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: {
      top: jetSpan,
      base: (u) => jetW * (1.0 + 0.35 * Math.min(1, (u * capDur) / 0.25)),
      head: jetW * 1.75 + 0.12 * S,
      halfW: jetHalfW, halfH: jetHalfH,
      sway: 0.55,
      roll: calm ? ramp(0, 0.75) : ramp(0, 3.0),
      thin: keys([0, 0], [ct(2.25), 0], [ct(2.8), 0.42], [ct(3.1), 1], [1, 1]),
      turb: 0.9,
    },
  });

  // Fast dust streaks flung straight up the jet, arcing over under real gravity.
  fx.sprites({
    name: 'jet', at: 0.01, sprite: 'spark',
    count: Math.max(2, Math.round(grains * 0.7 * n)), emit: 0.7,
    life: [0.32, 0.62],
    from: { shape: 'disc', r: jetW * 0.5, at: [0, 0.08 * S] },
    dir: Math.PI / 2, spread: 0.24,
    speed: [H / 0.5, H / 0.34], gravity: 4.2 * S, drag: 0.9,
    size: [0.06 * S, 0.11 * S], aspect: [1.8, 3.4], rot: 'velocity',
    velocityStretch: { amount: 0.34, max: 4.2 },
    sizeOver: fall(0.45), alphaOver: fade(0.04, 0.38),
    color: ['primary', 'secondary', 'accent'], glow: 0.12,
  });

  // ---- 5. The billowing cap of lunar dust: a plump dark dome that rolls out of the jet.
  fx.shape(dustCap, {
    name: 'cap', dur: capDur,
    pos: (u) => [0, capCy(u)],
    size: [capHalfW, capHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
    p: {
      cy: capCy, rx: capRx, ry: capRy,
      halfW: capHalfW, halfH: capHalfH,
      curl, billow,
      roll: calm ? ramp(0, 0.65) : ramp(0, 2.8),
      thin: keys([0, 0], [ct(2.25), 0], [ct(2.65), 0.22], [ct(3.0), 0.65], [ct(3.18), 1], [1, 1]),
    },
  });

  // Rolling dust puffs breaking out around the cap shoulders as it climbs and spreads.
  const batches = 5;
  const step = 0.9 / batches;
  const puffTotal = Math.max(5, Math.round(grains * 1.35 * n));
  for (let i = 0; i < batches; i += 1) {
    const birth = 0.25 + i * step;
    const bu = ct(birth);
    const cy = capCy(bu);
    const rx = capRx(bu);
    const ry = capRy(bu);
    const count = Math.round(((i + 1) / batches) * puffTotal) - Math.round((i / batches) * puffTotal);
    if (count > 0) {
      fx.sprites({
        name: 'cap', sprite: 'puff', at: birth, count, emit: step * 0.7,
        life: [0.95, 1.55],
        from: { shape: 'box', w: rx * 1.15, h: 0.28 * Math.max(ry, 0.3 * S), at: [0, cy - ry * 0.18] },
        dir: Math.PI / 2, spread: 2.5,
        speed: [0.35 * capW, 1.35 * capW], drag: 1.55, gravity: 0.8 * S,
        size: [0.28 * P, 0.54 * P],
        sizeOver: keys([0, 0.44], [0.18, 1.0], [0.7, 1.16], [1, 0]),
        rot: [0, TAU], spin: calm ? 0 : [-0.8, 0.8],
        color: ['primary', 'secondary', 'secondary'],
        alpha: soft ? 0.6 : 0.9, alphaOver: fade(0.08, 0.42), glow: 0.06,
        each: p => { p.rgb[0] *= 0.72; p.rgb[1] *= 0.72; p.rgb[2] *= 0.72; },
      });
    }
  }

  // ---- 6. Loose dust: flung grit and fine pale motes that arc out of the cap and settle under gravity.
  fx.sprites({
    name: 'dust', at: 0.45, sprite: 'shard',
    count: Math.max(2, Math.round(grains * 0.5 * n)), emit: 0.9,
    life: [0.6, 1.05],
    from: { shape: 'box', w: capW * 1.15, h: 0.35 * S, at: [0, H * 0.86] },
    dir: Math.PI / 2, spread: 2.7,
    speed: [0.9 * S, 2.4 * S], gravity: 6.0 * S, drag: 0.65,
    size: [0.05 * S, 0.1 * S], aspect: [1.2, 2.0], rot: [0, TAU], spin: calm ? 0 : [-5, 5],
    sizeOver: fall(0.35), alphaOver: fade(0.05, 0.42),
    color: ['accent', 'primary', 'secondary'], glow: 0.06,
    each: p => { p.rgb[0] *= 0.86; p.rgb[1] *= 0.86; p.rgb[2] *= 0.86; },
  });
  fx.sprites({
    name: 'dust', at: 0.5, sprite: 'mote',
    count: Math.max(3, Math.round(grains * 1.15 * n)), emit: 1.05,
    life: [0.6, 1.15],
    from: { shape: 'box', w: capW * 1.0, h: 0.5 * S, at: [0, H * 0.74] },
    dir: Math.PI / 2, spread: 3.0,
    speed: [0.35 * S, 1.15 * S], gravity: 1.5 * S, drag: 1.4,
    size: [0.032 * S, 0.072 * S], sizeOver: fall(0.25),
    wobble: { amp: 0.1 * S, freq: 1.1 },
    alphaOver: fade(0.08, 0.48),
    color: ['core', 'accent', 'primary'], glow: 0.22,
  });

  // ---- 7. Deep rumbling feel and the hiss and rush of pressurised dust.
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.26, hitstop: 24 });
    fx.feel({ at: 0.5, shake: 0.12 });
  }
  fx.sound('hiss', { at: 0, volume: 0.9, pitch: 0.6 });
  fx.sound('whoosh', { at: 0.1, volume: 0.8, pitch: 0.55 });
  fx.sound('wind', { at: 0.75, volume: 0.45, pitch: 0.5 });
}

export default defineEffect({
  id: 'earth.lunar-geyser',
  title: 'Lunar geyser',
  category: 'earth',
  use: 'Play when a dark vent on a moon or barren world erupts a cold jet of regolith dust that spreads into a hanging mushroom cap: place it on the ground at the vent.',
  find: {
    en: ['lunar geyser', 'dark lunar geyser', 'moon vent eruption', 'lunar dust plume', 'regolith geyser', 'cold dust mushroom cloud', 'dust geyser', 'mushroom cloud'],
    zh: ['月尘喷泉', '月球喷发', '暗色月尘蘑菇云', '月面喷口', '地尘柱', '尘埃蘑菇云'],
  },
  events: ['explode.large'],
  timing: 'once',
  duration: DUR,
  extent: 4.6,
  center: [0, 2.4],
  extentMax: 9.6,
  elemental: true,
  kind: 'vapour',
  objects: [],
  params: {
    size: { default: 1, min: 0.6, max: 1.5, about: 'Overall scale of the vent, jet and dust cap.' },
    rise: { default: 3, min: 1.8, max: 4.4, about: 'Height in units the mushroom cap climbs to above the vent at size 1.' },
    capWidth: { default: 2.3, min: 1.4, max: 3.2, about: 'Half-width in units of the spreading dust cap at size 1.' },
    jetWidth: { default: 0.42, min: 0.22, max: 0.7, about: 'Half-width of the dark vent jet at its base, in units at size 1.' },
    curl: { default: 0.8, min: 0, max: 1, about: 'How far the dust cap curls under at its rim; 0 leaves a plain dome.' },
    billow: { default: 1, min: 0.3, max: 1.6, about: 'Lumpiness of the billowing dust folds on the cap and jet.' },
    grains: { default: 18, min: 4, max: 36, about: 'Loose dust particles in the jet, rolling cap and falling haze.' },
    skirt: { default: 1, min: 0.4, max: 1.8, about: 'Spread and density of the low dust skirt rolling out from the vent.' },
  },
  variants: {
    mini: {
      about: 'A small quick puff: a low, narrow geyser for minor vents and close-up props.',
      scale: 0.85,
      speed: 1.22,
      params: { size: 0.8, rise: 2.2, capWidth: 1.9, jetWidth: 0.34, curl: 0.65, billow: 0.9, grains: 10, skirt: 0.8 },
    },
    broad: {
      about: 'A slow wide cauldron: a broad heavy dust cap that rolls out low and lingers.',
      speed: 0.82,
      params: { rise: 2.5, capWidth: 3.05, jetWidth: 0.62, curl: 1, billow: 1.35, grains: 30, skirt: 1.7 },
    },
    tall: {
      about: 'A tall thin column: a high narrow jet lifting a compact cap into the sky.',
      speed: 0.9,
      params: { rise: 4.2, capWidth: 1.65, jetWidth: 0.3, curl: 0.7, billow: 0.75, grains: 22, skirt: 0.7 },
    },
    wispy: {
      about: 'A thin pale veil: sparse drifting dust with the ground skirt left out.',
      opacity: 0.8,
      params: { rise: 2.8, capWidth: 2.6, jetWidth: 0.34, curl: 0.35, billow: 0.55, grains: 6, skirt: 0.4 },
      parts: { skirt: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
