import { clamp01, defineEffect, ease, fade, keys, Rng, TAU } from '../../core/index.ts';
import type { Fx, Particle, Pen, Rgb, Role, SimIo } from '../../core/index.ts';

type Params = 'density' | 'wind' | 'area' | 'height' | 'flakeSize' | 'sway' | 'far' | 'crystals';

/** Three seconds: a whole number of drawings in toon (45 at 15 fps) and pixel (36 at 12 fps), so loops never stutter. */
const PERIOD = 3;
/** Seconds the snowfall takes to settle and clear after stop(). */
const RELEASE = 1.1;
/** Gentle fade-in seconds when the snowfall starts. */
const ATTACK = 0.45;
/** Default half-height in units: flakes enter at +top and melt out at -top. */
const TOP = 3.5;
/** Gentle air drag so flakes hold a slow terminal fall speed that scales cleanly with Styling.gravity. */
const DRAG = 3;
/** Cap on total particles in flight so a full-screen storm stays well within budget even at intensity 3. */
const MOST = 900;

/** Pick the coolest (bluest) accent/primary role from the active palette without branching on theme ids. */
function coolestRole(rgb: Readonly<Record<Role, Rgb>>): Role {
  const candidates: readonly Role[] = ['primary', 'accent', 'secondary'];
  let best: Role = 'accent';
  let bestScore = -Infinity;
  for (const role of candidates) {
    const c = rgb[role];
    const score = c[2] - 0.5 * (c[0] + c[1]);
    if (score > bestScore) {
      bestScore = score;
      best = role;
    }
  }
  return best;
}

interface Crystal {
  x0: number;
  phase: number;
  speed: number;
  size: number;
  amp: number;
  freq: number;
  rot0: number;
  spin: number;
  rand: number;
  bright: boolean;
}

