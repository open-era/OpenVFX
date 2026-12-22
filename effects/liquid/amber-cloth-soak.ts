import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { amberBead, clothAmberStain, clothWickRim, wovenCloth } from '../../shapes/liquid-amber-cloth-soak.ts';

type Params =
  | 'soakRadius'
  | 'soakSpeed'
  | 'weave'
  | 'wickThreads'
  | 'rimWidth'
  | 'beadSize'
  | 'clothSize'
  | 'droplets';

const DURATION = 2.6;
const ACTIVE_DUR = 2.34;
const TOUCH = 0.06;

/** Smooth open-hold-retract curve that snaps cleanly to 0 in flat styles so no ghost remains. */
function cleanEnvelope(u: number, openEnd: number, closeStart: number, flat: boolean): number {
  if (u < openEnd) {
    const k = ease.outCubic(clamp01(u / Math.max(0.01, openEnd)));
    return flat && k < 0.25 ? 0 : k;
  }
  if (u <= closeStart) return 1;
  const k = 1 - ease.in(clamp01((u - closeStart) / Math.max(0.01, 1 - closeStart)));
  return flat && k < 0.25 ? 0 : k;
}

function buildAmberClothSoak(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const P = fx.p;

  const soakR = P.soakRadius * k;
  const speed = P.soakSpeed * (calm ? 0.72 : 1);
  const weave = P.weave;
  const rimScale = P.rimWidth;
  const beadScale = P.beadSize * k;
  const clothHalf = P.clothSize * k;

  // Gradual capillary wicking time: brisk initial wet spread, then steady progressive creep along woven yarns.
  const soakTime = Math.max(0.95, Math.min(2.05, 1.68 / speed));

  // Cloth swatch uses a subtle natural tilt shared with the orthogonal warp/weft wick threads.
  const clothTilt = fx.rand.range(-0.055, 0.055);

  // Colour roles:
  // Unrecoloured cloth draws natural woven linen ('light'), tinted subtly by 'accent' and 'secondary'.
  // When the whole effect or the cloth part is recoloured, cloth routes through 'core'/'primary' so no
  // leftover theme colour remains. All amber liquid layers use 'gold', 'secondary', 'accent' and 'core',
  // giving warm rich amber in every default theme while accepting any 1-colour or multi-colour recolour.
  const clothRecolouredSelf = fx.recoloured('cloth', true);
  const clothRecolouredAny = fx.recoloured('cloth');
  const clothBody: Role = clothRecolouredSelf ? 'primary' : (clothRecolouredAny ? 'core' : 'light');

  const softExit = keys([0, 0], [0.06, 1], [0.80, 1], [1, 0]);

  // 1. Draped woven linen cloth swatch (object part: switches off cleanly with objects: false).
  const clothQuad = clothHalf / 0.84;
  fx.shape(wovenCloth, {
    name: 'cloth',
    at: 0,
    dur: ACTIVE_DUR,
    size: [clothQuad * 1.02, clothQuad * 0.99],
    rot: clothTilt,
    color: clothBody,
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : softExit,
    glow: 0,
    p: {
      open: (u) => cleanEnvelope(u, 0.07, 0.78, flat),
      weave,
      soak: (u) => {
        const t = u * ACTIVE_DUR;
        return ease.outCubic(clamp01((t - TOUCH) / soakTime));
      },
      tintMix: clothRecolouredAny ? 0.30 : 0.14,
    },
  });

  // 2. Translucent outer capillary wicking zone creeping ahead along the orthogonal warp and weft threads.
  const rimDur = ACTIVE_DUR - 0.10;
  const rimMaxR = soakR * (1.04 + 0.12 * rimScale);
  const rimQuad = rimMaxR / 0.78;
  fx.shape(clothWickRim, {
    name: 'soakRim',
    at: TOUCH + 0.05,
    dur: rimDur,
    size: rimQuad,
    rot: clothTilt,
    color: 'accent',
    color2: 'gold',
    color3: 'secondary',
    alpha: flat ? 1 : softExit,
    glow: 0,
    p: {
      radius: (u) => {
        const t = u * rimDur;
        const grow = ease.out(clamp01(t / (soakTime * 1.05)));
        const creep = 0.11 * ease.linear(clamp01((t - soakTime * 0.22) / (rimDur * 0.72)));
        const shrink = cleanEnvelope(u, 0.06, 0.78, flat);
        return (lerp(0.12, 0.54, grow) + creep) * shrink;
      },
      weave,
      width: 0.13 + 0.13 * rimScale,
      reveal: (u) => cleanEnvelope(u, 0.07, 0.78, flat),
      sheen: 0.56,
    },
  });

  // 3. Main spreading translucent amber liquid stain saturating the woven cloth fibers.
  const stainDur = ACTIVE_DUR - 0.06;
  const stainQuad = (soakR * (1.04 + 0.07 * weave)) / 0.76;
  fx.shape(clothAmberStain, {
    name: 'amberStain',
    at: TOUCH,
    dur: stainDur,
    size: stainQuad,
    rot: clothTilt,
    color: 'gold',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.05, 1], [0.80, 1], [1, 0]),
    glow: 0,
    p: {
      radius: (u) => {
        const t = u * stainDur;
        const burst = ease.outCubic(clamp01(t / (soakTime * 0.58)));
        const creep = ease.out(clamp01((t - soakTime * 0.14) / (soakTime * 1.08)));
        return lerp(0.11, 0.33, burst) + 0.30 * creep;
      },
      weave,
      spread: (u) => cleanEnvelope(u, 0.05, 0.79, flat),
      depth: 0.62,
      rimGlow: 0.36,
    },
  });

  // Warm translucent backlit light radiating through the amber-soaked cloth (part of amberStain).
  fx.light({
    name: 'amberStain',
    at: TOUCH,
    dur: 1.55,
    pos: [0, 0],
    color: 'gold',
    intensity: (u) => 0.72 * fade(0.12, 0.45)(u),
    radius: 2.5 * Math.sqrt(soakR),
  });

  // 4. Capillary liquid threads wicking along the cloth's orthogonal warp and weft yarn directions.
  const threadCount = Math.round(P.wickThreads);
  const threadDur = ACTIVE_DUR - 0.14;
  for (let i = 0; i < threadCount; i += 1) {
    // Cluster threads strongly around the four orthogonal warp/weft axes of the draped cloth.
    const axis = (i % 4) * (TAU / 4);
    const axisJitter = fx.rand.range(-0.16, 0.16) * (1.30 - 0.55 * weave);
    const ang0 = clothTilt + axis + axisJitter;
    const laneOffset = fx.rand.range(-0.24, 0.24) * soakR;
    const startR = soakR * fx.rand.range(0.16, 0.30);
    const endR = soakR * fx.rand.range(0.84, 1.14) * (0.90 + 0.12 * weave);
    const drapeWave = fx.rand.range(-0.10, 0.10);
    const delay = TOUCH + 0.10 + fx.rand.range(0, 0.34) / speed;
    const dur = Math.max(0.62, threadDur - (delay - TOUCH));
    const widthScale = fx.rand.range(0.82, 1.24) * (pixel ? 1.25 : 1);
    const threadColors: readonly Role[] = i % 2 === 0
      ? ['gold', 'secondary', 'accent']
      : ['secondary', 'secondary', 'accent'];

    const cosA = Math.cos(ang0);
    const sinA = Math.sin(ang0);
    const perpX = -sinA;
    const perpY = cosA;

    fx.ribbon({
      name: 'wickThreads',
      at: delay,
      dur,
      segments: 16,
      path: (sPos, u) => {
        const t = u * dur;
        const grow = ease.outCubic(clamp01(t / (soakTime * 0.96)));
        const along = lerp(startR * Math.min(1, grow * 1.4), endR * grow, sPos);
        const across = laneOffset * (0.35 + 0.65 * sPos) + drapeWave * soakR * Math.sin(sPos * Math.PI * 1.5);
        return [cosA * along + perpX * across, sinA * along + perpY * across];
      },
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.74, 0], [0.94, 0.96], [1, 1]),
      width: (u) => {
        const env = cleanEnvelope(u, 0.12, 0.78, flat);
        const w = (0.056 + 0.038 * weave) * widthScale * Math.sqrt(soakR) * env;
        return flat && w < 0.03 ? 0 : w;
      },
      taper: (sPos) => Math.max(0.14, (1 - 0.78 * sPos) * (0.80 + 0.20 * Math.sin(sPos * Math.PI * 3))),
      color: threadColors,
      alpha: flat ? 1 : keys([0, 0.90], [0.80, 0.86], [1, 0]),
      glow: 0,
    });
  }

  // 5. Viscous glossy central amber liquid bead that gleams on impact, then absorbs into the weave.
  const beadDur = Math.min(ACTIVE_DUR - 0.38, 1.05);
  const beadQuad = (0.25 + 0.21 * beadScale) / 0.58;
  fx.shape(amberBead, {
    name: 'amberBead',
    at: TOUCH,
    dur: beadDur,
    size: beadQuad,
    rot: fx.rand.range(-0.3, 0.3),
    color: 'gold',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : fade(0.06, 0.36),
    glow: soft ? 0.12 : 0,
    p: {
      radius: ramp(0.24, 0.52, ease.outCubic),
      gloss: (u) => (calm ? 0.58 : 0.94) * (1 - 0.80 * ease.out(u)),
      open: (u) => cleanEnvelope(u, 0.08, 0.62, flat),
    },
  });

  // 6. Small amber droplets flicked from impact and falling under real gravity and wind.
  const dropCount = Math.round(P.droplets * fx.intensity * (calm ? 0.5 : 1));
  if (dropCount >= 1) {
    const mainCount = Math.max(1, Math.round(dropCount * 0.65));
    const fineCount = Math.max(1, dropCount - mainCount);
    const dropSizeOver = flat
      ? keys([0, 0.5], [0.18, 1], [0.66, 0.6], [0.74, 0])
      : keys([0, 0.45], [0.16, 1], [0.72, 0.80], [1, 0]);

    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: TOUCH + 0.01,
      emit: 0.04,
      count: mainCount,
      life: [0.34, 0.64],
      from: { shape: 'disc', r: 0.14 * beadScale },
      speed: [0.95 * Math.sqrt(soakR), 2.35 * Math.sqrt(soakR)],
      drag: 3.6,
      gravity: 5.8,
      size: [0.055, 0.105],
      sizeOver: dropSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.55),
      color: ['core', 'gold', 'secondary'],
      glow: soft ? 0.18 : 0,
    });

    fx.sprites({
      name: 'droplets',
      sprite: 'spark',
      at: TOUCH + 0.02,
      emit: 0.04,
      count: fineCount,
      life: [0.28, 0.54],
      from: { shape: 'ring', r: 0.12 * beadScale },
      speed: [1.25 * Math.sqrt(soakR), 2.65 * Math.sqrt(soakR)],
      drag: 4.0,
      gravity: 5.4,
      size: [0.05, 0.085],
      aspect: pixel ? [1, 1.25] : [1.3, 2.1],
      sizeOver: dropSizeOver,
      alphaOver: flat ? fade(0, 0) : fall(0.45),
      color: ['accent', 'gold', 'secondary'],
      glow: soft ? 0.16 : 0,
    });
  }

  if (!calm) {
    fx.feel({ at: TOUCH, shake: 0.03 });
  }

  fx.sound('pop', { at: TOUCH, volume: 0.62, pitch: 0.82 });
  fx.sound('sweep', { at: TOUCH + 0.09, volume: 0.34, pitch: 0.72 });
}

