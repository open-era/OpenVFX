import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { amberGlints, amberLumps, tideSheet } from '../../shapes/ambient-tide.ts';

type Param = 'stormHeight' | 'sunAngle' | 'foamDepth' | 'lumps' | 'lumpSize' | 'lineLength' | 'glint' | 'foam' | 'spray';

/** Length of the whole play, in seconds. */
const D = 3.4;
/** Where the amber lies: height of the tide line, in units. */
const LINE = 0;
/** The sea's quad: its centre height and half-height, in units. */
const SEA_Y = -0.5;
const SEA_H = 1.6;
/** Below the beach, out of the sea's quad: where the water waits. */
const OUT = -2.6;
/** Thickness of the water band, as a share of the quad's half-height. */
const BAND = 0.9;

/** The edge of the sea over time, in units: a first wave that reaches the tide line and draws back, then a bigger one that covers it. */
function seaLevel(t: number, cover: number): number {
  const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
  if (t < 0.15) return OUT;
  if (t < 0.85) return lerp(OUT, LINE - 0.04, ease.outCubic((t - 0.15) / 0.7));
  if (t < 1.05) return LINE - 0.04 + 0.02 * Math.sin((t - 0.85) * 16);
  if (t < 1.95) return lerp(LINE - 0.04, OUT, ease.inOut((t - 1.05) / 0.9));
  if (t < 2.2) return OUT;
  if (t < 2.8) return lerp(OUT, cover, ease.outCubic((t - 2.2) / 0.6));
  if (t < 3.0) return cover;
  return lerp(cover, OUT, ease.inOut(clamp01((t - 3.0) / 0.4)));
}

/**
 * The tide line. `calm` is the reduced-motion version: the same two waves and the same glints, without the spray and the
 * puffs of foam thrown up, and with the sea's edge held nearly straight.
 */
