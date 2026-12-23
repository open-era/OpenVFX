import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { carveFan } from '../../shapes/ice-ski-carving-snow-spray.ts';

type Param =
  | 'fanWidth'
  | 'sprayDensity'
  | 'dropSpeed'
  | 'arcHeight'
  | 'carveAngle'
  | 'iceChips'
  | 'edgeGlint'
  | 'grooveLength';

const DURATION = 1.35;
const PIVOT_Y = -0.62;

/** Rotate a point around the ski-edge carving pivot `(0, PIVOT_Y)`. */
function rotPivot(x: number, y: number, ang: number): Vec2 {
  const dx = x;
  const dy = y - PIVOT_Y;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [dx * c - dy * s, PIVOT_Y + dx * s + dy * c];
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const fanW = fx.p.fanWidth;
  const density = fx.p.sprayDensity;
  const dropG = fx.p.dropSpeed;
  const arcH = fx.p.arcHeight;
  const tilt = fx.p.carveAngle;
  const glint = fx.p.edgeGlint;
  const grooveLen = fx.p.grooveLength;

  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const sizeK = Math.min(1.16, 0.86 + 0.14 * k);
  const rotAng = -tilt * 0.52;

  // ---- 1. Twin parallel carved ski edge tracks cut into groomed piste (`edgeGroove`)
  const halfTrack = 1.18 * grooveLen * sizeK;
  const makeTrack = (
    offsetY: number,
    width: number,
    colors: readonly ['core' | 'primary' | 'secondary' | 'accent', ...('core' | 'primary' | 'secondary' | 'accent')[]],
    glow: number,
  ): void => {
    fx.ribbon({
      name: 'edgeGroove', at: 0, dur: 1.02, segments: 20,
      path: (s, u): Vec2 => {
        const sweep = ease.outCubic(clamp01(u / 0.22));
        const t = lerp(-1, lerp(-0.3, 1, sweep), s);
        const x = t * halfTrack;
        const y = PIVOT_Y + 0.34 * t * t * grooveLen + offsetY;
        return rotPivot(x, y, rotAng);
      },
      width: (u) => width * sizeK * keys([0, 0.35], [0.15, 1], [0.68, 0.72], [1, 0])(u),
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: [...colors],
      alpha: flat ? 1 : fade(0.05, 0.45),
      glow,
    });
  };
  makeTrack(0, flat ? 0.145 : 0.128, ['core', 'accent', 'primary'], 0.75);
  makeTrack(-0.22 * sizeK, flat ? 0.11 : 0.095, ['secondary', 'primary'], 0.35);

  // ---- 2. Low-sun steel-edge flash where the inside edge bites hardpack (`edgeGlint`)
  if (glint > 0.01) {
    const glintPos = rotPivot(0.12 * grooveLen, PIVOT_Y + 0.05, rotAng);
    const glintSize = (0.58 + 0.38 * glint) * sizeK;
    fx.shape(burst, {
      name: 'edgeGlint', at: 0.02, dur: 0.32, pos: glintPos,
      size: (u) => glintSize * (calm ? bump(0.28)(u) : keys([0, 0.25], [0.22, 1.15], [0.74, 0.45], [1, 0])(u)),
      rot: rotAng + 0.35,
      color: 'core', color2: 'accent',
      alpha: flat ? 1 : fall(0.2, ease.out),
      glow: 0.95,
      p: { spikes: 6, sharp: 0.8, inner: 0.3 },
    });
  }

  // ---- 3. Sculpted wide snow fan sheet rising off the edge & dropping into a curtain (`sprayFan`)
  const fanQuad = (2.35 + 0.65 * Math.min(1.45, fanW * 0.55 + arcH * 0.45)) * sizeK;
  fx.shape(carveFan, {
    name: 'sprayFan', at: 0.01, dur: 1.08,
    pos: [0, PIVOT_Y + 0.44 * fanQuad],
    size: fanQuad,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : fade(0.05, 0.24),
    glow: 0.35,
    p: {
      spread: fanW * 0.88,
      height: arcH * 0.88,
      tilt,
      ribs: calm ? 6 : 9,
      flat: flat ? 1 : 0,
    },
  });

  // Launch geometry along the curved inside ski edge
  const edgeA = rotPivot(-0.82 * fanW * sizeK, PIVOT_Y + 0.1, rotAng);
  const edgeB = rotPivot(0.82 * fanW * sizeK, PIVOT_Y + 0.1, rotAng);
  const launchDir = Math.PI / 2 - tilt * 0.82;
  const speedCalm = calm ? 0.76 : 1;

  // ---- 4. Fine bright snow crystals fanned wide at the apex and falling in a soft curtain (`crystalSpray`)
  fx.sprites({
    name: 'crystalSpray', sprite: 'mote', at: 0.02, emit: 0.24,
    count: Math.max(10, Math.round((calm ? 28 : 52) * density * k)),
    life: [0.5, 0.96],
    from: { shape: 'line', from: edgeA, to: edgeB },
    dir: launchDir, spread: Math.min(1.7, 1.05 * fanW),
    speed: [3.6 * arcH * speedCalm, 6.4 * arcH * speedCalm],
    drag: 1.45, gravity: dropG,
    size: [0.068 * sizeK, 0.135 * sizeK],
    sizeOver: pix ? keys([0, 0.5], [0.22, 1], [0.76, 0.7], [1, 0]) : keys([0, 0.4], [0.24, 1.05], [0.78, 0.72], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.42),
    wobble: calm ? undefined : { amp: 0.065, freq: 2.2 },
    color: ['core', 'primary', 'accent'],
    glow: 0.88,
  });

  // ---- 5. Soft billowing powder curtain spreading wide at the crest and settling onto the piste (`curtainPowder`)
  const puffScale = (1 / Math.sqrt(fx.look.chunk)) * sizeK;
  const crestA = rotPivot(-0.82 * fanW * sizeK, PIVOT_Y + 0.62 * arcH, rotAng);
  const crestB = rotPivot(0.96 * fanW * sizeK, PIVOT_Y + 0.7 * arcH, rotAng);
  fx.sprites({
    name: 'curtainPowder', sprite: 'puff', at: 0.04, emit: 0.28,
    count: Math.max(6, Math.round((calm ? 12 : 20) * density * k)),
    life: [0.52, 0.92],
    from: { shape: 'line', from: crestA, to: crestB },
    dir: launchDir - tilt * 0.2, spread: Math.min(1.75, 1.15 * fanW),
    speed: [2.1 * arcH * speedCalm, 3.9 * arcH * speedCalm],
    drag: 1.8, gravity: dropG * 0.5,
    size: [0.2 * puffScale, 0.36 * puffScale],
    sizeOver: pix ? keys([0, 0.45], [0.24, 1], [0.74, 0.78], [1, 0]) : keys([0, 0.35], [0.3, 1.05], [0.78, 1.2], [1, 0.1]),
    rot: [0, TAU], spin: [-1.4, 1.4],
    alpha: flat ? 0.9 : 0.58,
    alphaOver: pix ? undefined : fade(0.1, 0.46),
    color: ['primary', 'secondary', 'core'],
    glow: 0.2,
  });

  // ---- 6. Crisp shaved hardpack ice chips kicked sharply off the steel edge (`iceChips`)
  if (fx.p.iceChips >= 1) {
    fx.sprites({
      name: 'iceChips', sprite: 'shard', at: 0.02, emit: 0.18,
      count: Math.max(3, Math.round(fx.p.iceChips * (calm ? 0.6 : 1) * k)),
      life: [0.36, 0.78],
      from: { shape: 'line', from: edgeA, to: edgeB },
      dir: launchDir, spread: Math.min(1.4, 0.78 * fanW),
      speed: [3.0 * arcH * speedCalm, 5.2 * arcH * speedCalm],
      drag: 1.45, gravity: dropG * 1.25,
      size: [0.095 * sizeK, 0.175 * sizeK],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.78, 0.72], [1, 0]) : keys([0, 0.55], [0.2, 1], [0.82, 0.75], [1, 0]),
      rot: [0, TAU], spin: [-7.5, 7.5],
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['accent', 'secondary', 'core'],
      glow: 0.45,
    });
  }

  // ---- 7. Alpine glint light, crisp carve scrape audio and tactile edge-bite feedback
  fx.light({
    name: 'light', at: 0.01, dur: 0.75,
    pos: rotPivot(0.08, PIVOT_Y + 0.42, rotAng),
    color: 'primary',
    intensity: (u) => (0.45 + 0.55 * Math.min(1.4, glint * 0.6 + 0.4)) * keys([0, 0.2], [0.16, 1], [1, 0])(u),
    radius: 3.1 * sizeK,
  });
  fx.sound('whoosh', { at: 0.01, volume: 0.64, pitch: 1.18 });
  fx.sound('sparkle', { at: 0.05, volume: 0.38, pitch: 1.32 });
  if (!calm) {
    fx.feel({ shake: 0.14 * Math.min(1.4, k), at: 0.02 });
  }
}

