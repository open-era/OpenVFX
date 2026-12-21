import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { dropRipple, larva, splashSpray } from '../../shapes/larva-dart.ts';

type Params = 'larvae' | 'impacts' | 'scatter' | 'rippleSize' | 'rippleWidth' | 'splashSize' | 'larvaSize' | 'flee' | 'startle' | 'wiggle';

/** Three seconds: a whole number of drawings at 12 and at 15 a second. */
const PERIOD = 3;
/** Ripple and splash lives divide the period, so every ring and crown repeats in step with the loop. */
const RIPPLE_LIFE = 1.5;
const SPLASH_LIFE = 0.6;
/** Seconds a larva takes to lunge away and drift back to its resting spot at default pace. */
const DART_LIFE = 1.15;
/** Seconds of the dart's opening lunge before it starts to ease back. */
const DART_RISE = 0.15;

interface Impact {
  /** Seconds into the period when the drop hits. */
  t: number;
  x: number;
  y: number;
  /** Seeded turn of the ripple's wobble and the splash crown's lobes. */
  phase: number;
  /** Seeded size share of this impact's rings and crown. */
  strong: number;
}

interface Reaction {
  /** Seconds into the period of the drop that startled the larva. */
  t: number;
  /** Displacement vector at the peak of the dart, in units. */
  dx: number;
  dy: number;
  /** Seconds after the drop before the larva lunges. */
  delay: number;
}

interface Spot {
  /** Larva's resting spot, in units. */
  x: number;
  y: number;
  /** Slow meander around the resting spot. */
  ax1: number;
  ax2: number;
  ay1: number;
  ay2: number;
  px1: number;
  px2: number;
  py1: number;
  py2: number;
  /** Seeded turn of its wriggle wave and slow curl. */
  phase: number;
  curlPhase: number;
  /** Reactions to the drops that land within its startle radius. */
  reactions: Reaction[];
}

/** 0 at tau 0, quickly to 1, then smoothly back to 0 at tau = life. Never negative. */
function pulse(tau: number, life: number, rise: number): number {
  if (tau <= 0 || tau >= life) return 0;
  if (tau < rise) return ease.outCubic(tau / rise);
  return 1 - ease.inOut((tau - rise) / (life - rise));
}

/** How hard the larva is writhing at a moment of a dart: 0 when still, 1 at the lunge, easing out. */
function drive(tau: number, life: number): number {
  if (tau <= 0 || tau >= life) return 0;
  const attack = Math.min(1, tau / 0.03);
  return attack * Math.exp(-tau / 0.36) * 1.7 * (1 - ease.inOut(tau / life));
}

