import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { arrowHead, compassDial, starRays } from '../../shapes/ui-star-compass-arrow.ts';

type Param = 'orbitRadius' | 'arrowSize' | 'arrowSpan' | 'turns' | 'tilt' | 'starSize' | 'sparkCount' | 'dialWidth';

/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Seconds the collapse takes after stop(). */
const RELEASE = 0.55;
/** Fraction of the release where the standing parts are gone, so flat themes leave no ghost. */
const CLOSE_AT = 0.86;
/** Height of the star and of the centre of the orbit plane above the floor, in units. */
const H = 1.95;

/** Five-pointed star outline for the extruded solid: outer radius 1, one point straight up. */
function starOutline(inner: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < 10; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 1 : inner;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** One extruded five-pointed star with a bevel: the solid prop at the centre of the orbit. */
const STAR_SOLID: { kind: 'extrude'; outline: Vec2[]; depth: number; bevel: number } = {
  kind: 'extrude', outline: starOutline(0.46), depth: 0.42, bevel: 0.045,
};

/** One spark circling the star on its own tilted ring in space. */
type Mote = {
  r: number;
  tilt: number;
  phase: number;
  laps: number;
  dir: number;
  size: number;
  color: Role;
  tw: number;
};

/**
 * Shared builder for the normal and reduced-motion plays. `calm` holds the arrow, its tail, the guide ring
 * and the sparks still, so reduced motion still shows a star with a direction arrow circling it.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { orbitRadius, arrowSize, arrowSpan, tilt, starSize, sparkCount, dialWidth } = fx.p;
  const turns = calm ? 0 : Math.round(fx.p.turns);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = orbitRadius;
  const starS = starSize * k;
  const arrowS = arrowSize * k;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const phase = fx.rand.range(0, TAU);
  const baseTurn = fx.rand.range(0, TAU);
  // In the calm play the arrow rests on the upper right of the orbit, still pointing along the ring.
  const restAngle = 0.78;
  const theta = (u: number): number => (calm ? phase + restAngle : phase + TAU * turns * u);
  // A point on the tilted circular orbit around the star: x right, y up, z toward the viewer.
  const orbitAt = (ang: number): Vec3 => [R * Math.cos(ang), H + R * Math.sin(ang) * cosT, R * Math.sin(ang) * sinT];
  // Normal of the orbital plane, for the arrowhead card that lies in it.
  const planeFacing: Vec3 = [0, -sinT, cosT];
  // Every standing part collapses cleanly to nothing at CLOSE_AT of the release.
  const shut = keys([0, 1], [0.3, 1], [CLOSE_AT, 0], [1, 0]);
  const pulse = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * u);
  const trackW = 0.07 * dialWidth * k;
  const shaftW = arrowS * 0.3;

  // 1. Floor contact mark: a thin compass dial lying on the floor beneath the floating star.
  fx.shape(compassDial, {
    name: 'dial',
    space: 'ground',
    pos: [0, 0],
    size: starS * 1.5,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.4,
    p: { radius: 0.8, width: 0.024 * dialWidth, ticks: 8, pulse },
    close: { size: shut },
  });

  // 2. Faint orbit guide: a thin closed ring in the orbital plane that the arrow runs along.
  fx.ribbon({
    name: 'track',
    path: s => orbitAt(TAU * s),
    width: u => trackW * (0.84 + 0.16 * Math.cos(TAU * u)),
    taper: () => 1,
    color: 'secondary',
    glow: 0.35,
    segments: 56,
    close: { size: shut, alpha: shut },
  });

  // 3. Star halo: a soft glow behind the solid star in the soft styles only; flat styles keep the crisp shapes,
  //    since a smooth radial fade turns into a checkerboard of art pixels there.
  if (soft) {
    fx.shape(glow, {
      name: 'star',
      pos: [0, H, 0],
      size: starS * 1.95,
      color: 'secondary',
      color2: 'core',
      glow: 0.45,
      p: { radius: 1, power: 2.4 },
      close: { size: shut },
    });
  }

  // 4. Star rays: alternating long and short rays turning slowly around the star.
  fx.shape(starRays, {
    name: 'star',
    pos: [0, H, 0],
    size: starS * 1.62,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.55,
    p: {
      rays: 8, length: 0.82, inner: 0.2, width: 0.075, pulse, glow: 0.9,
      turn: u => baseTurn + (calm ? 0 : (TAU * 2 * u) / 8),
    },
    close: { size: shut },
  });

  // 5. The solid prop: a beveled five-pointed star floating above the floor dial, standing upright.
  fx.mesh({
    name: 'star',
    geometry: STAR_SOLID,
    size: starS,
    pos: [0, 0, H],
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.8,
    emissive: 0.58,
    fallback: 'none',
    close: { size: shut },
  });

  // 6. The direction arrow's tail: a curved ribbon sweeping along the orbit behind the arrowhead.
  fx.ribbon({
    name: 'arrow',
    path: (s, u) => orbitAt(theta(u) - arrowSpan * (1 - s)),
    width: shaftW,
    taper: s => s ** 0.7,
    color: ['secondary', 'accent'],
    glow: 0.5,
    segments: 44,
    close: { size: shut, alpha: shut },
  });

  // 7. The arrowhead: a bold solid dart lying in the orbital plane, pointing along its direction of travel.
  fx.shape(arrowHead, {
    name: 'arrow',
    pos: u => orbitAt(theta(u)),
    facing: planeFacing,
    size: arrowS * 1.39,
    rot: u => theta(u) + Math.PI / 2,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.55,
    p: { pulse, glow: 0.85 },
    close: { size: shut },
  });

  // 8. Sparks circling the star in space, each on its own tilted ring inside and around the orbit.
  fx.sim<Mote[]>({
    name: 'motes',
    facing: 'upright',
    init: rng => {
      const list: Mote[] = [];
      const n = Math.max(0, Math.round(sparkCount * fx.intensity));
      for (let i = 0; i < n; i += 1) {
        const colorRoll = rng.next();
        list.push({
          r: R * (0.5 + 0.62 * rng.range(0, 1)),
          tilt: tilt * (0.6 + 0.6 * rng.range(0, 1)) + 0.05,
          phase: rng.range(0, TAU),
          laps: rng.next() < 0.42 ? 1 : 2,
          dir: rng.next() < 0.5 ? 1 : -1,
          size: 0.032 + 0.056 * rng.range(0, 1),
          color: colorRoll < 0.4 ? 'core' : colorRoll < 0.75 ? 'accent' : 'primary',
          tw: rng.range(0, TAU),
        });
      }
      return list;
    },
    step: () => {},
    draw: (state, pen, t, io) => {
      const w = (TAU * t) / PERIOD;
      const out = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.36) : 1;
      if (out <= 0) return;
      for (const m of state) {
        const ang = m.phase + (calm ? 0 : m.dir * w * m.laps);
        const ct = Math.cos(m.tilt);
        const st = Math.sin(m.tilt);
        const tw = 0.62 + 0.38 * Math.sin(w * 2 + m.tw);
        pen.mark({
          x: m.r * Math.cos(ang),
          y: H + m.r * Math.sin(ang) * ct,
          z: m.r * Math.sin(ang) * st,
          size: m.size * k * (0.7 + 0.4 * tw) * out,
          sprite: 'mote',
          color: m.color,
          alpha: flat ? 1 : 0.55 + 0.45 * tw,
          glow: 0.9,
        });
      }
    },
  });

  fx.sound('shimmer', { loop: true, volume: 0.26, pitch: 1.2 });
  fx.sound('sparkle', { when: 'stop', volume: 0.42, pitch: 1.3 });
}

export default defineEffect({
  id: 'ui.star-compass-arrow',
  title: 'Star compass arrow',
  category: 'ui',
  use: 'Mark a direction or a goal on the field: a bright star floats over a compass dial while a glowing direction arrow circles the star. Play it on the marker point.',
  find: {
    en: ['direction arrow circling a star', 'arrow circling a star', 'orbiting direction arrow', 'star compass arrow', 'guiding star arrow', 'star with circling arrow', 'waypoint direction star', 'compass star pointer'],
    zh: ['环绕星星的方向箭头', '绕星方向箭头', '星形指南箭头', '指向星星的箭头', '星形路标', '罗盘星箭头'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 2.35,
  extentMax: 2.6,
  center: [0, 1.33],
  elemental: true,
  kind: 'orbit',
  objects: ['star'],
  params: {
    orbitRadius: { default: 1.44, min: 1.0, max: 1.8, about: 'Radius of the direction arrow circular path around the star, in units.' },
    arrowSize: { default: 0.54, min: 0.36, max: 0.72, about: 'Size of the arrowhead and the thickness of its tail.' },
    arrowSpan: { default: 1.35, min: 0.6, max: 2.0, about: 'How far the curved glowing tail sweeps behind the arrowhead, in radians.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole laps the arrow and its sparks make around the star each cycle; rounded to a whole number so the loop closes.' },
    tilt: { default: 0.44, min: 0.22, max: 0.72, about: 'Tilt of the orbital plane: a low value views it nearly face on, a high value shows a deeper ellipse from the side.' },
    starSize: { default: 0.78, min: 0.54, max: 0.96, about: 'Outer radius of the central star in units.' },
    sparkCount: { default: 20, min: 0, max: 36, about: 'Glowing sparks circling the star in space around the orbit; 0 for none.' },
    dialWidth: { default: 1, min: 0.5, max: 1.7, about: 'Thickness of the floor compass dial and the orbit guide line relative to the usual line.' },
  },
  variants: {
    crimsonCompass: {
      about: 'A hot crimson compass with a larger arrow sweeping twice around a bigger star and denser sparks.',
      colors: ['#ff3d5a', '#8a1030', '#ffd166', '#fff1f2'],
      params: { turns: 2, arrowSize: 0.64, orbitRadius: 1.56, sparkCount: 30 },
    },
    duskGuide: {
      about: 'A violet dusk guide with a wide orbit viewed from higher above, slower and beautifully sparkled.',
      colors: ['#9b8cff', '#3a2a86', '#ffca6b', '#f3eeff'],
      speed: 0.8,
      params: { tilt: 0.68, orbitRadius: 1.7, starSize: 0.9, sparkCount: 28 },
    },
    compactMarker: {
      about: 'A compact marker for small scenes: a smaller star and orbit with a short tail and few sparks.',
      scale: 0.72,
      params: { orbitRadius: 1.05, arrowSize: 0.42, arrowSpan: 0.8, starSize: 0.6, sparkCount: 10 },
    },
    slowOrbit: {
      about: 'A calm slow swing with a long sweeping tail and sparse sparks.',
      speed: 0.55,
      params: { arrowSpan: 1.9, sparkCount: 9, tilt: 0.34 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