export default defineEffect({
  id: 'ice.ski-carving-snow-spray',
  title: 'Ski Carving Snow Spray',
  category: 'ice',
  kind: 'spray',
  objects: [],
  source: 'ski-carving-snow-spray/hardpack-edge-fan-spray',
  use: 'A carved ski turn bites into firm groomed snow, throwing a wide fan of bright ice crystals off the inside edge that falls back in a soft snow curtain; place at the ski edge.',
  find: {
    en: ['ski carve', 'snow spray', 'hardpack', 'piste', 'skiing', 'winter sports', 'snow fan', 'edge spray', 'ice spray', 'alpine'],
    zh: ['滑雪刻滑', '雪雾飞溅', '滑雪板雪花', '压雪道', '冰晶扇面', '滑雪转弯'],
  },
  events: ['dash', 'land'],
  timing: 'once',
  duration: DURATION,
  attack: 0.08,
  extent: 2.8,
  center: [0.16, 0.32],
  // At fanWidth 1.55, arcHeight 1.5, dropSpeed 1.8 and grooveLength 1.55 the wide spray fan and crystals reach ~5.0 units.
  extentMax: 5.4,
  elemental: true,
  params: {
    fanWidth: {
      default: 1, min: 0.55, max: 1.55,
      about: 'Horizontal and angular spread of the carved snow fan thrown off the inside ski edge.',
    },
    sprayDensity: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Density of airborne snow crystals and falling powder curtain lifted by the turn.',
    },
    dropSpeed: {
      default: 4.8, min: 1.8, max: 9,
      about: 'Downward pull returning the airborne snow fan curtain to the piste, in units per second squared.',
    },
    arcHeight: {
      default: 1, min: 0.6, max: 1.5,
      about: 'Peak upward lift of the carved snow fan arc before the curtain begins to settle.',
    },
    carveAngle: {
      default: 0.25, min: -0.55, max: 0.55,
      about: 'Tilt of the carved edge throw in radians (negative throws left, positive throws right).',
    },
    iceChips: {
      default: 14, min: 0, max: 30,
      about: 'Number of crisp hardpack ice shards shaved off the biting steel edge; 0 for none.',
    },
    edgeGlint: {
      default: 1, min: 0, max: 1.8,
      about: 'Size and brightness of the low-sun flash off the biting steel ski edge; 0 for none.',
    },
    grooveLength: {
      default: 1, min: 0.55, max: 1.55,
      about: 'Length of the twin parallel carved ski tracks cut into the groomed snow.',
    },
  },
  variants: {
    ledgeSpill: {
      about: 'Loose snow rolls over a ledge in soft clumps and breaks into falling grains.',
      colors: ['#e2f3ff', '#83afd1', '#b2dbf6', '#ffffff'],
      speed: 0.76,
      glow: 0.15,
      params: { fanWidth: 0.62, carveAngle: 0.55, arcHeight: 0.6, dropSpeed: 9, sprayDensity: 1.6, iceChips: 0, edgeGlint: 0 },
      parts: {
        sprayFan: { off: true },
        light: { off: true },
        edgeGroove: { stretch: [0.8, 0.25], offset: [-0.94, 0.35] },
        curtainPowder: { size: 2.05, rotation: -0.58, stretch: [0.95, 1.05], offset: [-0.12, 0.19] },
        crystalSpray: { size: 1.15, rotation: -0.32, stretch: [0.85, 1.48], offset: [0.17, 0.36] },
      },
    },
    slopeSnowfall: {
      about: 'Fine snow crystals drift down and settle in a soft band of powder along a slope.',
      colors: ['#daefff', '#81aacf', '#a8d6f8', '#ffffff'],
      speed: 0.55,
      glow: 0.22,
      params: { fanWidth: 1.5, carveAngle: 0, arcHeight: 0.6, dropSpeed: 1.8, sprayDensity: 1.7, iceChips: 0, edgeGlint: 0 },
      parts: {
        edgeGroove: { off: true },
        sprayFan: { off: true },
        light: { off: true },
        crystalSpray: { rotation: 2.78, stretch: [1, 0.8], offset: [0, 0.07], size: 1.05 },
        curtainPowder: { rotation: -0.36, stretch: [1.25, 0.38], offset: [0, -0.4], size: 1.65, speed: 0.9, opacity: 0.85 },
      },
    },
    cliffSpindrift: {
      about: 'A gust lifts loose powder from a cliff lip and trails it sideways in a thin veil.',
      colors: ['#ecf8ff', '#79a8cd', '#bce9ff', '#ffffff'],
      speed: 0.78,
      glow: 0.25,
      params: { fanWidth: 0.55, carveAngle: 0.55, arcHeight: 1.3, dropSpeed: 2.2, sprayDensity: 1.65, iceChips: 0, edgeGlint: 0 },
      parts: {
        edgeGroove: { off: true },
        sprayFan: { off: true },
        light: { off: true },
        crystalSpray: { rotation: -1.64, stretch: [0.45, 1.32], size: 0.75 },
        curtainPowder: { rotation: -1.58, stretch: [0.45, 1.32], size: 1.4 },
      },
    },
    goldRim: {
      about: 'Golden light catches the outer flakes of a fan of blue-white flying snow.',
      colors: ['#dff4ff', '#699ec6', '#ffb326', '#fffdfa'],
      params: { fanWidth: 1.16, arcHeight: 1.06, iceChips: 0, edgeGlint: 0, sprayDensity: 1.3 },
      parts: {
        edgeGroove: { off: true },
        crystalSpray: { colors: ['#ffcb47', '#db8122', '#ffad13', '#fff1a5'], size: 0.75 },
      },
    },
    alpineHardpack: {
      about: 'Crisp glacier-blue hardpack carve: wide sharp fan, bright low-sun steel glint and flying ice shards.',
      colors: ['#e8f7ff', '#4b9be0', '#8fe8ff', '#ffffff'],
      params: { fanWidth: 1.25, iceChips: 24, edgeGlint: 1.55, dropSpeed: 6.2 },
    },
    deepPowder: {
      about: 'Warm sunset backcountry powder plume: tall billowing snow curtain that hangs longer in the air with no ice chips.',
      colors: ['#ffd8bd', '#7c5ca8', '#ffe899', '#fffaf0'],
      params: { arcHeight: 1.45, sprayDensity: 1.7, dropSpeed: 2.2, iceChips: 0 },
      parts: { edgeGlint: { opacity: 0.5 } },
    },
    slalomSnap: {
      about: 'Aggressive night-slalom left-hand edge bite in electric cyan and magenta: fast narrow flick with bright edge glint.',
      colors: ['#38f2ff', '#c92bff', '#ffe75c', '#ffffff'],
      speed: 1.3,
      params: { carveAngle: -0.5, fanWidth: 0.72, dropSpeed: 7.8, grooveLength: 1.4, edgeGlint: 1.7 },
    },
    glacialMist: {
      about: 'Sweeping frost-mint alpine mist carve: slow wide curtain with long twin tracks and ice shards switched off.',
      colors: ['#8ef7df', '#226982', '#d6fffa', '#f2fffd'],
      speed: 0.8,
      params: { fanWidth: 1.45, arcHeight: 1.25, dropSpeed: 2.6, grooveLength: 1.45 },
      parts: { iceChips: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