function tide(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const storm = fx.p.stormHeight;
  const half = 2.2 * fx.p.lineLength;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const lumps = Math.max(1, Math.round(fx.p.lumps));
  // Direction to the low sun, from the left, a little above the line.
  const elevation = (fx.p.sunAngle * Math.PI) / 180;
  const toSun = Math.PI - elevation;
  const cover = 0.55 + 0.2 * storm;
  const seconds = (u: number): number => u * D;
  // Every layer that lasts the whole play leaves with the end of it.
  const leaving = (u: number): number => 1 - ease.in(clamp01((seconds(u) - 3.0) / (D - 3.0)));

  // ---- the low sun on the beach (soft themes), then the amber and its glints

  if (soft) {
    fx.shape(glow, {
      name: 'sun', pos: [-0.55 * half, 0.3 + 0.9 * Math.sin(elevation)], size: [0.8 * half, 0.8 + 0.5 * Math.sin(elevation)],
      color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => 0.4 * ease.smooth(clamp01((seconds(u) - 0.3) / 0.8)) * leaving(u), p: { power: 1.8 },
    });
  }

  const row = { n: lumps, scale: fx.p.lumpSize, sun: toSun };
  fx.shape(amberLumps, {
    name: 'amber', pos: [0, LINE + 0.05], size: [half, 0.7], color: 'accent', color2: 'secondary', color3: 'core', glow: 0.15,
    alpha: (u) => 1 - ease.in(clamp01((seconds(u) - 2.5) / 0.4)),
    p: { ...row, show: (u) => ease.out(clamp01((seconds(u) - 0.45) / 0.5)) * (1 - ease.in(clamp01((seconds(u) - 2.45) / 0.35))) },
  });
  fx.shape(amberGlints, {
    name: 'glints', at: 1.15, dur: 1.4, pos: [0, LINE + 0.05], size: [half, 0.7], color: 'core', color2: 'accent', glow: 1,
    alpha: keys([0, 1], [0.92, 1], [1, 0]),
    p: { ...row, show: 1, glint: fx.p.glint },
  });

  // ---- the sea: the first wave brings the amber in on its foam, the second covers it

  const edge = {
    pos: [0, SEA_Y] as [number, number], size: [half, SEA_H] as [number, number],
    alpha: (u: number) => 1 - ease.in(clamp01((seconds(u) - 3.1) / 0.2)),
  };
  const front = (u: number): number => (seaLevel(seconds(u), cover) - SEA_Y) / SEA_H;
  const wander = calm ? 0.02 : 0.03 + 0.04 * storm;
  fx.shape(tideSheet, {
    ...edge, name: 'sea', color: 'primary', color2: 'core', color3: 'secondary',
    p: { front, amp: wander, foam: 0.01, depth: BAND },
  });
  // The shallows along the sea's edge, warm in the low sun, with the foam lace on top.
  fx.shape(tideSheet, {
    ...edge, name: 'shallows', color: 'accent', color2: 'core', color3: 'accent',
    p: { front, amp: wander, foam: 0.06 + 0.07 * fx.p.foamDepth, depth: 0.22 },
  });

  // Foam thrown up where each wave arrives, and spray that falls back.
  if (!calm && fx.p.foam >= 1) {
    const puffs = (at: number, line: number, last: number): void => {
      fx.sprites({
        name: 'foam', sprite: 'puff', at, count: fx.p.foam * n * last, emit: 0.3, life: [0.4, 0.7],
        from: { shape: 'line', from: [-0.9 * half, line], to: [0.9 * half, line] }, dir: Math.PI / 2, spread: 0.8,
        speed: [0.3, 1.1 * (0.6 + 0.4 * storm)], drag: 2, size: [0.1, 0.2 + 0.05 * fx.p.foamDepth],
        sizeOver: keys([0, 0.4], [0.3, 1], [0.75, 0.9], [1, 0]), rot: [0, 6.28],
        alphaOver: flat ? undefined : fade(0.1, 0.5), color: ['core', 'primary', 'core'], glow: 0.3,
      });
    };
    puffs(0.5, LINE - 0.3, 1);
    puffs(2.2, LINE - 0.05, 1.2);
  }
  if (!calm && fx.p.spray >= 1) {
    const spray = (at: number, line: number, power: number): void => {
      fx.sprites({
        name: 'spray', sprite: 'mote', at, count: fx.p.spray * n * power, emit: 0.2, life: [0.4, 0.8],
        from: { shape: 'line', from: [-0.9 * half, line], to: [0.9 * half, line] }, dir: Math.PI / 2, spread: 0.9,
        speed: [1.2 * storm, 3 * storm], gravity: 6, drag: 0.6, size: [0.05, 0.1], sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 1], [1, 0]),
        alphaOver: flat ? undefined : fade(0.05, 0.4), color: ['core', 'primary'], glow: 0.7,
      });
    };
    spray(0.65, LINE - 0.1, 1);
    spray(2.3, LINE, 1.4);
  }

  fx.light({
    name: 'light', at: 0.9, dur: 1.7, pos: [-0.4 * half, LINE + 0.4], color: 'accent',
    intensity: bump(0.45), radius: 2.5 * half,
  });

  fx.sound('whoosh', { at: 0.2, volume: 0.45 });
  fx.sound('sparkle', { at: calm ? 1.2 : 1.3, volume: 0.45 });
  fx.sound('whoosh', { at: 2.2, volume: 0.6 });
}