/** Shared builder: `calm` is the reduced-motion version, slower and gentler, with fewer drops and larvae. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { larvae, impacts, scatter, rippleSize, rippleWidth, splashSize, larvaSize, flee, startle, wiggle } =
    fx.p as Record<Params, number>;
  const drops = Math.max(1, Math.round(calm ? impacts * 0.5 : impacts));
  const bugs = Math.max(3, Math.round(calm ? larvae * 0.66 : larvae));
  const spin = fx.rand.angle();
  const golden = 2.39996323;
  const dartLife = calm ? 1.5 : DART_LIFE;
  const dartRise = calm ? 0.34 : DART_RISE;
  const fleeScale = calm ? 0.45 : 1;

  // ---- the raindrop impacts: spread across the period and the pond patch
  const dropsIn: Impact[] = [];
  for (let i = 0; i < drops; i += 1) {
    const frac = (i + 0.12 + 0.42 * fx.rand.next()) / drops;
    const a = spin + i * golden + fx.rand.range(-0.45, 0.45);
    const r = scatter * (0.18 + 0.78 * Math.sqrt(fx.rand.next()));
    dropsIn.push({
      t: frac * PERIOD,
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      phase: fx.rand.next(),
      strong: fx.rand.range(0.86, 1.14),
    });
  }

  // ---- the larvae: resting spots, meander, and which drops startle each one
  const spots: Spot[] = [];
  for (let i = 0; i < bugs; i += 1) {
    const a = spin + i * golden + fx.rand.range(-0.5, 0.5);
    const r = scatter * (0.12 + 0.84 * Math.sqrt(fx.rand.next()));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const turn = fx.rand.range(-0.6, 0.6);
    const boost = fx.rand.range(0.78, 1.16);
    const reactions: Reaction[] = [];
    for (const d of dropsIn) {
      const ox = x - d.x;
      const oy = y - d.y;
      const dist = Math.hypot(ox, oy);
      if (dist < startle) {
        const prox = 1 - dist / startle;
        const away = dist > 1e-3 ? Math.atan2(oy, ox) : fx.rand.angle();
        const angle = away + turn * (0.35 + 0.65 * prox);
        const reach = flee * boost * (0.38 + 0.62 * prox) * d.strong * fleeScale;
        reactions.push({ t: d.t, dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach, delay: fx.rand.range(0, 0.05) });
      }
    }
    spots.push({
      x,
      y,
      ax1: fx.rand.range(0.022, 0.056),
      ax2: fx.rand.range(0.010, 0.026),
      ay1: fx.rand.range(0.022, 0.056),
      ay2: fx.rand.range(0.010, 0.026),
      px1: fx.rand.angle(),
      px2: fx.rand.angle(),
      py1: fx.rand.angle(),
      py2: fx.rand.angle(),
      phase: fx.rand.next(),
      curlPhase: fx.rand.angle(),
      reactions,
    });
  }

  /** The larva's place at u (0..1 through the loop) and how hard it is darting then. Periodic in the loop. */
  const placeAt = (spot: Spot, u: number): { x: number; y: number; drive: number } => {
    const t = u * PERIOD;
    let x = spot.x + spot.ax1 * Math.sin(TAU * u + spot.px1) + spot.ax2 * Math.sin(TAU * 2 * u + spot.px2);
    let y = spot.y + spot.ay1 * Math.cos(TAU * u + spot.py1) + spot.ay2 * Math.cos(TAU * 2 * u + spot.py2);
    let driveNow = 0;
    let dartX = 0;
    let dartY = 0;
    for (const r of spot.reactions) {
      const raw = t - r.t - r.delay;
      const tau = ((raw % PERIOD) + PERIOD) % PERIOD;
      if (tau < dartLife) {
        const p = pulse(tau, dartLife, dartRise);
        dartX += r.dx * p;
        dartY += r.dy * p;
        driveNow = Math.max(driveNow, drive(tau, dartLife));
      }
    }
    // Overlapping drops push a larva at once; keep the total dart within its flee reach.
    const reach = Math.hypot(dartX, dartY);
    const cap = flee * 1.28 * fleeScale;
    if (reach > cap && reach > 1e-6) {
      dartX *= cap / reach;
      dartY *= cap / reach;
    }
    x += dartX;
    y += dartY;
    return { x, y, drive: driveNow };
  };

  /** Wriggle drive alone, for the shape's curves. */
  const driveAt = (spot: Spot, u: number): number => {
    const t = u * PERIOD;
    let driveNow = 0;
    for (const r of spot.reactions) {
      const raw = t - r.t - r.delay;
      const tau = ((raw % PERIOD) + PERIOD) % PERIOD;
      if (tau < dartLife) driveNow = Math.max(driveNow, drive(tau, dartLife));
    }
    return driveNow;
  };

  // ---- the larvae themselves: one wriggling shape each, head along its motion
  for (const spot of spots) {
    const sizeScale = fx.rand.range(0.84, 1.14) * (calm ? 1.06 : 1);
    // Each larva rides the pond surface at its own height in the surface film; the slow bob closes with the loop
    // and a startled dart lifts it a touch. Each body leans a little off the surface toward the viewer so its back
    // reads clearly in the spatial view.
    const swim = 0.05 + 0.19 * (((spot.phase * 0.6180339887 + spot.curlPhase * 0.37) % 1 + 1) % 1);
    const lean = 0.22 + 0.30 * (((spot.curlPhase * 0.6180339887 + spot.phase * 0.53) % 1 + 1) % 1);
    const face: Vec3 = [0, -lean, 1];
    const pos = (u: number): Vec3 => {
      const p = placeAt(spot, u);
      return [p.x, p.y, swim + 0.016 * Math.sin(TAU * u + spot.phase * TAU) + 0.06 * p.drive * (calm ? 0.5 : 1)];
    };
    const rot = (u: number): number => {
      const a = placeAt(spot, u);
      const b = placeAt(spot, u + 0.02);
      return Math.atan2(b.y - a.y, b.x - a.x);
    };
    fx.shape(larva, {
      name: 'larvae',
      dur: PERIOD,
      size: larvaSize * sizeScale,
      pos,
      space: 'ground',
      facing: face,
      rot,
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow: 0.35,
      p: {
        wave: (u: number) => Math.min(0.95, wiggle * (calm ? 0.30 : 0.38) + wiggle * 0.22 * driveAt(spot, u) * (calm ? 0.45 : 1)),
        flick: (u: number) => Math.min(0.95, driveAt(spot, u) * (0.55 + 0.45 * wiggle) * (calm ? 0.4 : 1)),
        curl: (u: number) => 0.32 + 0.20 * Math.sin(TAU * u + spot.curlPhase) - 0.10 * driveAt(spot, u),
        beats: 2,
        fast: 8,
        phase: spot.phase,
        bloom: 1,
      },
    });
  }

  // ---- each impact: a splash crown that pops and a pair of ripple rings that spread and settle
  for (const d of dropsIn) {
    fx.shape(dropRipple, {
      name: 'ripples',
      at: d.t,
      dur: RIPPLE_LIFE,
      size: rippleSize * d.strong,
      pos: [d.x, d.y],
      space: 'ground',
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      alpha: keys([0, 0], [0.06, 1], [0.5, 0.92], [1, 0]),
      glow: 0.45,
      p: {
        radius: ramp(0.08, 0.78, ease.outCubic),
        width: ramp(rippleWidth * 1.4, rippleWidth * 0.5),
        echo: ramp(0.95, 0.22),
        wobble: 0.035,
        phase: d.phase,
        bloom: 1,
      },
    });
    fx.shape(splashSpray, {
      name: 'splash',
      at: d.t,
      dur: SPLASH_LIFE,
      size: splashSize * d.strong * (calm ? 0.85 : 1),
      // The droplets arc up off the pond and fall back to the surface as the crown fades.
      pos: (u: number): Vec3 => {
        const arc = Math.max(0, Math.min(1, u / 0.72));
        return [d.x, d.y, 0.04 + 1.04 * arc * (1 - arc)];
      },
      space: 'ground',
      facing: [0, -0.28, 1],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      alpha: keys([0, 0], [0.06, 1], [0.30, 0.88], [0.72, 0], [1, 0]),
      glow: 0.7,
      p: {
        radius: ramp(0.30, 0.80, ease.outCubic),
        drops: ramp(0.34, 0.11),
        fly: ramp(0.10, 1),
        core: keys([0, 0.46], [0.18, 0.30], [0.5, 0]),
        phase: d.phase,
        bloom: 1,
      },
    });
  }

  fx.sound('rain', { loop: true, volume: 0.36 });
}

