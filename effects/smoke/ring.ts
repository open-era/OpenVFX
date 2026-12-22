import { clamp01, defineEffect, ease, fade, keys, materialPaint, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { smokeSwirl, smokeTorus } from '../../shapes/smoke-ring.ts';

type Params = 'size' | 'speed' | 'wobble' | 'thickness' | 'roll' | 'tilt' | 'puff' | 'wisps';

const DUR = 2;

/** Both normal and reduced-motion versions share one builder; `calm` softens wobble, roll and launch kick. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const spd = fx.p.speed;
  const wob = calm ? fx.p.wobble * 0.25 : fx.p.wobble;
  const thick = fx.p.thickness;
  const rollRate = calm ? fx.p.roll * 0.35 : fx.p.roll;
  const tilt = fx.p.tilt;
  const n = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Smoke puffs are already wide; temper flat themes' small-mark enlargement so puffs do not swamp the torus.
  const P = 1 / Math.sqrt(fx.look.chunk);

  // Travel along +x: brisk launch off the origin, decelerating smoothly through air drag as it widens.
  // Keep y >= 0 everywhere so world-space smoke layers never spawn below a game's floor.
  const dist = spd * 1.12;
  const driftUp = calm ? 0.08 : 0.2;
  const travel = (u: number): number => 0.70 * ease.outCubic(u) + 0.30 * ease.out(u);
  fx.motion((age) => {
    const u = clamp01(age / DUR);
    return [dist * travel(u), driftUp * u * u];
  });

  // Shared torus geometry over the ring's 1.92 s flight so body and vortex curls stay locked together.
  const ringDur = 1.92;
  const phase = fx.rand.next();
  // Starts compact and tight at the origin, widening steadily to nearly 2.8x its launch size.
  const ringQuad = (u: number): number => S * (0.62 + 1.18 * ease.out(u));
  // Tube starts plump and tight, thinning gently as the torus widens before breaking into wisps.
  const tubeCurve = (u: number): number => 0.185 * thick * (1.08 - 0.32 * u);
  // Surface rolls briskly right after launch, slowing as the ring loses forward momentum.
  const rollCurve = (u: number): number => rollRate * (1.85 * ease.out(u) + 0.6 * u);
  // Wobble stays quiet while the ring is tight and grows markedly as it decelerates.
  const wobbleCurve = (u: number): number => wob * (0.06 + 0.94 * ease.in(u));
  const wobPhase = (u: number): number => u * (calm ? 0.55 : 1.45 + 0.3 * wob);
  // Cohesive torus past the halfway mark, then pinches open into curling wisps and shrinks to zero by 1.92 s.
  const breakup = (u: number): number => (u <= 0.52 ? 0 : ease.inOut(clamp01((u - 0.52) / 0.46)));

  const sharedP = {
    radius: 0.60,
    tilt: (u: number): number => Math.min(0.92, tilt + 0.07 * ease.out(u)),
    tube: tubeCurve,
    roll: rollCurve,
    wobble: wobbleCurve,
    wobPhase,
    phase,
    breakup,
  };

  // ---- 1. Origin launch puff: a quick tight cloud left at (0, 0) where the ring was blown out.
  if (fx.p.puff > 0) {
    fx.sprites({
      name: 'puff',
      sprite: 'puff', sheet: 'puff',
      at: 0,
      count: fx.p.puff * n,
      emit: 0.06,
      life: [0.3, 0.54],
      from: { shape: 'disc', r: 0.18 * S },
      dir: 0,
      spread: 1.7,
      speed: [0.45 * S, 1.4 * S],
      drag: 3.1,
      gravity: -0.55,
      size: [0.25 * S * P, 0.45 * S * P],
      sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.7, 0.72], [1, 0]) : keys([0, 0.38], [0.22, 1], [0.76, 1.18], [1, flat ? 0 : 1.32]),
      rot: [0, 6.28],
      spin: [-1.1, 1.1],
      alpha: flat ? 1 : 0.78,
      alphaOver: flat ? undefined : fade(0.08, 0.5),
      color: materialPaint('smoke'),
      glow: 0,
      world: true,
    });
  }

  // ---- 2. Rolling wake trail: soft smoke curls peeled off the trailing outer edge of the torus in world space.
  fx.sprites({
    name: 'trail',
    sprite: 'puff', sheet: 'puff',
    at: 0.06,
    dur: 1.18,
    rate: (6 + 1.4 * spd) * n,
    life: [0.34, 0.58],
    from: { shape: 'arc', r: 0.65 * S, a0: Math.PI * 0.6, a1: Math.PI * 1.4 },
    dir: Math.PI,
    spread: 1.1,
    speed: [0.28, 0.78],
    drag: 2.1,
    gravity: -0.62,
    wobble: { amp: 0.08 * Math.max(0.3, wob), freq: 1.5 },
    size: [0.21 * S * P, 0.39 * S * P],
    sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.7, 0.68], [1, 0]) : keys([0, 0.45], [0.24, 1], [1, 1.35]),
    rot: [0, 6.28],
    spin: [-0.9, 0.9],
    alpha: flat ? 1 : 0.74,
    alphaOver: flat ? undefined : fade(0.14, 0.54),
    color: materialPaint('smoke'),
    glow: 0,
    world: true,
  });

  // ---- 3. Main rolling smoke torus: widens as it flies, rolls over itself, wobbles, and breaks into wisps.
  fx.shape(smokeTorus, {
    name: 'ring',
    at: 0,
    dur: ringDur,
    size: ringQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0], [0.05, 0.96], [0.7, 0.94], [0.94, 0.52], [1, 0]),
    glow: flat ? 0 : 0.5,
    p: sharedP,
  });

  // ---- 4. Inner vortex rib-curls: bright rolling folds hugging the leading inner rim of the torus.
  const swirlDur = 1.84;
  const swirlScale = swirlDur / ringDur;
  fx.shape(smokeSwirl, {
    name: 'coreSwirl',
    at: 0.02,
    dur: swirlDur,
    size: (u) => ringQuad(u * swirlScale),
    color: 'accent',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.07, 0.94], [0.64, 0.88], [0.92, 0.42], [1, 0]),
    glow: flat ? 0 : 0.78,
    p: {
      radius: 0.60,
      tilt: (u) => Math.min(0.92, tilt + 0.07 * ease.out(u * swirlScale)),
      tube: (u) => tubeCurve(u * swirlScale),
      roll: (u) => rollCurve(u * swirlScale),
      wobble: (u) => wobbleCurve(u * swirlScale),
      wobPhase: (u) => wobPhase(u * swirlScale),
      phase,
      breakup: (u) => breakup(u * swirlScale),
      curl: ramp(1.32, 0.68, ease.out),
    },
  });

  // ---- 5. Breakup wisps: detached smoke puffs and curling flecks peeling off the ring perimeter as it breaks apart.
  if (fx.p.wisps > 0) {
    fx.sprites({
      name: 'wisps',
      sprite: 'puff', sheet: 'puff',
      at: 0.98,
      dur: 0.48,
      rate: fx.p.wisps * 0.62 * n,
      life: [0.3, 0.44],
      from: { shape: 'ring', r: 0.85 * S },
      speed: [0.22, 0.72],
      drag: 1.9,
      gravity: -0.78,
      wobble: { amp: 0.12 * Math.max(0.35, wob), freq: 1.8 },
      size: [0.23 * S * P, 0.4 * S * P],
      sizeOver: flat ? keys([0, 0.4], [0.18, 1], [0.68, 0.65], [1, 0]) : keys([0, 0.45], [0.22, 1], [1, 1.35]),
      rot: [0, 6.28],
      spin: [-1.2, 1.2],
      alpha: flat ? 1 : 0.66,
      alphaOver: flat ? undefined : fade(0.14, 0.54),
      color: materialPaint('smoke'),
      glow: 0,
      world: true,
    });

    fx.sprites({
      name: 'wisps',
      sprite: 'mote',
      at: 1.02,
      dur: 0.44,
      rate: fx.p.wisps * 0.38 * n,
      life: [0.28, 0.42],
      from: { shape: 'ring', r: 0.82 * S },
      speed: [0.28, 0.84],
      drag: 1.7,
      gravity: -0.85,
      wobble: { amp: 0.14 * Math.max(0.35, wob), freq: 2.1 },
      size: [0.06 * S * P + 0.03, 0.11 * S * P + 0.035],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.7, 0.62], [1, 0]) : keys([0, 0.3], [0.2, 1], [1, 0.2]),
      alpha: flat ? 1 : 0.84,
      alphaOver: flat ? undefined : fade(0.12, 0.48),
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.82,
      world: true,
    });
  }

  // ---- 6. Light, sound, and subtle launch feel.
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.78,
    color: 'primary',
    intensity: keys([0, 0], [0.08, 0.9], [0.6, 0.6], [1, 0]),
    radius: 2.6 * S + 0.8,
  });

  if (!calm) {
    fx.feel({ shake: 0.05, zoom: 0.01 });
  }
  fx.sound('pop', { at: 0, pitch: 0.72, volume: 0.45 });
  fx.sound('whoosh', { at: 0.02, pitch: 0.82 + 0.06 * spd, volume: 0.72 });
}

export default defineEffect({
  id: 'smoke.ring',
  title: 'Smoke ring',
  category: 'smoke',
  kind: 'vapour',
  objects: [],
  use: 'A neat rolling ring of smoke blown from a pipe, cannon or magic trick. Place it at the mouth or muzzle; it travels along +x, widens, wobbles and breaks into wisps.',
  find: {
    en: ['smoke ring', 'vortex ring', 'pipe smoke', 'cannon smoke ring', 'rolling smoke', 'smoke donut', 'puff ring'],
    zh: ['烟圈', '涡环', '吐烟圈', '炮口烟圈', '滚滚烟环', '魔法烟圈'],
  },
  events: [],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  center: [1.65, 0.15],
  // At speed 4.8 and size 1.55 together, the widening ring and rising wisps reach roughly 7.3 units from center.
  extentMax: 7.4,
  elemental: true,
  params: {
    size: { default: 0.95, min: 0.45, max: 1.55, about: 'Base radius of the smoke ring in units; 0.95 starts tight and widens to about two units tall.' },
    speed: { default: 2.8, min: 1.2, max: 4.8, about: 'How fast and far the smoke ring travels along +x, in units per second at launch.' },
    wobble: { default: 1, min: 0, max: 2.2, about: 'How strongly the ring undulates as it slows down; 0 keeps a smooth steady torus.' },
    thickness: { default: 1, min: 0.55, max: 1.55, about: 'Plumpness of the smoke tube: 0.55 is a slender ring, 1.55 a fat billowing donut.' },
    roll: { default: 1, min: 0.25, max: 2.4, about: 'How fast the smoke surface rolls over itself around the ring cross-section.' },
    tilt: { default: 0.5, min: 0.3, max: 0.85, about: 'Perspective aspect of the torus: 0.3 is a narrow side view, 0.85 nearly face-on.' },
    puff: { default: 10, min: 0, max: 24, about: 'Small launch puffs left behind at the origin when the ring forms; 0 for none.' },
    wisps: { default: 20, min: 0, max: 42, about: 'Detached smoke wisps shed per second as the ring wobbles and breaks apart; 0 for none.' },
  },
  variants: {
    pipe: {
      about: 'A classic pale grey pipe smoke ring: compact, unhurried and gently wobbling with light curls.',
      colors: ['#dce3ec', '#7c8798', '#f5f8fc'],
      params: { size: 0.62, speed: 1.7, thickness: 0.8, wobble: 1.4, puff: 6, wisps: 14 },
      speed: 0.88,
    },
    cannon: {
      about: 'A heavy cannon muzzle ring: large, thick dark-bellied smoke travelling fast with a dense launch puff.',
      colors: ['#c4ccd6', '#4a5260', '#ffd27d'],
      params: { size: 1.32, speed: 4.2, thickness: 1.4, roll: 1.9, puff: 22, wisps: 34 },
      shake: 2.2,
    },
    arcane: {
      about: 'A glowing violet magic-trick ring: slender and nearly face-on with shimmering cyan vortex curls.',
      colors: ['#b56bff', '#4a1fd6', '#56f2ff'],
      params: { size: 1.05, tilt: 0.78, thickness: 0.7, wobble: 0.25, roll: 1.6 },
      glow: 1.5,
      sounds: { pop: 'sparkle' },
    },
    toxic: {
      about: 'A noxious green vapour ring: plump, sluggish and heavily wobbling with thick trailing poison wisps.',
      colors: ['#8ef03c', '#2a7822', '#e8ff70'],
      params: { size: 1.15, speed: 1.9, thickness: 1.35, wobble: 2.0, wisps: 38 },
    },
    ember: {
      about: 'A scorching cinder ring: charred belly ringed in blazing orange and gold that breaks into fiery wisps.',
      colors: ['#ff7a24', '#6b2618', '#ffe066'],
      params: { size: 1.05, speed: 3.4, roll: 2.1, puff: 16, wisps: 32 },
    },
    inkLoops: {
      about: 'Pale blue-grey ink smoke that thins as it drifts and breaks into loose brushstroke loops floating away.',
      colors: ['#e2ebf4', '#7d8a99', '#ffffff'],
      params: { size: 0.90, speed: 1.5, thickness: 0.6, wobble: 1.35, roll: 0.7, tilt: 0.6, puff: 4, wisps: 20 },
      speed: 0.85,
      lift: 6.5,
      parts: {
        trail: { sprite: 'ring', size: 1.1 },
        wisps: { sprite: 'ring', size: 1.75, offset: [0.28, 0.32] },
      },
    },
  },
  source: 'weapon-impacts/gun-smoke-ring',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