export default defineEffect({
  id: 'ambient.baltic',
  title: 'Amber tide line',
  category: 'ambient',
  kind: 'glints',
  objects: ['amber', 'sea', 'shallows'],
  use: 'A beach after a storm: a wave rolls in and leaves a line of amber lumps that glint in the low sun before the next wave covers them. Play it along the shore line of a scene.',
  find: {
    en: ['amber', 'tide line', 'beach', 'shore', 'waves', 'foam', 'storm aftermath', 'sea glass', 'baltic', 'coast'],
    zh: ['琥珀', '海滩', '潮汐', '海浪', '海岸', '泡沫'],
  },
  events: ['item.drop', 'pickup.gem', 'reward.big'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  center: [0, -0.5],
  extentMax: 4.6,
  source: 'baltic/storm-tide-line',
  params: {
    stormHeight: { default: 1, min: 0.5, max: 2, about: 'How hard the sea runs: the foam, the spray and the last wave that covers the amber all grow with it.' },
    sunAngle: { default: 35, min: 10, max: 80, about: 'Height of the sun above the horizon in degrees: a low one lights the sides of the amber, a high one its tops.' },
    foamDepth: { default: 1, min: 0.3, max: 2, about: 'How wide the band of foam lace is along the edge of each wave.' },
    lumps: { default: 7, min: 3, max: 12, about: 'How many pieces of amber lie on the line. Rounded to a whole number.' },
    lumpSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the pieces of amber.' },
    lineLength: { default: 1, min: 0.6, max: 1.6, about: 'Length of the stretch of shore the effect covers; 1 is about four and a half units.' },
    glint: { default: 1, min: 0.4, max: 1.8, about: 'How big the glints that flash on the amber are.' },
    foam: { default: 18, min: 0, max: 48, about: 'Puffs of foam thrown up as each wave arrives; 0 for none.' },
    spray: { default: 14, min: 0, max: 40, about: 'Droplets thrown up with each wave that fall back down; 0 for none.' },
  },
  variants: {
    cloudyWaterline: {
      about: 'A milky blue-green waterline wobbles along the shore under a fringe of pale foam.',
      colors: { primary: '#79a7a7', secondary: '#416574', accent: '#87b5b1', core: '#e1efea' },
      params: { stormHeight: 2, foamDepth: 1.1, foam: 12, spray: 0, lineLength: 1.25 },
      parts: { sun: { off: true }, amber: { off: true }, glints: { off: true }, light: { off: true } },
      speed: 1.08,
    },
    amberCoast: {
      about: 'The real thing: grey-green Baltic sea, pale foam and honey amber under a low gold sun.',
      colors: { primary: '#4a8a96', secondary: '#1f4a5c', accent: '#f0b03c', core: '#fff3d8' },
    },
    stormy: {
      about: 'Just after the gale: a heavy dark sea, a lot of foam and spray, and big waves.',
      colors: { primary: '#35566a', secondary: '#162c3a', accent: '#e8a62e', core: '#eef6fa' },
      params: { stormHeight: 2, foam: 40, spray: 34, foamDepth: 1.8 },
    },
    quiet: {
      about: 'A calm morning: small waves, a thin line of foam and a high pale sun.',
      colors: { primary: '#7fc3d4', secondary: '#3f8199', accent: '#f6cf6a', core: '#fffbe8' },
      params: { stormHeight: 0.5, foam: 6, spray: 3, foamDepth: 0.4, sunAngle: 70 },
    },
    hoard: {
      about: 'A rich find: twelve large pieces of amber with bright glints along a long shore.',
      params: { lumps: 12, lumpSize: 1.3, glint: 1.7, lineLength: 1.5 },
    },
    sunset: {
      about: 'A red low sun: warm pink water and long, deep amber glints from the side.',
      colors: ['#c4475e', '#ff9a4a', '#ffe2b0'], params: { sunAngle: 12, glint: 1.4 },
    },
    silverRockGlint: {
      about: 'A faint silver glint catches dark grey rocks along a dry line with no sea or foam.',
      colors: { primary: '#565e69', secondary: '#262b33', accent: '#5c6470', core: '#c2ccd8' },
      params: { lumps: 5, lumpSize: 1.3, lineLength: 0.95, glint: 0.45, sunAngle: 52, foam: 0, spray: 0 },
      parts: {
        sun: { off: true },
        sea: { off: true },
        shallows: { off: true },
        light: { off: true },
        amber: { off: false, colors: { secondary: '#242931', accent: '#545c67', core: '#8d97a4' } },
        glints: { off: false, colors: { core: '#c0cbd8', accent: '#758191' }, brightness: 0.72 },
      },
      glow: 0.32,
    },
    shinyRockWash: {
      about: 'Clear rippling water washes over large dark shiny rocks with bright wet glints.',
      colors: { primary: '#4991a8', secondary: '#1d4d60', accent: '#77bfd2', core: '#ecf8fc' },
      params: { stormHeight: 1.3, sunAngle: 52, foamDepth: 0.8, lumps: 4, lumpSize: 1.6, lineLength: 0.9, glint: 1.05, foam: 16, spray: 12 },
      parts: {
        sun: { off: true },
        amber: { colors: { secondary: '#1b1f26', accent: '#606975', core: '#edf6fc' } },
        glints: { colors: { core: '#f4fbff', accent: '#b8d7e8' } },
      },
    },
    faintRedRockLine: {
      about: 'A faint red line of low rocky stones glows softly along a dry seam with no sea or foam.',
      colors: { primary: '#b82e2e', secondary: '#3e1616', accent: '#9e2a2a', core: '#ef4d4d' },
      params: { lumps: 12, lumpSize: 1.22, lineLength: 1.18, glint: 0.5, sunAngle: 60, foam: 0, spray: 0 },
      parts: {
        sun: { off: true },
        sea: { off: true },
        shallows: { off: true },
        light: { off: true },
        amber: { off: false, colors: { secondary: '#3a1414', accent: '#942828', core: '#d94545' }, brightness: 0.78, stretch: [1, 0.76] },
        glints: { off: false, colors: { core: '#ff5c5c', accent: '#b83232' }, brightness: 0.62, stretch: [1, 0.76] },
      },
      glow: 0.24,
    },
    dryingSeaFoam: {
      about: 'Pale lacy sea foam washes across dark coastal stones and fades away as it dries.',
      colors: { primary: '#566d78', secondary: '#26333a', accent: '#c9d7dc', core: '#f7fbfc' },
      params: { stormHeight: 0.5, sunAngle: 75, foamDepth: 2, lumps: 7, lumpSize: 1.25, lineLength: 1.1, glint: 0.4, foam: 48, spray: 0 },
      parts: {
        sun: { off: true },
        glints: { off: true },
        light: { off: true },
        amber: { colors: { secondary: '#262b30', accent: '#5a636b', core: '#eef5f7' } },
        sea: { colors: { primary: '#6e8996', secondary: '#415966', core: '#e5eff2' } },
        shallows: { colors: { accent: '#d8e4e8', core: '#ffffff' }, brightness: 0.92 },
        foam: { colors: { primary: '#e3edf0', core: '#ffffff' }, size: 1.35, brightness: 0.95 },
      },
      speed: 0.8,
      glow: 0.12,
    },
    glowingTidePools: {
      about: 'A receding calm sea uncovers bright glowing pools of trapped water that shine turquoise along the dark shore.',
      colors: { primary: '#1d5266', secondary: '#0a2836', accent: '#4ff0dc', core: '#e8fffb' },
      params: { stormHeight: 0.55, sunAngle: 34, foamDepth: 0.65, lumps: 5, lumpSize: 1.6, lineLength: 1, glint: 0.5, foam: 6, spray: 0 },
      parts: {
        sun: { off: true },
        sea: { colors: { primary: '#163f52', secondary: '#071e2c', core: '#6fb9bd', accent: '#163f52' }, brightness: 0.8 },
        shallows: { colors: { accent: '#3fd9cf', core: '#9fe6e2', primary: '#3fd9cf' }, brightness: 0.9, glow: 1.3 },
        amber: {
          colors: { secondary: '#054552', accent: '#4ff5e2', core: '#f4fffd' },
          brightness: 1.15,
          size: 1.18,
          stretch: [1.18, 0.64],
          glow: 2.0,
        },
        glints: {
          colors: { core: '#ffffff', accent: '#9ffff5' },
          brightness: 0.85,
          size: 1.18,
          stretch: [1.18, 0.64],
          opacity: 0.6,
        },
        light: { colors: { accent: '#42f0dd' }, glow: 1.8 },
      },
      glow: 1.6,
      speed: 0.85,
    },
    glintingOceanMist: {
      about: 'Fine ocean mist puffs and bright glinting spray particles drift and sparkle in the sea air.',
      colors: { primary: '#5ca9c2', secondary: '#24586e', accent: '#9ee0f0', core: '#f2fcff' },
      params: { stormHeight: 1.6, sunAngle: 55, foamDepth: 2, lumps: 12, lumpSize: 0.6, lineLength: 1.2, glint: 0.55, foam: 48, spray: 40 },
      parts: {
        sun: { off: true },
        amber: { off: true },
        sea: { off: true },
        shallows: { off: true },
        light: { off: true },
        foam: { colors: { primary: '#9cd8eb', core: '#edfaff' }, size: 1.45, brightness: 0.62 },
        spray: { colors: { primary: '#a8ecff', core: '#ffffff' }, size: 1.05, brightness: 1.1 },
        glints: { colors: { core: '#ffffff', accent: '#a8ecff' }, size: 0.65, brightness: 0.9 },
      },
      glow: 0.65,
    },
  },
  build(fx) {
    tide(fx, false);
  },
  reduced(fx) {
    tide(fx, true);
  },
});