export default defineEffect({
  id: 'water.larva-dart',
  title: 'Mosquito larvae dart from raindrops',
  category: 'water',
  use: 'Play over a puddle or pond surface where raindrops strike the water and submerged mosquito larvae wriggle and dart away from each drop.',
  find: {
    en: [
      'mosquito larvae dart from raindrops',
      'mosquito larvae',
      'wrigglers in a puddle',
      'larvae darting from raindrops',
      'rain hitting pond water',
      'submerged larvae scatter',
      'wrigglers fleeing rain',
    ],
    zh: ['蚊幼虫躲避雨滴', '雨打水面 蚊子幼虫逃散', '蚊子幼虫', '水洼里的孑孓', '雨滴溅落 幼虫'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0,
  extent: 2.55,
  extentMax: 3.8,
  kind: 'flock',
  objects: [],
  elemental: true,
  params: {
    larvae: { default: 6, min: 3, max: 8, about: 'How many mosquito larvae wriggle under the surface.' },
    impacts: { default: 3, min: 1, max: 4, about: 'Raindrop impacts per loop.' },
    scatter: { default: 1.35, min: 0.7, max: 1.8, about: 'Radius of the pond patch over which larvae and impacts are spread.' },
    rippleSize: { default: 1, min: 0.6, max: 1.45, about: 'How far each ripple ring spreads from its impact, in units.' },
    rippleWidth: { default: 0.115, min: 0.06, max: 0.18, about: 'Thickness of each ripple crest.' },
    splashSize: { default: 0.48, min: 0.3, max: 0.7, about: 'Size of the burst of flung droplets at each impact.' },
    larvaSize: { default: 0.42, min: 0.24, max: 0.54, about: 'Body length of each larva.' },
    flee: { default: 0.55, min: 0.25, max: 0.95, about: 'How far a startled larva darts away from an impact.' },
    startle: { default: 1.45, min: 0.7, max: 2.5, about: 'Radius within which a drop startles a larva; distant larvae keep wriggling undisturbed.' },
    wiggle: { default: 1, min: 0.35, max: 1.8, about: 'How strongly the larvae wriggle and flick their tails.' },
  },
  variants: {
    monsoon: {
      about: 'A downpour pounds a small puddle: more drops, wide bright rings and larvae that flee further.',
      colors: ['#2fb8ff', '#135d8a', '#b8f4ff', '#ffffff'],
      speed: 1.12,
      params: { impacts: 4, rippleSize: 1.28, rippleWidth: 0.12, splashSize: 0.58, flee: 0.8, startle: 2.2, larvae: 8 },
    },
    calmPool: {
      about: 'A quiet pond in a light shower: one slow wide ring and only a few lazy larvae drifting away.',
      colors: ['#1fa885', '#0c4f45', '#8ff0d0', '#ffffff'],
      speed: 0.72,
      params: { impacts: 1, rippleSize: 1.25, rippleWidth: 0.1, splashSize: 0.46, larvaSize: 0.36, flee: 0.34, startle: 0.9, larvae: 5, wiggle: 0.6 },
    },
    hatch: {
      about: 'A dense hatch of tiny larvae boils through a shallow puddle, each drop scattering a crowd of them.',
      colors: ['#a8e63a', '#3f6a1b', '#f4ffb0', '#ffffff'],
      params: { larvae: 8, larvaSize: 0.25, wiggle: 1.6, flee: 0.62, startle: 2, impacts: 2, rippleSize: 0.9, splashSize: 0.4 },
    },
    toxic: {
      about: 'A sickly green drain with bright acid rings and quick, jumpy larvae that scatter at every drip.',
      colors: ['#8dff3a', '#2e7d32', '#e4ff6b', '#f6ffd6'],
      params: { impacts: 3, rippleSize: 1.15, rippleWidth: 0.13, splashSize: 0.54, larvaSize: 0.36, flee: 0.72, startle: 1.8, wiggle: 1.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