function snowfall(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.area / 2;
  const top = Math.max(fx.p.height / 2, fx.p.area * (9 / 32));
  // Taller areas fall proportionally faster so flakes still cross from top to floor within lives that divide PERIOD.
  const pace = top / TOP;
  const up = fx.look.gravity < 0 ? -1 : 1;
  const pull = Math.abs(fx.look.gravity);
  const wind = fx.p.wind;
  const dir = Math.atan2(-up, wind);
  const stretch = Math.hypot(1, wind);
  const drift = wind * 2 * top;
  const spawnW = fx.p.area + Math.abs(drift);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const flakeSize = fx.p.flakeSize;
  const sway = fx.p.sway * (calm ? 0.22 : 1);

  // Soft-edge themes draw 'mote' as a radial glow whose visible core is narrower than a flat disc;
  // boost soft flake radius so neon snow reads with the same rich winter presence as toon and pixel.
  const softMote = 1 + 1.15 * fx.look.edge;
  const softStar = 1 + 0.5 * fx.look.edge;

  const cool = coolestRole(fx.look.rgb);
  const onLight = fx.look.backdrop === 'light';

  // Particle budget scaling across near flakes, far depth, and crystals.
  const farFactor = calm ? 0 : fx.p.far;
  const crystalFactor = fx.p.crystals * (calm ? 0.55 : 1);
  const nearPerUnit = 4.6;
  const farPerUnit = 5.4;
  const rawNear = nearPerUnit * spawnW * pace * 1.5;
  const rawFar = farPerUnit * farFactor * spawnW * pace * 3;
  const rawTotal = (rawNear + rawFar) * fx.p.density * fx.intensity;
  const k = fx.p.density * fx.intensity * Math.min(1, MOST / Math.max(1e-6, rawTotal));

  // Soft edge margins so snow drifts smoothly in at the top, feathers out at the sides, and melts at the floor line.
  const side = Math.min(1.8, half * 0.48);
  const topBand = Math.min(1.5, top * 0.42);
  const floorBand = Math.min(1.15, top * 0.34);

  const clipEdge = (p: Particle): void => {
    const y = up * p.y;
    const fromTop = ease.smooth(clamp01((top + 0.45 - y) / topBand));
    const fromFloor = ease.smooth(clamp01((y + top) / floorBand));
    const fromSide = ease.smooth(clamp01((half - Math.abs(p.x)) / side));
    const vis = fromTop * fromFloor * fromSide;
    if (flat) {
      // Flat themes have no see-through paint: clip edges by shrinking cleanly to zero instead of alpha-fading.
      if (vis < 0.16) {
        p.size = 0;
        p.alpha = 0;
      } else {
        p.size *= vis;
      }
    } else {
      p.alpha *= vis;
    }
  };

  // On stop: no new flakes appear and existing flakes settle out cleanly well before the release ends.
  const closeFlakes = flat
    ? { size: keys([0, 1], [0.42, 0.72], [0.68, 0]) }
    : { alpha: keys([0, 1], [0.45, 0.9], [0.95, 0]) };

  const snowDepth = Math.min(10, fx.p.area * 0.55);
  // ---- 1. farFlakes: smaller, slower, dimmer background depth layer (life 3 s divides 3 s period).
  if (farFactor > 0) {
    const farFall: readonly [number, number] = [2.1 * stretch * pace, 2.7 * stretch * pace];
    const farSpeed = (farFall[0] + farFall[1]) * 0.5;
    const farColor: readonly Role[] = fx.recoloured('farFlakes')
      ? ['secondary', 'secondary']
      : [cool, 'light'];
    const farSzMin = (pixel ? 0.045 : 0.058) * flakeSize * softMote;
    const farSzMax = (pixel ? 0.072 : 0.095) * flakeSize * softMote;
    fx.sprites({
      name: 'farFlakes',
      sprite: 'mote',
      rate: farPerUnit * farFactor * spawnW * pace * k,
      life: PERIOD,
      from: { shape: 'box', w: spawnW, h: 0.7, at: [-drift / 2, up * (top + 0.4)] },
      depth: snowDepth,
      depthOffset: -snowDepth * 0.28,
      dir,
      spread: 0.1,
      speed: farFall,
      drag: DRAG,
      gravity: [Math.cos(dir) * farSpeed * DRAG * up, Math.sin(dir) * farSpeed * DRAG * up],
      size: [farSzMin, farSzMax],
      wobble: { amp: 0.28 * sway, freq: 0.52 },
      rot: [0, TAU],
      spin: [-0.9, 0.9],
      color: farColor,
      alpha: flat ? 1 : onLight ? 0.68 : 0.62,
      alphaOver: 1,
      glow: soft ? 0.5 : 0,
      each: clipEdge,
      close: closeFlakes,
    });
  }

  // ---- 2. flakes: main near-depth flakes of mixed sizes, larger, faster, brighter and gently swaying (life 1.5 s).
  const nearFall: readonly [number, number] = [3.9 * stretch * pace, 4.9 * stretch * pace];
  const nearSpeed = (nearFall[0] + nearFall[1]) * 0.5;
  const nearColor: readonly Role[] = fx.recoloured('flakes')
    ? ['primary', 'primary', 'accent']
    : onLight
      ? [cool, 'light']
      : ['core', 'light'];
  fx.sprites({
    name: 'flakes',
    sprite: 'mote',
    rate: nearPerUnit * spawnW * pace * k,
    life: PERIOD / 2,
    from: { shape: 'box', w: spawnW, h: 0.7, at: [-drift / 2, up * (top + 0.4)] },
    depth: snowDepth,
    depthOffset: p => (p.r[2] - 0.5) * snowDepth * 0.4,
    dir,
    spread: 0.14,
    speed: nearFall,
    drag: DRAG,
    gravity: [Math.cos(dir) * nearSpeed * DRAG * up, Math.sin(dir) * nearSpeed * DRAG * up],
    size: [0.105 * flakeSize * softMote, 0.19 * flakeSize * softMote],
    wobble: { amp: 0.48 * sway, freq: 0.78 },
    rot: [0, TAU],
    spin: calm ? [-0.4, 0.4] : [-1.8, 1.8],
    color: nearColor,
    alpha: flat ? 1 : 0.95,
    alphaOver: 1,
    glow: soft ? 0.75 : 0,
    each: clipEdge,
    close: closeFlakes,
  });

  // ---- 3. crystals: turning star-shaped snowflake crystals drifting down in a seamless 1.5 s cycle.
  // Implemented as a deterministic periodic sim so each crystal sways on its own sine rhythm, turns,
  // reacts to gravity, wind and floor, and lets the core map 3-colour lists onto primary/secondary/accent.
  if (crystalFactor > 0) {
    const crystalLife = PERIOD / 2;
    const crystalCount = Math.max(
      4,
      Math.min(88, Math.round(4.4 * fx.p.area * crystalFactor * fx.p.density * Math.sqrt(fx.intensity))),
    );
    const seed = fx.rand.int(0x7fffffff);
    const rng = new Rng(seed);
    const crystals: Crystal[] = [];
    for (let i = 0; i < crystalCount; i += 1) {
      crystals.push({
        x0: rng.range(-spawnW * 0.5, spawnW * 0.5) - drift * 0.5,
        phase: (i / crystalCount) * crystalLife + rng.range(0, crystalLife / crystalCount),
        speed: rng.range(3.2, 4.4) * pace,
        size: rng.range(0.15, 0.25) * flakeSize * softStar,
        amp: rng.range(0.32, 0.62) * sway,
        freq: rng.range(1.6, 2.8),
        rot0: rng.angle(),
        spin: calm ? rng.range(-0.35, 0.35) : rng.range(-2.2, 2.2),
        rand: rng.next(),
        bright: i % 2 === 0,
      });
    }
    const crystalRecol = fx.recoloured('crystals');
    const simScale = 1 / Math.sqrt(chunk);
    const drawCrystals = (_s: null, pen: Pen, t: number, io: SimIo): void => {
      const attackEnv = ease.out(clamp01(t / ATTACK));
      const stopT = io.stopped ? t - io.sinceStop : Infinity;
      const releaseScale = io.stopped
        ? flat
          ? keys([0, 1], [0.42, 0.72], [0.68, 0])(clamp01(io.sinceStop / RELEASE))
          : keys([0, 1], [0.45, 0.9], [0.95, 0])(clamp01(io.sinceStop / RELEASE))
        : 1;
      const env = attackEnv * releaseScale;
      if (env > 0.02) {
        const active = Math.max(1, Math.round(crystals.length * io.density));
        const gMul = io.gravity;
        const gUp = gMul < 0 ? -1 : 1;
        const gAbs = Math.abs(gMul);
        const effSpeed = 0.25 + 0.75 * gAbs;
        const floor = io.floor;
        for (let i = 0; i < active; i += 1) {
          const c = crystals[i]!;
          const shifted = t + c.phase;
          const cycle = Math.floor(shifted / crystalLife);
          const birth = cycle * crystalLife - c.phase;
          if (birth <= stopT) {
            const age = shifted - cycle * crystalLife;
            const swayX = Math.sin(age * c.freq + c.rot0) * c.amp;
            const x = c.x0 + (wind * c.speed * effSpeed + io.wind * 0.22) * age + swayX;
            let y = gUp * (top + 0.4 - c.speed * effSpeed * age);
            let floorVis = 1;
            if (floor && y < floor.y) {
              const over = floor.y - y;
              y = floor.y;
              floorVis = clamp01(1 - over / 0.65);
            }
            const ySigned = gUp * y;
            const fromTop = ease.smooth(clamp01((top + 0.45 - ySigned) / topBand));
            const fromFloor = ease.smooth(clamp01((ySigned + top) / floorBand));
            const fromSide = ease.smooth(clamp01((half - Math.abs(x)) / side));
            const vis = fromTop * fromFloor * fromSide * floorVis;
            if (vis > (flat ? 0.16 : 0.01)) {
              const sz = c.size * simScale * (flat ? vis * env : 1);
              const al = flat ? 1 : 0.92 * vis * env;
              const col: Role = crystalRecol
                ? 'accent'
                : onLight
                  ? (c.bright ? cool : 'light')
                  : (c.bright ? 'core' : cool);
              if (sz > (flat ? 0.02 : 0.005) && al > 0.004) {
                pen.mark({
                  x,
                  y,
                  size: sz,
                  rot: c.rot0 + c.spin * age,
                  sprite: 'flare',
                  color: col,
                  alpha: al,
                  glow: soft ? 0.85 : 0,
                  rand: c.rand,
                });
              }
            }
          }
        }
      }
    };
    fx.sim<null>({ name: 'crystals', init: () => null, step: () => {}, draw: drawCrystals });
  }

  // ---- 4. settle: low-drifting snow wisps gently melting out near the floor line (life 0.75 s divides 3 s period).
  const settleRate = 2.4 * fx.p.area * k * (0.35 + 0.65 * Math.min(1.5, pull));
  const settleColor: readonly Role[] = fx.recoloured('settle')
    ? ['accent', 'accent']
    : onLight
      ? ['light', cool]
      : ['core', cool];
  const floorOrigin = { shape: 'box' as const, w: Math.max(0.5, fx.p.area - side * 1.4), h: 1.15, at: [0, up * (-top + 0.58)] as const };
  if (settleRate > 0) {
    fx.sprites({
      name: 'settle',
      sprite: 'mote',
      rate: settleRate,
      life: PERIOD / 4,
      from: floorOrigin,
      depth: snowDepth,
      depthOffset: p => (p.r[2] - 0.5) * snowDepth * 0.4,
      dir: wind >= 0 ? -0.25 : Math.PI + 0.25,
      spread: 0.7,
      speed: [0.25, 0.7 * (0.5 + Math.abs(wind))],
      drag: 2.2,
      size: [0.065 * flakeSize * softMote, 0.115 * flakeSize * softMote],
      sizeOver: keys([0, 0.2], [0.28, 1], [1, 0]),
      aspect: pixel ? 1 : 1.3,
      rot: 0,
      color: settleColor,
      alpha: flat ? 1 : 0.55,
      alphaOver: flat ? 1 : fade(0.2, 0.55),
      glow: soft ? 0.55 : 0,
      close: flat ? { size: keys([0, 1], [0.55, 0]) } : { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // Soft hushed winter breeze sound, looping until stopped.
  fx.sound('whoosh', { loop: true, pitch: 0.72, volume: Math.min(0.45, 0.2 + 0.12 * fx.p.density) });
}

export default defineEffect({
  id: 'weather.snow',
  title: 'Snowfall',
  category: 'weather',
  kind: 'motes',
  objects: [],
  use: 'Gentle snow is falling over part of the scene or the whole view: play it centred on the area and stop it when the snow ends.',
  find: {
    en: ['snow', 'snowfall', 'snowing', 'snowflakes', 'winter', 'flurry', 'frost', 'weather', 'drifting snow'],
    zh: ['下雪', '降雪', '雪花', '飘雪', '冬天', '小雪', '天气'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 6.2,
  extentMax: 13.4,
  params: {
    density: { default: 1, min: 0.25, max: 2.5, about: 'How heavily it snows: 0.25 is a light flurry, 1 steady snowfall, 2.5 thick snow.' },
    wind: { default: 0.22, min: -0.9, max: 0.9, about: 'Sideways slant of the fall in horizontal units per unit of drop; negative blows left.' },
    area: { default: 11, min: 3, max: 24, about: 'Width of the snowfall in units; 24 covers a whole 24 by 13.5 unit view.' },
    height: { default: 7, min: 3.5, max: 13.5, about: 'Height of the snowfall in units from entry to the floor line.' },
    flakeSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of the falling snowflakes; 1 is standard, 1.8 large fluffy flakes.' },
    sway: { default: 1, min: 0.15, max: 2.2, about: 'How wide flakes sway side to side as they drift down; 0.15 falls nearly straight.' },
    far: { default: 1, min: 0, max: 2, about: 'Amount of smaller, slower background flakes for depth; 0 for none.' },
    crystals: { default: 1, min: 0, max: 2.2, about: 'Amount of turning star-shaped crystal flakes catching the light; 0 for none.' },
  },
  variants: {
    flurry: {
      about: 'A gentle light flurry: sparse flakes drifting in wide arcs on a quiet breeze.',
      params: { density: 0.55, wind: 0.1, flakeSize: 1.05, sway: 1.6, crystals: 0.5 },
    },
    heavy: {
      about: 'Thick winter snowfall: dense, large fluffy flakes and sparkling crystals slanting in a brisk wind.',
      params: { density: 2.2, wind: 0.55, flakeSize: 1.45, far: 1.6, crystals: 1.8 },
      volume: 1.3,
    },
    blossoms: {
      about: 'Drifting spring petals: pink and deep rose petals swaying widely on a warm breeze.',
      colors: ['#ed527e', '#ac285e', '#ff9bb9'],
      shapes: { mote: 'petal', flare: 'petal' },
      params: { sway: 1.8, wind: 0.45, flakeSize: 1.5 },
    },
    ash: {
      about: 'Smoldering volcanic ash and glowing ember flecks drifting slowly through hazy air.',
      colors: ['#c8c2be', '#6e625c', '#ff7b29'],
      params: { density: 1.3, sway: 1.3, crystals: 1.5, wind: 0.35 },
      glow: 1.3,
    },
    fullScreen: {
      about: 'Snowfall across the entire 24 by 13.5 unit screen: play it centred on the view.',
      params: { area: 24, height: 13.5 },
    },
    greyGust: {
      about: 'Windblown snowfall whose flakes start white and slowly turn ash-grey as the gust carries them along.',
      colors: [{ at: 0, color: '#ffffff' }, { at: 0.35, color: '#e6e9ec' }, { at: 1, color: '#6c7278' }],
      params: { wind: 0.85, sway: 0.55, density: 1.15, crystals: 0.7 },
      glow: 0.55,
    },
  },
  source: 'snow/light-flurry',
  build(fx) {
    snowfall(fx, false);
  },
  reduced(fx) {
    snowfall(fx, true);
  },
});
