import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { stoneBase, stoneCracks, stoneShell } from '../../shapes/petrified.ts';

type Params = 'creepTime' | 'chunks' | 'size' | 'roughness' | 'cracks' | 'flakes' | 'dust' | 'weight';

const DOWN = -Math.PI / 2;
const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in toon (30 at 15 fps) and pixel (24 at 12 fps), so the hold never stutters. */
const PERIOD = 2;
/** Seconds the break-free release takes after stop(): bright cracks flash, then heavy chunks drop straight down and crumble. */
const RELEASE = 0.85;

/** Solid collapse for the stone shell and floor ring on stop: holds during the bright crack flash, then breaks away as chunks drop. */
function shatterClose(e: number): number {
  if (e < 0.18) return 1;
  if (e >= 0.28) return 0;
  return 1 - ease.inCubic((e - 0.18) / 0.1);
}

/** Shared builder for the normal and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const creep = fx.p.creepTime;
  const rough = calm ? Math.min(1.1, fx.p.roughness * 0.75) : fx.p.roughness;
  const crackAmt = fx.p.cracks;
  const weight = fx.p.weight;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunkBoost = soft ? 1.32 : 1;

  // Dull matte stone in the dark and light roles by default; switches to primary/secondary/accent whenever a game
  // recolours the play or a part so custom palettes and colour lists reach every rock facet and chunk.
  const body = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'dark');
  const facet = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'light');
  const vein = (part: string): Role => (fx.recoloured(part) ? 'accent' : 'dark');
  const rockGrad = (part: string): readonly Role[] =>
    (fx.recoloured(part) ? ['primary', 'secondary', 'accent'] : ['light', 'light', 'dark']);
  const dustGrad = (part: string): readonly Role[] =>
    (fx.recoloured(part) ? ['secondary', 'primary'] : ['light', 'dark']);

  // ---- 1. Low chiseled stone plinth slab anchoring the petrified feet cleanly to the floor.
  const baseDur = Math.min(0.26, creep * 0.42);
  const baseW = 0.92 * S;
  const baseH = 0.3 * S;
  const basePos: readonly [number, number] = [0, 0.06 * S];
  fx.shape(stoneBase, {
    name: 'base',
    loop: false,
    dur: baseDur,
    pos: basePos,
    size: [(u) => baseW * (0.28 + 0.72 * ease.outCubic(u)), (u) => baseH * (0.28 + 0.72 * ease.outCubic(u))],
    color: body('base'),
    color2: facet('base'),
    color3: vein('base'),
    glow: 0,
    alpha: 1,
    p: { rough },
    close: { size: shatterClose },
  });
  fx.shape(stoneBase, {
    name: 'base',
    at: baseDur,
    pos: basePos,
    size: [baseW, baseH],
    color: body('base'),
    color2: facet('base'),
    color3: vein('base'),
    glow: 0,
    alpha: 1,
    p: { rough },
    close: { size: shatterClose },
  });

  // ---- 2. Stone crust creeping up the body from the feet over `creepTime`, then holding dull and opaque.
  const shellW = 0.94 * S;
  const shellH = 1.06 * S;
  const shellPos: readonly [number, number] = [0, 0.92 * S];
  fx.shape(stoneShell, {
    name: 'shell',
    loop: false,
    dur: creep,
    pos: shellPos,
    size: [shellW, shellH],
    color: body('shell'),
    color2: facet('shell'),
    color3: vein('shell'),
    glow: 0,
    alpha: 1,
    p: {
      progress: ramp(0.05, 1, ease.out),
      rough,
      cracks: ramp(0.15 * crackAmt, crackAmt, ease.in),
    },
    close: { size: shatterClose },
  });
  fx.shape(stoneShell, {
    name: 'shell',
    at: creep,
    pos: shellPos,
    size: [shellW, shellH],
    color: body('shell'),
    color2: facet('shell'),
    color3: vein('shell'),
    glow: 0,
    alpha: 1,
    p: {
      progress: 1,
      rough,
      cracks: crackAmt,
    },
    close: { size: shatterClose },
  });

  // ---- 3. Small stone flakes chipping off right along the rising leading edge as the crust climbs.
  const flakeTotal = Math.round(fx.p.flakes * n);
  if (flakeTotal > 0) {
    const bands: readonly (readonly [number, number, number])[] = [
      [0, 0.34, 0.32],
      [0.3, 0.34, 0.92],
      [0.62, 0.32, 1.48],
    ];
    for (const [atFrac, emitFrac, yBand] of bands) {
      fx.sprites({
        name: 'flakes',
        loop: false,
        at: creep * atFrac,
        sprite: 'shard',
        count: Math.max(1, Math.round(flakeTotal / 3)),
        emit: creep * emitFrac,
        life: [0.3, 0.5],
        from: { shape: 'box', w: 0.96 * S, h: 0.34 * S, at: [0, yBand * S] },
        dir: DOWN,
        spread: 1.0,
        speed: calm ? [0.15, 0.45] : [0.32, 0.85],
        gravity: 7.5 * weight,
        drag: 0.8,
        size: [0.062 * S * chunkBoost, 0.102 * S * chunkBoost],
        aspect: [0.95, 1.4],
        rot: [0, TAU],
        spin: calm ? [-1.2, 1.2] : [-5, 5],
        sizeOver: keys([0, 0.75], [0.15, 1], [0.75, 0.8], [1, 0]),
        alpha: 1,
        alphaOver: fade(0.04, 0.25),
        color: rockGrad('flakes'),
        glow: 0,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }
  }

  // ---- 4. Faint matte dust haze hanging around the hardened stone shell, plus a low crumble cloud on stop.
  const dustRate = fx.p.dust * n;
  if (dustRate > 0) {
    // Standing faint dust settling slowly around the dull shell; max life divides PERIOD so the hold loops seamlessly.
    fx.sprites({
      name: 'dust',
      at: creep * 0.45,
      sprite: 'puff',
      rate: dustRate,
      life: [1.1, PERIOD],
      from: { shape: 'box', w: 1.45 * S, h: 1.48 * S, at: [0, 0.88 * S] },
      dir: DOWN,
      spread: 1.6,
      speed: [0.08, 0.26],
      gravity: 0.38,
      drag: 1.8,
      wobble: { amp: (calm ? 0.05 : 0.12) * S, freq: 0.8 },
      size: soft ? [0.18 * S, 0.3 * S] : [0.062 * S, 0.105 * S],
      sizeOver: keys([0, 0.3], [0.22, 1], [0.78, 0.85], [1, 0.15]),
      alpha: soft ? 0.34 : 1,
      alphaOver: fade(0.18, 0.35),
      color: dustGrad('dust'),
      glow: 0,
      close: { size: keys([0, 1], [0.32, 0]) },
    });

    // Crumble dust puffing low along the feet as the heavy stone chunks hit the floor and break apart.
    fx.sprites({
      name: 'dust',
      when: 'stop',
      at: 0.2,
      sprite: 'puff',
      count: Math.max(6, Math.round(dustRate * 1.5)),
      emit: 0.12,
      life: [0.34, RELEASE * 0.62],
      from: { shape: 'box', w: 1.25 * S, h: 0.36 * S, at: [0, 0.18 * S] },
      dir: UP,
      spread: 2.2,
      speed: calm ? [0.25, 0.65] : [0.45, 1.25],
      gravity: 0.55,
      drag: 3.2,
      size: soft ? [0.22 * S, 0.36 * S] : [0.075 * S, 0.125 * S],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.7, 0.85], [0.95, 0], [1, 0]),
      alpha: soft ? 0.48 : 1,
      alphaOver: fade(0.1, 0.35),
      color: dustGrad('dust'),
      glow: 0,
    });
  }

  // ---- 5. When stopped: bright fracture lines crack across the shell right before it collapses.
  fx.shape(stoneCracks, {
    name: 'cracks',
    when: 'stop',
    dur: 0.26,
    pos: shellPos,
    size: [shellW, shellH],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.1,
    alpha: 1,
    p: {
      rough,
      width: keys([0, 0.015], [0.45, 0.068], [0.8, 0.055], [1, 0]),
      bloom: soft ? 1 : 0,
    },
  });
  fx.light({
    name: 'cracks',
    when: 'stop',
    dur: 0.28,
    pos: shellPos,
    color: 'secondary',
    intensity: keys([0, 0.2], [0.38, 1.1], [1, 0]),
    radius: 2.4 * S,
  });
  // Brief bright fracture glints snapping along the cracking seams right before the shell breaks apart.
  fx.sprites({
    name: 'cracks',
    when: 'stop',
    at: 0.04,
    sprite: 'flare',
    count: Math.max(3, Math.round(5 * n)),
    emit: 0.06,
    life: [0.14, 0.22],
    from: { shape: 'box', w: 0.72 * S, h: 1.25 * S, at: shellPos },
    speed: [0.15, 0.5],
    drag: 3,
    size: [0.055 * S, 0.095 * S],
    sizeOver: keys([0, 0.3], [0.35, 1], [1, 0]),
    alpha: 1,
    alphaOver: fade(0.1, 0.35),
    color: ['core', 'primary', 'secondary', 'accent'],
    glow: soft ? 0.9 : 0.15,
  });

  // ---- 6. Heavy stone chunks & pebbles dropping straight down when the cracked shell breaks away.
  const chunkCount = Math.round(fx.p.chunks * n);
  fx.sprites({
    name: 'chunks',
    when: 'stop',
    at: 0.14,
    sprite: 'shard',
    count: chunkCount,
    emit: 0.06,
    life: [0.38, RELEASE * 0.7],
    from: { shape: 'box', w: 0.94 * S, h: 1.55 * S, at: [0, 0.92 * S] },
    // Narrow downward cone and low launch speed: heavy chunks drop straight down rather than shattering outward.
    dir: DOWN,
    spread: 0.42,
    speed: calm ? [0.2, 0.55] : [0.3, 0.95],
    gravity: 11 * weight,
    drag: 0.35,
    size: [0.105 * S * chunkBoost, 0.19 * S * chunkBoost],
    aspect: [0.85, 1.3],
    rot: [0, TAU],
    spin: calm ? [-1, 1] : [-3.6, 3.6],
    sizeOver: keys([0, 0.85], [0.1, 1], [0.7, 0.9], [0.94, 0], [1, 0]),
    alpha: 1,
    alphaOver: fade(0.03, 0.22),
    color: rockGrad('chunks'),
    glow: 0,
  });

  // Crumbling stone gravel falling straight down beside the larger chunks.
  fx.sprites({
    name: 'chunks',
    when: 'stop',
    at: 0.17,
    sprite: 'mote',
    count: Math.max(4, Math.round(chunkCount * 0.65)),
    emit: 0.08,
    life: [0.32, RELEASE * 0.64],
    from: { shape: 'box', w: 1.02 * S, h: 1.45 * S, at: [0, 0.85 * S] },
    dir: DOWN,
    spread: 0.65,
    speed: calm ? [0.15, 0.45] : [0.25, 0.8],
    gravity: 12.5 * weight,
    drag: 0.5,
    size: [0.058 * S * chunkBoost, 0.1 * S * chunkBoost],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.68, 0.85], [0.94, 0], [1, 0]),
    alpha: 1,
    alphaOver: fade(0.04, 0.25),
    color: fx.recoloured('chunks') ? ['accent', 'secondary'] : ['light', 'dark'],
    glow: 0,
  });

  // ---- Sound & camera feel: dull heavy stone creeping shut, then cracking and crashing down on release.
  fx.sound('heavy', { volume: 0.48, pitch: 0.64 });
  fx.sound('hit', { at: creep * 0.85, volume: 0.36, pitch: 0.56 });
  fx.sound('heavy', { when: 'stop', volume: 0.76, pitch: 0.72 });
  fx.sound('hit', { when: 'stop', at: 0.18, volume: 0.52, pitch: 0.52 });
  if (!calm) {
    fx.feel({ shake: 0.06 });
    fx.feel({ when: 'stop', at: 0.12, shake: 0.15, hitstop: 28 });
  }
}

export default defineEffect({
  id: 'debuff.petrified',
  title: 'Petrified',
  category: 'debuff',
  kind: 'creep',
  objects: [],
  use: 'A character is turned to stone: play it at their feet while petrified and stop it when they break free.',
  find: {
    en: ['petrified', 'petrify', 'turned to stone', 'stone curse', 'statue', 'gorgon', 'medusa', 'rock shell', 'fossilize'],
    zh: ['石化', '变成石头', '石雕', '石化诅咒', '美杜莎', '岩石外壳'],
  },
  events: ['debuff.petrify'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.03,
  extent: 2.3,
  center: [0, 0.45],
  extentMax: 4.5,
  params: {
    creepTime: { default: 0.8, min: 0.35, max: 1.3, about: 'Seconds the rough stone crust takes to creep up the body from the feet.' },
    chunks: { default: 18, min: 4, max: 40, about: 'Heavy stone chunks and gravel that break off and drop straight down when stopped.' },
    size: { default: 1, min: 0.55, max: 1.65, about: 'Scale of the stone shell around the character; 1 fits a character one unit wide.' },
    roughness: { default: 1, min: 0.25, max: 2, about: 'How craggy and jagged the stone silhouette and creeping leading edge are.' },
    cracks: { default: 1, min: 0.2, max: 2, about: 'Depth and visibility of the surface cracks running across the hardened stone shell.' },
    flakes: { default: 14, min: 0, max: 32, about: 'Small stone flakes chipping off the creeping crust as it hardens; 0 for none.' },
    dust: { default: 8, min: 0, max: 22, about: 'Faint matte stone dust hanging around the shell per second and rising on crumble; 0 for none.' },
    weight: { default: 1, min: 0.5, max: 1.8, about: 'How heavily the falling stone chunks drop straight down when the shell breaks.' },
  },
  variants: {
    marble: {
      about: 'A carved alabaster statue: smooth pale marble shell with fine veins, slow creep and light chalk dust.',
      colors: ['#e8e4dc', '#9e988e', '#c9b79c'],
      params: { creepTime: 1.1, roughness: 0.35, cracks: 0.55, dust: 5 },
    },
    obsidian: {
      about: 'Volcanic dark rock encasement: rapid craggy basalt shell with bright ember seams and heavy falling chunks.',
      colors: ['#4a3f5e', '#84709e', '#ff6b35'],
      params: { creepTime: 0.42, roughness: 1.85, chunks: 34, weight: 1.65, flakes: 26 },
    },
    jade: {
      about: 'An emerald jade curse: lush green stone creeping quickly over the body with vivid celadon fracture lines.',
      colors: ['#2e9e68', '#154d38', '#9ef5c2'],
      params: { creepTime: 0.55, cracks: 1.55, chunks: 24, dust: 12 },
    },
    gold: {
      about: 'A gilded Midas touch: heavy smooth golden encasement with crisp seams and no dusty haze.',
      colors: ['#e8b931', '#8c6208', '#fff0a6'],
      params: { creepTime: 0.52, roughness: 0.45, dust: 0, flakes: 6, weight: 1.55 },
    },
    colossus: {
      about: 'A massive boulder encasement for a boss: oversized craggy rock shell, deep cracks and a heavy avalanche of chunks.',
      params: { size: 1.5, roughness: 1.75, cracks: 1.8, chunks: 38, weight: 1.7, dust: 18 },
      shake: 1.8,
      pitch: 0.72,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
