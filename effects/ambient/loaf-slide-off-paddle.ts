import { clamp01, defineEffect, ease, fade, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { crustLoaf, loafShadow, woodenPeel } from '../../shapes/baker-peel.ts';

const smooth01 = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

export default defineEffect({
  id: 'ambient.loaf-slide-off-paddle',
  title: 'Loaf sliding off a wooden paddle',
  category: 'ambient',
  use: 'Play at a bakery counter when a baker tips a wooden peel: the loaf slips off the blade, tips over the lip and lands in a puff of flour.',
  find: {
    en: ['loaf slides off wooden paddle', 'bread slipping off baker peel', 'loaf drops off a paddle', 'tip a wooden peel and drop the loaf', 'bread tumbles off board'],
    zh: ['面包从木铲滑落', '面包滑下木板', '面包掉落木铲', '烘焙木铲滑落', '面包从木板掉落'],
  },
  events: ['item.drop', 'land'],
  timing: 'once',
  duration: 2.0,
  extent: 3.1,
  center: [0.65, -1.55],
  extentMax: 3.95,
  kind: 'debris',
  objects: ['paddle', 'loaf'],
  params: {
    slide: { default: 1.15, min: 0.55, max: 1.25, about: 'How far along the blade the loaf slides before it tips off the lip.' },
    tilt: { default: 0.26, min: 0.1, max: 0.42, about: 'How far the paddle tips down toward its lip, in radians.' },
    size: { default: 0.64, min: 0.44, max: 0.86, about: 'Half length of the loaf.' },
    drop: { default: 0.95, min: 0.45, max: 1.45, about: 'How far the loaf falls below the paddle lip.' },
    tip: { default: 0.6, min: 0.15, max: 1.3, about: 'How far the loaf tips forward as it falls off the lip, in radians.' },
    bounce: { default: 0.35, min: 0, max: 0.65, about: 'How high the loaf bounces on landing as a share of the drop; 0 for no bounce.' },
    crumbs: { default: 14, min: 4, max: 28, about: 'Number of crumbs shed during the slide and the landing.' },
    flour: { default: 8, min: 3, max: 16, about: 'Number of flour puffs kicked up at the landing.' },
    spread: { default: 0.9, min: 0.4, max: 1.4, about: 'How widely the crumbs and flour scatter from the landing.' },
    handle: { default: 1.55, min: 1.1, max: 2.2, about: 'Length of the wooden paddle handle.' },
    trail: { default: 0.42, min: 0.12, max: 0.7, about: 'How long the motion streak trails behind the loaf, in seconds.' },
  },
  variants: {
    rye: {
      about: 'A dark, heavy rye loaf slides further off a more tilted paddle and drops hard, throwing twice the crumbs.',
      colors: ['#a3612f', '#4a2415', '#ffdca3'],
      params: { size: 0.78, slide: 1.2, tilt: 0.32, drop: 1.28, tip: 0.85, bounce: 0.5, crumbs: 24, flour: 12, spread: 1.12 },
    },
    quickSlip: {
      about: 'A small, fast slip: a little roll leaves a barely tipped paddle and lands with a light puff.',
      colors: ['#ffd27a', '#c26a2b', '#fff4d6'],
      speed: 1.35,
      params: { size: 0.46, slide: 0.6, tilt: 0.12, drop: 0.55, tip: 0.25, bounce: 0.2, crumbs: 6, flour: 4, spread: 0.55, handle: 1.25, trail: 0.18 },
    },
    slowThud: {
      about: 'Slow motion: a soft heavy loaf slips off the peel and settles with a deep landing and a big flour cloud.',
      speed: 0.62,
      params: { tilt: 0.2, drop: 1.15, tip: 0.4, bounce: 0.45, crumbs: 20, flour: 16, spread: 0.85, trail: 0.62 },
    },
    bareSlide: {
      about: 'Plays without the paddle and loaf art, so a game with its own bread props keeps just the slide streak, crumbs and flour.',
      objects: false,
      params: { crumbs: 20, flour: 13 },
    },
  },
  reduced(fx) {
    make(fx);
  },
  build(fx) {
    make(fx);
  },
});

function make(fx: Fx): void {
    const { slide, tilt, size, drop, tip, bounce, crumbs, flour, spread, handle, trail } = fx.p as Record<
      'slide' | 'tilt' | 'size' | 'drop' | 'tip' | 'bounce' | 'crumbs' | 'flour' | 'spread' | 'handle' | 'trail',
      number
    >;
    const D = fx.duration;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const grav = Math.max(0, Math.min(1.5, fx.look.gravity));
    const slideK = calm ? slide * 0.55 : slide;
    const tiltK = calm ? tilt * 0.45 : tilt;
    const dropK = calm ? drop * 0.35 : drop;
    const tipK = calm ? tip * 0.2 : tip;
    const bounceK = calm ? bounce * 0.35 : bounce;

    // Beat sheet, as fractions of the duration: tip, slide, lip, fall, impact, settle, vanish.
    const uS0 = 0.05;
    const uLip = 0.42;
    const uLand = 0.62;
    const uSettle = 0.8;
    const uClose0 = 0.86;
    const uClose1 = 0.985;

    // Geometry in effect units, scaled by the square root of intensity.
    const sc = k;
    const L = size * sc;
    const H = 0.72 * L;
    const lipX = 0.95;
    const lx0 = lipX - slideK;
    const handleLen = handle;
    const hw = 1.15 + handleLen / 2 + 0.1;
    const hh = 0.42;
    const px = -0.91 - handleLen;
    const loafLy = 0.32 + 0.72 * size;
    const B0: readonly [number, number] = [0.3 * sc, -(H + 0.32 * sc)];
    const Pw: readonly [number, number] = [B0[0] + sc * px, B0[1]];

    const world = (theta: number, lx: number, ly: number): [number, number] => {
      const dx = sc * (lx - px);
      const dy = sc * ly;
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      return [Pw[0] + c * dx - s * dy, Pw[1] + s * dx + c * dy];
    };
    const closeAt = (u: number): number => smooth01((uClose1 - u) / (uClose1 - uClose0));
    const tiltAt = (u: number): number => {
      const t = ease.outCubic(clamp01(u / 0.14));
      const ts = Math.max(0, (u - uLip) * D);
      const recoil = tiltK * 0.1 * Math.exp(-ts * 7) * Math.sin(ts * 16);
      return -tiltK * t + recoil;
    };
    const slideEase = (u: number): number => clamp01((u - uS0) / (uLip - uS0)) ** 1.65;
    const lxAt = (u: number): number => lx0 + (lipX - lx0) * slideEase(u);

    const rotLip = tiltAt(uLip);
    const pLip = world(rotLip, lipX, loafLy);
    const exitSpeed = ((lipX - lx0) * sc * 1.65) / ((uLip - uS0) * D);
    const vx = exitSpeed * Math.cos(rotLip);
    const vy = exitSpeed * Math.sin(rotLip);
    const fallDur = (uLand - uLip) * D;
    const fallDist = dropK * sc;
    const fallX = (f: number): number => pLip[0] + vx * fallDur * f * (1 - 0.12 * f);
    const freeY = (f: number): number => pLip[1] + grav * (vy * fallDur * f - fallDist * f * f);
    const floorY = freeY(1) - H;
    const rotLand = rotLip - tipK;
    const rotFall = (f: number): number => rotLip - tipK * f ** 1.35;
    const supportY = (phi: number): number => Math.sqrt((L * Math.sin(phi)) ** 2 + (H * Math.cos(phi)) ** 2);
    const hopH = bounceK * fallDist * 0.55;
    const landX = fallX(1);
    const rotSettle = (b: number): number => rotLand * (1 - b) ** 2 * Math.cos(b * Math.PI * 1.5);
    const bounceAt = (b: number): number => hopH * 4 * b * (1 - b);
    const squashAt = (b: number): number => {
      const first = Math.max(0, 1 - b * 3.2) ** 2;
      const second = bounceK > 0.05 ? Math.sin(Math.PI * clamp01((b - 0.58) / 0.42)) ** 2 : 0;
      return Math.max(first, second);
    };
    const pose = (u: number): { x: number; y: number; rot: number; sq: number } => {
      if (u <= uLip) {
        const th = tiltAt(u);
        const w = world(th, lxAt(u), loafLy);
        return { x: w[0], y: w[1], rot: th, sq: 0 };
      }
      if (u <= uLand) {
        const f = clamp01((u - uLip) / (uLand - uLip));
        const rot = rotFall(f);
        return { x: fallX(f), y: Math.max(freeY(f), floorY + supportY(rot)), rot, sq: 0 };
      }
      const b = clamp01((u - uLand) / (uSettle - uLand));
      const rot = rotSettle(b);
      return { x: landX, y: floorY + supportY(rot) + bounceAt(b), rot, sq: squashAt(b) };
    };

    // Contact shadow on the counter, growing as the loaf drops toward it.
    fx.shape(loafShadow, {
      name: 'shadow',
      dur: D,
      pos: (u) => [u <= uLip ? pLip[0] : pose(u).x, floorY - 0.02 * sc],
      size: [u => L * 1.15 * ease.outCubic(clamp01((u - uLip) / (uLand - uLip))) * closeAt(u),
        u => L * 0.4 * ease.outCubic(clamp01((u - uLip) / (uLand - uLip))) * closeAt(u)],
      color: 'secondary',
      color2: 'primary',
      alpha: 0.5,
      glow: 0,
    });

    // The baker's peel, tipping down about its grip and recoiling when the loaf leaves.
    fx.shape(woodenPeel, {
      name: 'paddle',
      dur: D,
      pos: (u) => world(tiltAt(u), -handleLen / 2, 0),
      size: [u => hw * sc * closeAt(u), u => hh * sc * closeAt(u)],
      rot: (u) => tiltAt(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { handle: handleLen, grain: 1, offset: fx.rand.range(0, 1), unit: (u) => sc * closeAt(u) },
    });

    // Slide and fall streak trailing the loaf.
    const tailSpan = calm ? (trail * 0.5) / D : trail / D;
    const streakW = 0.65 * L;
    const uStreak0 = 0.12;
    const streakEnd = 0.86;
    fx.ribbon({
      name: 'streak',
      dur: streakEnd * D,
      path: (s, u) => {
        const head = Math.min(u * streakEnd, uLand + 0.02);
        const t = Math.max(uStreak0, clamp01(head - (1 - s) * tailSpan));
        const ps = pose(t);
        return [ps.x, ps.y];
      },
      width: (u) => streakW * smooth01((u * streakEnd - uStreak0) / 0.1) * smooth01((1 - u) / 0.2),
      taper: (s) => s ** 0.72,
      color: ['accent', 'core'],
      glow: 0.6,
    });

    // Landing thump ring on the counter.
    fx.shape(ring, {
      name: 'thump',
      space: 'ground',
      at: uLand * D,
      dur: 0.44,
      pos: [landX, floorY],
      size: (u) => L * 1.75 * (0.3 + 0.95 * ease.outCubic(u)),
      color: 'accent',
      color2: 'core',
      glow: 0.6,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: (u) => 0.24 * (1 - u) ** 1.5 },
      alpha: (u) => 1 - u * u,
    });

    // The loaf: rides the blade, tips over the lip, drops, rocks flat and squashes on impact.
    fx.shape(crustLoaf, {
      name: 'loaf',
      dur: D,
      pos: (u) => {
        const ps = pose(u);
        return [ps.x, ps.y];
      },
      rot: (u) => pose(u).rot,
      size: [(u) => L * closeAt(u) * (1 + 0.16 * pose(u).sq), (u) => H * closeAt(u) * (1 - 0.2 * pose(u).sq)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { flour: 0.7, cuts: fx.rand.range(0, 1) },
    });

    // Crumbs shed off the back of the loaf during the slide.
    const shedN = Math.min(10, Math.max(2, Math.round(crumbs * 0.3 * fx.intensity)));
    for (let i = 0; i < shedN; i += 1) {
      const t = uS0 + (uLip - uS0) * fx.rand.range(0.12, 0.9);
      const ps = pose(t);
      const bx = ps.x - 0.18 * L * Math.cos(ps.rot);
      const by = ps.y - 0.86 * H;
      fx.sprites({
        name: 'crumbs',
        at: t * D,
        count: 1,
        life: [0.28, 0.44],
        from: { shape: 'point', at: [bx, by] },
        sprite: 'shard',
        dir: Math.PI + ps.rot,
        spread: 0.7,
        speed: [0.45 * sc, 1.35 * sc],
        gravity: 9.5,
        drag: 0.3,
        spin: [-10, 10],
        size: [0.05 * sc, 0.085 * sc],
        aspect: [1.0, 1.7],
        sizeOver: (u) => 1 - 0.25 * u,
        alphaOver: (u) => 1 - u * u,
        color: ['core', 'accent', 'primary'],
        glow: 0.5,
      });
    }

    // Crumbs thrown out by the landing.
    const landN = Math.max(2, Math.round(crumbs * 0.7 * fx.intensity));
    fx.sprites({
      name: 'crumbs',
      at: uLand * D,
      count: landN,
      life: [0.26, 0.48],
      from: { shape: 'point', at: [landX, floorY + 0.08 * sc] },
      sprite: 'shard',
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.7 * spread * sc, 1.95 * spread * sc],
      gravity: 10,
      drag: 0.35,
      spin: [-9, 9],
      size: [0.05 * sc, 0.09 * sc],
      aspect: [1.0, 1.7],
      sizeOver: (u) => 1 - 0.25 * u,
      alphaOver: (u) => 1 - u * u,
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
    });

    // Flour puffs kicked up around the landing.
    const puffN = Math.max(2, Math.round(flour * fx.intensity));
    fx.sprites({
      name: 'flour',
      at: uLand * D,
      count: puffN,
      life: [0.36, 0.52],
      from: { shape: 'point', at: [landX, floorY + 0.1 * sc] },
      sprite: 'puff',
      dir: Math.PI / 2,
      spread: 2.3,
      speed: [0.45 * spread * sc, 1.45 * spread * sc],
      drag: 2.4,
      gravity: -0.5,
      size: [0.15 * sc, 0.27 * sc],
      sizeOver: (u) => 0.75 + 1.15 * u,
      alphaOver: fade(0.06, 0.7),
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
    });

    fx.sound('whoosh', { at: 0.05 * D, volume: 0.32, pitch: 0.95 });
    fx.sound('pop', { at: uLip * D, volume: 0.3, pitch: 1.1 });
    fx.sound('heavy', { at: uLand * D, volume: 0.4, pitch: 0.78 });
}