export default defineEffect({
  id: 'liquid.amber-cloth-soak',
  title: 'Amber Cloth Soak',
  category: 'liquid',
  use: 'Warm amber liquid lands on woven cloth and creeps outward along the warp and weft threads, leaving a luminous soaked stain with a capillary tide rim and fine wicking yarns. Place on bandages, banners, robes, or fabric surfaces.',
  find: {
    en: [
      'amber liquid spreading through cloth',
      'amber soak',
      'cloth stain',
      'fabric soak',
      'liquid soaking cloth',
      'oil stain on fabric',
      'honey soak',
      'capillary wicking',
      'cloth bleed',
      'woven stain',
      'linen soak',
      'elixir spill on cloth',
    ],
    zh: ['琥珀液体渗透布料', '布料浸染', '织物渗透', '琥珀污渍', '油渍扩散', '布面晕染'],
  },
  events: ['item.drop', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 2.85,
  kind: 'creep',
  objects: ['cloth'],
  params: {
    soakRadius: {
      default: 1.18,
      min: 0.65,
      max: 1.58,
      about: 'Final radius of the spreading amber stain across the cloth, in units.',
    },
    soakSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the amber liquid wicks outward through the fabric weave.',
    },
    weave: {
      default: 0.72,
      min: 0.2,
      max: 1.0,
      about: 'Strength of the woven warp-and-weft thread pattern and diamond capillary wicking along the cloth axes.',
    },
    wickThreads: {
      default: 8,
      min: 0,
      max: 16,
      about: 'How many fine capillary liquid threads race ahead along the cloth warp and weft yarns; 0 for none. Rounded to a whole number.',
    },
    rimWidth: {
      default: 0.75,
      min: 0.25,
      max: 1.25,
      about: 'Width and prominence of the translucent outer wicking rim ahead of the saturated stain.',
    },
    beadSize: {
      default: 1.0,
      min: 0.5,
      max: 1.6,
      about: 'Size of the glossy central amber liquid bead that lands and absorbs into the cloth.',
    },
    clothSize: {
      default: 1.68,
      min: 1.18,
      max: 2.28,
      about: 'Half-size of the woven linen cloth swatch behind the spreading liquid, in units.',
    },
    droplets: {
      default: 10,
      min: 0,
      max: 24,
      about: 'How many amber splash droplets scatter from the impact before settling; 0 for none. Rounded to a whole number.',
    },
  },
  variants: {
    honeyResin: {
      about: 'Thick, slow-creeping golden honey or tree resin pooling heavily at the center with a glossy bead.',
      colors: ['#e89b1c', '#7a3b06', '#ffd260', '#fff4cc'],
      params: { soakSpeed: 0.6, beadSize: 1.5, rimWidth: 0.45, weave: 0.55, droplets: 4 },
    },
    crimsonBandage: {
      about: 'Deep crimson stain spreading briskly across coarse woven bandage cloth with ragged wicking yarns.',
      colors: ['#b81c24', '#4d0810', '#f05a46', '#f2e8dc'],
      params: { soakRadius: 1.42, soakSpeed: 1.45, weave: 0.96, wickThreads: 14, droplets: 18 },
    },
    alchemicalOil: {
      about: 'Luminous emerald-amber alchemical oil wicking wide through fine cloth with a broad capillary rim.',
      colors: ['#c7a620', '#2b5e2e', '#6ee07a', '#f0fae6'],
      params: { soakRadius: 1.46, rimWidth: 1.2, weave: 0.85, wickThreads: 12, beadSize: 0.8 },
    },
    quickSpill: {
      about: 'Compact, brisk spill stain with tight wicking and no splash droplets for crisp HUD or prop accents.',
      scale: 0.72,
      speed: 1.35,
      params: { soakRadius: 0.82, weave: 0.4, wickThreads: 4, droplets: 0, clothSize: 1.28 },
      parts: { droplets: { off: true } },
    },
    stainOnly: {
      about: 'Translucent amber cloth soak alone with the fabric swatch hidden, ready to overlay on a character or banner.',
      colors: ['#e69a1a', '#8c4408', '#ffcf5c', '#fff3c4'],
      params: { soakRadius: 1.38, weave: 0.92, wickThreads: 12, rimWidth: 1.05 },
      parts: { cloth: { off: true } },
    },
    embroideryWeave: {
      about: 'Vibrant multicolored woven embroidery pattern spreading outward across natural cloth with stitched threads.',
      colors: ['#e02454', '#00c4b4', '#ffbe1a', '#fff6dc'],
      params: { soakRadius: 1.32, soakSpeed: 0.95, weave: 1.0, wickThreads: 16, rimWidth: 0.85, clothSize: 1.88, droplets: 0 },
      parts: {
        cloth: { colors: ['#f4ead5', '#bfa378', '#dcc69e', '#fffaf0'] },
        amberStain: { colors: ['#e02454', '#5c1d9e', '#ffbf1a', '#fff4c2'] },
        soakRim: { colors: ['#ffbe1a', '#0c757d', '#00c4b4', '#e0fffc'] },
        wickThreads: { colors: ['#ffd426', '#00cc7a', '#ff2957', '#fff8e0'], size: 1.15 },
        amberBead: { off: true },
        droplets: { off: true },
      },
    },
    greenFilamentKnot: {
      about: 'Luminous green filament knotted into the center of woven cloth with glowing threads extending along the weave.',
      colors: ['#22dd55', '#0e7a34', '#7dffaa', '#e0ffe8'],
      params: { soakRadius: 1.08, soakSpeed: 0.95, weave: 0.96, wickThreads: 8, rimWidth: 0.3, beadSize: 0.92, clothSize: 1.78, droplets: 0 },
      parts: {
        cloth: { colors: ['#353c52', '#1f2433', '#4c5675', '#d0d8eb'] },
        amberStain: { off: true },
        soakRim: { off: true },
        droplets: { off: true },
        amberBead: { colors: ['#22dd55', '#0a6628', '#9effba', '#e8fff0'], size: 0.78, speed: 0.46 },
        wickThreads: { colors: ['#6bff9b', '#22dd55', '#b8ffcf', '#f0fff5'], size: 1.35 },
      },
    },
    oilOnMetal: {
      about: 'Glossy dark motor oil drop landing and spreading into an iridescent slick across a brushed steel plate.',
      colors: ['#3b2a12', '#100c08', '#4e788a', '#eef6ff'],
      params: { soakRadius: 1.16, soakSpeed: 0.76, weave: 0.2, wickThreads: 0, rimWidth: 0.98, beadSize: 1.52, clothSize: 1.88, droplets: 0 },
      parts: {
        cloth: { colors: ['#687380', '#58626e', '#7c8896', '#d4e0ec'] },
        amberStain: { colors: ['#2b2112', '#100c08', '#4f6270', '#c8d4de'] },
        soakRim: { colors: ['#6b572d', '#242e38', '#4e788a', '#dce8f2'] },
        amberBead: { colors: ['#3b2a12', '#0d0a07', '#7c6742', '#eef6ff'], speed: 0.72 },
        wickThreads: { off: true },
        droplets: { off: true },
      },
    },
    redDyeThread: {
      about: 'A single thread draws red dye from a shrinking drop along its length.',
      colors: ['#db102e', '#a00820', '#ff5160', '#ffe2db'],
      glow: 0,
      scale: 1.12,
      params: { soakRadius: 1.42, soakSpeed: 0.85, weave: 0.9, wickThreads: 1, beadSize: 0.64, droplets: 0 },
      parts: {
        cloth: { off: true },
        amberStain: { size: 0.21, speed: 1.56, colors: ['#cc0a22', '#970922', '#ee2940', '#ffb6a9'] },
        soakRim: { off: true },
        amberBead: { size: 0.96, speed: 0.76 },
        wickThreads: { colors: ['#bf0618', '#ec1835', '#ff9e91', '#fff2e4'], size: 1.32 },
      },
    },
    fadedWhitePatch: {
      about: 'A faded white patch spreads across the weave of a blue cloth swatch.',
      colors: ['#f7f7f5', '#d8d8d6', '#e8e8e6', '#ffffff'],
      glow: 0,
      params: { soakRadius: 0.98, soakSpeed: 1.45, weave: 0.74, wickThreads: 0, droplets: 0 },
      parts: {
        cloth: { colors: ['#435971', '#2b3f55', '#758ba1', '#c3ced7'] },
        soakRim: { off: true },
        amberBead: { off: true },
      },
    },
    quicksilverMirror: {
      about: 'Bright mirror-metal quicksilver droplets land on dark cloth and wick out as a reflective silver stain.',
      colors: ['#c4d0de', '#414c5c', '#f4f8fd', '#ffffff'],
      glow: 0.75,
      params: { soakRadius: 1.28, soakSpeed: 1.05, weave: 0.52, wickThreads: 12, rimWidth: 1.05, beadSize: 1.58, clothSize: 1.8, droplets: 24 },
      parts: {
        cloth: { colors: ['#333d4a', '#1f2731', '#4e5c6e', '#dbe4ee'] },
        amberStain: { colors: ['#b3c1d2', '#3d4858', '#e8f0fa', '#ffffff'] },
        soakRim: { colors: ['#d2deeb', '#5c6a7e', '#ffffff', '#f8fbff'] },
        amberBead: { colors: ['#dde7f2', '#6f7e92', '#ffffff', '#ffffff'] },
        wickThreads: { colors: ['#e8f0f8', '#9aa9bc', '#ffffff', '#ffffff'] },
      },
    },
    limestoneWash: {
      about: 'Bright yellow tint wash spreading slowly across a porous pale limestone slab.',
      colors: ['#e8c81a', '#8a6a08', '#fff066', '#fffbe0'],
      params: { soakRadius: 1.5, soakSpeed: 0.68, weave: 0.2, wickThreads: 0, rimWidth: 1.25, beadSize: 0.5, clothSize: 2.1, droplets: 0 },
      parts: {
        cloth: { colors: ['#bfc0bc', '#94958f', '#dadbd6', '#f7f8f4'] },
        amberStain: { colors: ['#e8c81a', '#8a6a08', '#fff066', '#fffbe0'] },
        soakRim: { colors: ['#f3d62e', '#c6a014', '#fff47a', '#fffce4'] },
        amberBead: { off: true },
        wickThreads: { off: true },
        droplets: { off: true },
      },
    },
  },
  build(fx) {
    buildAmberClothSoak(fx, false);
  },
  reduced(fx) {
    buildAmberClothSoak(fx, true);
  },
});
