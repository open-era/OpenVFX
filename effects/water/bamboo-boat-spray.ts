import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bambooProw, waterCrest } from '../../shapes/water-bamboo-boat-spray.ts';

type Params =
  | 'sprayCount'
  | 'sprayReach'
  | 'spraySpread'
  | 'dropletSize'
  | 'prowSize'
  | 'bambooPoles'
  | 'sprayArcs'
  | 'crestWidth';

const DURATION = 1.5;
const ROOM = 1.15;

/** Normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const sprayCount = fx.p.sprayCount;
  const reach = fx.p.sprayReach;
  const spread = fx.p.spraySpread;
  const dropS = fx.p.dropletSize;
  const prowS = fx.p.prowSize;
  const poles = Math.max(3, Math.min(6, Math.round(fx.p.bambooPoles)));
  const arcCount = Math.round(fx.p.sprayArcs);
  const crestW = fx.p.crestWidth;

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  // Size balance so flat-theme `chunk` enlargement stays proportional to the prow and crest.
  const pScale = dropS * (0.88 + 0.12 * k) / Math.sqrt(chunk);

  // Smooth enter/hold/exit curve for the bamboo prow; shrinks cleanly to 0 before layer ends in flat themes.
  const prowScale = (u: number): number => {
    if (u < 0.1) return 0.48 + 0.52 * ease.outCubic(u / 0.1);
    if (u < 0.76) return 1;
    const s = 1 - ease.in(Math.min(1, (u - 0.76) / 0.18));
    return flat && s < 0.2 ? 0 : Math.max(0, s);
  };

  // ---- 1. Spreading horizontal elliptical waterline ripples (drawn behind the prow so they sit flat on the water).
  for (let i = 0; i < 2; i += 1) {
    const at = 0.12 + i * 0.2;
    const dur = 0.82;
    const rxMax = (1.08 + 0.44 * crestW + i * 0.28) * (0.8 + 0.2 * prowS) * ROOM;
    const ryMax = rxMax * 0.22;
    const rPos: readonly [number, number] = [(0.08 - i * 0.24) * prowS, -0.8 * prowS];
    if (flat) {
      const band = pix ? 0.22 : 0.13 * Math.sqrt(chunk);
      fx.shape(solidRing, {
        name: 'waterCrest',
        at,
        dur,
        pos: rPos,
        size: [rxMax, ryMax],
        color: i === 0 ? 'primary' : 'secondary',
        color2: 'accent',
        glow: 0,
        p: {
          radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic),
          width: keys([0, band / ROOM], [0.58, (band * 0.65) / ROOM], [0.88, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'waterCrest',
        at,
        dur,
        pos: rPos,
        size: [rxMax, ryMax],
        color: i === 0 ? 'primary' : 'secondary',
        color2: 'accent',
        glow: 0.45,
        alpha: fall(0.14, ease.out),
        p: {
          radius: ramp(0.22 / ROOM, 0.88 / ROOM, ease.outCubic),
          width: ramp(0.13 / ROOM, 0.032 / ROOM, ease.out),
          bloom: 0.55,
        },
      });
    }
  }

  // ---- 2. Curved lashed bamboo raft prow (declared in `objects` so games can hide it over their own boat).
  fx.shape(bambooProw, {
    name: 'bambooProw',
    at: 0,
    dur: 1.18,
    pos: (u) => {
      const glide = calm ? 0.1 * ease.outCubic(u) : 0.3 * ease.outCubic(u);
      const bob = calm ? -0.02 : -0.08 * Math.sin(u * Math.PI * 1.45);
      return [(-0.46 + glide) * prowS, (-0.32 + bob) * prowS];
    },
    rot: (u) => (calm ? 0.02 : -0.05 + 0.1 * Math.sin(u * Math.PI * 1.3)),
    size: [(u) => 1.32 * prowS * prowScale(u), (u) => 0.82 * prowS * prowScale(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.24 : 0,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.95, 0]) : keys([0, 0.35], [0.1, 0.98], [0.74, 0.94], [0.95, 0]),
    p: {
      poles,
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Foaming bow-wave crest curling forward & upward ahead of the slicing bamboo prow.
  const crestOpen = (u: number): number => {
    if (u < 0.15) return 0.2 + 0.8 * ease.outCubic(u / 0.15);
    if (u < 0.64) return 1 + 0.06 * Math.sin((u - 0.15) * Math.PI * 2.2);
    const s = 1 - ease.in(Math.min(1, (u - 0.64) / 0.28));
    return flat && s < 0.2 ? 0 : Math.max(0, s);
  };
  fx.shape(waterCrest, {
    name: 'waterCrest',
    at: 0.03,
    dur: 1.2,
    pos: [0.34 * prowS, -0.52 * prowS],
    size: [1.34 * crestW * (0.76 + 0.24 * prowS), 0.68 * (0.76 + 0.24 * prowS)],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.48 : 0,
    alpha: flat ? keys([0, 1], [0.91, 1], [0.94, 0]) : keys([0, 0.2], [0.14, 0.94], [0.68, 0.88], [0.94, 0]),
    p: {
      open: crestOpen,
      surge: calm ? 0.15 : ramp(0, 1.4, ease.out),
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // Bow cut origin where the upturned bamboo tip slices the wave and throws water up.
  const bowX = 0.38 * prowS;
  const bowY = -0.22 * prowS;

  // ---- 4. Sweeping arching water-spray sheet ribbons whipping upward and curling over in wide parabolic fans.
  if (arcCount > 0) {
    const arcDur = 0.82;
    for (let i = 0; i < arcCount; i += 1) {
      const frac = arcCount === 1 ? 0.5 : i / (arcCount - 1);
      // Wide fan angles: leading forward-curling jet (0.24 pi) across crest to sweeping back-spray (0.82 pi).
      const baseDir = Math.PI * 0.52 + (frac - 0.5) * spread * 1.75;
      const arcReach = (1.55 + 1.18 * reach) * (0.82 + 0.3 * Math.sin(frac * Math.PI));
      const curlDrop = (0.95 + 0.62 * reach) * (calm ? 0.5 : 1);
      const pal: readonly Role[] = i % 2 === 0 ? ['core', 'primary', 'accent'] : ['core', 'accent', 'secondary'];

      fx.ribbon({
        name: 'sprayArcs',
        at: 0.06 + (i % 3) * 0.04,
        dur: arcDur,
        segments: 22,
        path: (s, u): Vec2 => {
          const prog = s * (0.26 + 0.74 * ease.outCubic(u));
          const vx = Math.cos(baseDir) * arcReach;
          const vy = Math.sin(baseDir) * arcReach;
          const x = bowX + vx * prog;
          const y = bowY + vy * prog - curlDrop * prog * prog;
          return [x, y];
        },
        head: ramp(0.1, 1, ease.outCubic),
        tail: ramp(0, 0.99, ease.inOut),
        width: (u) =>
          (0.095 + 0.065 * dropS) * (pix ? 1.25 : 1) * keys([0, 0.78], [0.22, 1], [0.74, 0.34], [0.94, 0])(u),
        taper: (s) => 0.24 + 0.76 * Math.sin(s * Math.PI),
        color: pal,
        alpha: flat ? keys([0, 1], [0.93, 1], [0.96, 0]) : keys([0, 0.94], [0.68, 0.9], [0.95, 0]),
        glow: soft ? 0.84 : 0,
      });
    }
  }

  // ---- 5. Ballistic water spray droplets arcing high off the upturned prow under real gravity.
  const dropSpeedLo = (2.25 + 1.45 * reach) * (calm ? 0.65 : 1);
  const dropSpeedHi = (3.45 + 2.05 * reach) * (calm ? 0.7 : 1);
  const dropSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.72, 0.72], [0.94, 0])
    : keys([0, 0.48], [0.15, 1], [0.76, 0.76], [1, 0]);
  const alphaOver = flat ? undefined : fade(0.08, 0.32);

  fx.sprites({
    name: 'droplets',
    at: 0.07,
    emit: 0.34,
    sprite: 'drop',
    count: Math.max(6, Math.round(sprayCount * 0.58 * fx.intensity)),
    life: [0.46, 0.82],
    from: {
      shape: 'line',
      from: [bowX - 0.36 * prowS, bowY - 0.14 * prowS],
      to: [bowX + 0.28 * prowS, bowY + 0.2 * prowS],
    },
    dir: Math.PI * 0.44,
    spread: spread * 1.05,
    speed: [dropSpeedLo, dropSpeedHi],
    gravity: 6.2,
    drag: 0.9,
    size: [0.095 * pScale, 0.158 * pScale],
    aspect: pix ? [1, 1.35] : [1.4, 2.35],
    rot: 'velocity',
    sizeOver: dropSizeOver,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.82 : 0,
  });

  fx.sprites({
    name: 'droplets',
    at: 0.11,
    emit: 0.36,
    sprite: 'spark',
    count: Math.max(4, Math.round(sprayCount * 0.42 * fx.intensity)),
    life: [0.42, 0.76],
    from: { shape: 'disc', r: 0.2 * prowS, at: [bowX, bowY + 0.08 * prowS] },
    dir: Math.PI * 0.66,
    spread: spread * 1.15,
    speed: [dropSpeedLo * 0.92, dropSpeedHi * 1.04],
    gravity: 5.5,
    drag: 0.98,
    size: [0.078 * pScale, 0.134 * pScale],
    aspect: pix ? [1, 1.3] : [1.55, 2.7],
    rot: 'velocity',
    sizeOver: dropSizeOver,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.86 : 0,
  });

  // ---- 6. Drifting river mist & frothy foam puffs rising behind the bow splash.
  const mistCount = Math.max(8, Math.round((16 + 14 * crestW) * fx.intensity));
  fx.sprites({
    name: 'riverMist',
    at: 0.1,
    emit: 0.38,
    sprite: 'puff',
    count: Math.max(4, Math.round(mistCount * 0.55)),
    life: [0.46, 0.82],
    from: { shape: 'box', w: 1.05 * crestW, h: 0.28, at: [0.06 * prowS, -0.44 * prowS] },
    dir: Math.PI * 0.66,
    spread: 0.68,
    speed: [0.9 * (0.7 + 0.3 * reach), 1.95 * (0.7 + 0.3 * reach)],
    gravity: 1.65,
    drag: 1.8,
    wobble: { amp: calm ? 0.01 : 0.05, freq: 1.7 },
    size: [0.15 * pScale * (0.76 + 0.24 * crestW), 0.25 * pScale * (0.76 + 0.24 * crestW)],
    rot: [-3, 3],
    spin: calm ? 0 : [-1.2, 1.2],
    sizeOver: flat
      ? keys([0, 0.44], [0.2, 1], [0.68, 0.62], [0.94, 0])
      : keys([0, 0.46], [0.22, 1], [0.76, 0.68], [1, 0.1]),
    alpha: soft ? 0.56 : 1,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['primary', 'secondary'],
    glow: soft ? 0.34 : 0,
  });

  fx.sprites({
    name: 'riverMist',
    at: 0.15,
    emit: 0.36,
    sprite: 'mote',
    count: Math.max(4, Math.round(mistCount * 0.45)),
    life: [0.42, 0.76],
    from: { shape: 'box', w: 0.92 * crestW, h: 0.34, at: [bowX - 0.1 * prowS, bowY + 0.16 * prowS] },
    dir: Math.PI * 0.56,
    spread: spread * 1.15,
    speed: [1.15 * reach, 2.25 * reach],
    gravity: 2.35,
    drag: 1.55,
    size: [0.072 * pScale, 0.12 * pScale],
    sizeOver: dropSizeOver,
    alpha: soft ? 0.88 : 1,
    ...(alphaOver ? { alphaOver } : {}),
    color: ['accent', 'secondary'],
    glow: soft ? 0.68 : 0,
  });

  // ---- 7. Sunlit water glints sparkling across the spray crown + water-bounce light.
  fx.sprites({
    name: 'sprayGlints',
    at: 0.13,
    emit: 0.34,
    sprite: 'flare',
    count: Math.max(4, Math.round((9 + sprayCount * 0.18) * fx.intensity)),
    life: [0.24, 0.48],
    from: { shape: 'box', w: 0.95 * reach, h: 0.62 * reach, at: [bowX + 0.08 * prowS, bowY + 0.72 * reach] },
    dir: Math.PI * 0.52,
    spread: 0.9,
    speed: [0.45, 1.2],
    gravity: 1.35,
    drag: 2.3,
    size: [0.095 * pScale, 0.155 * pScale],
    spin: calm || pix ? 0 : [-4, 4],
    sizeOver: pix ? fall(0.32) : bump(0.32),
    ...(flat ? {} : { alphaOver: bump(0.32) }),
    color: ['core', 'accent'],
    glow: soft ? 0.92 : 0,
  });

  fx.light({
    name: 'sprayGlints',
    at: 0.07,
    dur: 0.76,
    pos: [bowX, bowY + 0.36 * reach],
    color: 'core',
    radius: (2.2 + 0.8 * reach) * prowS,
    intensity: (u) => (0.76 + 0.25 * reach) * k * keys([0, 0.25], [0.18, 1], [1, 0])(u),
  });

  // ---- Audio & tactile feel
  fx.sound('whoosh', { at: 0.02, volume: 0.44, pitch: 0.85 });
  fx.sound('rain', { at: 0.1, volume: 0.62, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.2, volume: 0.34, pitch: 1.24 });
  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.06, zoom: 0.016 });
  }
}

export default defineEffect({
  id: 'water.bamboo-boat-spray',
  title: 'Bamboo Boat Water Spray',
  category: 'water',
  use: 'Place at the bow of a bamboo raft or river boat moving toward +x to throw up a foaming bow-wave crest, curling water spray arcs, ballistic droplets and sunlit mist.',
  find: {
    en: [
      'bamboo boat water spray',
      'bamboo raft spray',
      'bamboo boat splash',
      'river raft bow spray',
      'boat bow spray',
      'water spray fan',
      'bamboo skiff splash',
      'whitewater bow splash',
    ],
    zh: ['竹筏水花', '竹船飞溅水花', '竹排船头水花', '竹舟浪花', '船头飞沫', '急流水花'],
  },
  events: ['water.splash', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0.05, 0.1],
  extentMax: 3.55,
  kind: 'spray',
  objects: ['bambooProw'],
  params: {
    sprayCount: {
      default: 44,
      min: 16,
      max: 88,
      about: 'Number of ballistic water droplets and fine spray beads flung off the upturned bamboo prow.',
    },
    sprayReach: {
      default: 1,
      min: 0.55,
      max: 1.5,
      about: 'Height and outward reach of the bow spray fan, arching water sheets and airborne droplets.',
    },
    spraySpread: {
      default: 0.62,
      min: 0.28,
      max: 1.05,
      about: 'Angular fan width in radians of the water spray erupting upward and back from the prow.',
    },
    dropletSize: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'Scale of the flying water droplets, mist puffs and arching spray-sheet ribbons.',
    },
    prowSize: {
      default: 1,
      min: 0.6,
      max: 1.45,
      about: 'Scale of the curved lashed bamboo raft prow and its bow-wave crest in units.',
    },
    bambooPoles: {
      default: 4,
      min: 3,
      max: 6,
      about: 'Number of lashed bamboo culms bundled along the curved raft prow; rounded to a whole number.',
    },
    sprayArcs: {
      default: 5,
      min: 0,
      max: 8,
      about: 'Curved water-sheet ribbons whipping off the upturned bamboo bow; 0 for none. Rounded to a whole number.',
    },
    crestWidth: {
      default: 1,
      min: 0.5,
      max: 1.55,
      about: 'Breadth of the whitewater foam crest, wake ripples and drifting river mist beneath the prow.',
    },
  },
  variants: {
    jadeRiver: {
      about: 'An emerald mountain-river raft surge: jade bamboo prow with vivid turquoise spray arcs and wide foam crest.',
      colors: ['#4be3d4', '#2e8b57', '#d8fff4'],
      params: { sprayCount: 54, sprayReach: 1.12, sprayArcs: 6, crestWidth: 1.25 },
    },
    rapids: {
      about: 'A fierce whitewater rapids plunge: bright icy-blue torrent with tall, dense spray fans and brisk timing.',
      colors: ['#6ecbff', '#165a96', '#ffffff'],
      speed: 1.2,
      params: { sprayCount: 78, sprayReach: 1.4, spraySpread: 0.82, sprayArcs: 7, crestWidth: 1.4 },
    },
    goldenDawn: {
      about: 'A sunlit sunrise river crossing: warm amber-gold spray droplets over russet bamboo stalks.',
      colors: ['#ffcf6b', '#9e5428', '#fff4c2'],
      speed: 0.85,
      params: { sprayCount: 38, sprayReach: 0.92, spraySpread: 0.84, dropletSize: 1.25, bambooPoles: 5 },
    },
    mistyDrift: {
      about: 'A tranquil ink-wash ferry glide: calm slate-blue mist and soft foam ripples with no whipping spray arcs.',
      colors: ['#9bb8cc', '#3b5266', '#e6f2fa'],
      speed: 0.75,
      params: { sprayCount: 22, sprayReach: 0.72, sprayArcs: 0, crestWidth: 1.35 },
      parts: { sprayArcs: { off: true } },
    },
    sprayOnly: {
      about: 'Just the bow water spray, foam crest and arcing droplets without the bamboo prow, ready over your own boat.',
      colors: ['#52d8ff', '#1b6ca8', '#e0fbff'],
      params: { sprayCount: 64, sprayReach: 1.2, sprayArcs: 6, crestWidth: 1.15 },
      parts: { bambooProw: { off: true } },
    },
    sunlitDropletArc: {
      about: 'Standalone sunlit water droplets flying in a bright sparkling arc with golden glints and no boat or foam crest.',
      colors: ['#7be9ff', '#2898d4', '#ffdf70'],
      speed: 0.9,
      glow: 0.92,
      params: {
        sprayCount: 46,
        sprayReach: 1.32,
        spraySpread: 0.56,
        dropletSize: 1.28,
        prowSize: 0.62,
        sprayArcs: 0,
      },
      parts: {
        bambooProw: { off: true },
        waterCrest: { off: true },
        sprayArcs: { off: true },
        riverMist: { off: true },
        sprayGlints: { colors: ['#ffe878', '#ffbf3f', '#fffbe0'], size: 1.3 },
      },
    },
    softSprayFan: {
      about: 'A soft fan of pale blue water opens from a misty base and falls away in fine droplets.',
      colors: ['#92d7e7', '#529ac5', '#d5f6fc'],
      speed: 0.74,
      glow: 0.48,
      params: {
        sprayCount: 86,
        sprayReach: 0.9,
        spraySpread: 0.87,
        dropletSize: 0.72,
        prowSize: 0.6,
        sprayArcs: 8,
        crestWidth: 0.62,
      },
      parts: {
        bambooProw: { off: true },
        waterCrest: { off: true },
        sprayGlints: { off: true },
        sprayArcs: { size: 0.7 },
        droplets: { size: 0.62 },
        riverMist: { size: 2 },
      },
    },
    windblownSpindrift: {
      about: 'Fine white spray blows off a broad blue wave crest over open water.',
      colors: ['#eaf8ff', '#acd4e4', '#ffffff'],
      speed: 1.12,
      glow: 0.32,
      density: 1.65,
      params: {
        sprayCount: 62,
        sprayReach: 0.55,
        spraySpread: 1.03,
        dropletSize: 0.8,
        prowSize: 0.6,
        sprayArcs: 0,
        crestWidth: 1.5,
      },
      parts: {
        bambooProw: { off: true },
        sprayGlints: { off: true },
        waterCrest: { colors: ['#78c5da', '#246485', '#c2edf6'], size: 1.1 },
        droplets: { size: 0.48 },
        riverMist: { colors: ['#ffffff', '#d9f3ff', '#f5ffff'], size: 1.68 },
      },
    },
    litSeawallSpray: {
      about: 'A blue wave throws a high fan of warmly lit spray over the edge of your seawall.',
      colors: ['#9eeafa', '#29749f', '#fff1bc'],
      speed: 0.88,
      glow: 1.1,
      density: 1.4,
      params: {
        sprayCount: 82,
        sprayReach: 1.36,
        spraySpread: 0.95,
        dropletSize: 0.89,
        prowSize: 0.6,
        sprayArcs: 6,
        crestWidth: 1.36,
      },
      parts: {
        bambooProw: { off: true },
        waterCrest: { colors: ['#57c4e1', '#165989', '#dffbff'], size: 1.23 },
        droplets: { colors: ['#ffe8b3', '#75d5ee', '#e4faff'], size: 0.84 },
        riverMist: { colors: ['#e6faff', '#7ccbe7', '#fff5d9'], size: 2 },
        sprayGlints: { colors: ['#ffdc85', '#efa047', '#fff5ce'], size: 1.45 },
      },
    },
    waterwheelSpray: {
      about: 'Sunlit waterwheel spray arcs whipping upward in wide curling sheets with fine droplets, warm sun glints and no boat.',
      colors: ['#74e4ff', '#227fb5', '#ffe173'],
      speed: 1.02,
      glow: 0.98,
      params: {
        sprayCount: 52,
        sprayReach: 1.42,
        spraySpread: 1.02,
        dropletSize: 1.32,
        prowSize: 0.68,
        sprayArcs: 8,
        crestWidth: 0.85,
      },
      parts: {
        bambooProw: { off: true },
        waterCrest: { off: true },
        sprayArcs: { colors: ['#8ef0ff', '#329ed6', '#ffe378'], size: 1.25 },
        droplets: { size: 0.82 },
        riverMist: { size: 0.78 },
        sprayGlints: { colors: ['#ffe26a', '#f2a832', '#fff8d4'], size: 1.32 },
      },
    },
    windsweptSparklePlume: {
      about: 'A tall sunlit plume of sea spray leans on the wind and sparkles with bright golden glints over open water, with no boat.',
      colors: ['#d7f6ff', '#4fa9d0', '#ffe58a'],
      speed: 1.12,
      glow: 1.22,
      density: 1.3,
      wind: 6.5,
      params: {
        sprayCount: 66,
        sprayReach: 1.48,
        spraySpread: 0.72,
        dropletSize: 0.78,
        prowSize: 0.6,
        sprayArcs: 7,
        crestWidth: 0.62,
      },
      parts: {
        bambooProw: { off: true },
        waterCrest: { colors: ['#a8e8f8', '#3a86ad', '#e8f7ff'], size: 0.9 },
        sprayArcs: { colors: ['#d9f7ff', '#63c4e8', '#fff0b0'], size: 1.15 },
        droplets: { colors: ['#ffffff', '#8fdcf5', '#ffe9a3'], size: 0.72 },
        riverMist: { colors: ['#ffffff', '#cdefff', '#fff7dc'], size: 1.5 },
        sprayGlints: { colors: ['#ffd23f', '#fff0a0', '#ff9e1b'], size: 1.85 },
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
