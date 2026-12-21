import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { gardenBed, paperCasing, paperDoor, sunBloom, sunPool } from '../../shapes/sliding-paper-garden.ts';

const duration = 3.5;

export default defineEffect({
  id: 'ambient.sliding-paper-garden',
  title: 'Sliding paper door reveals a garden',
  category: 'ambient',
  use: 'Place at the centre of a paper doorway when a sliding screen opens and a sunlit garden blossoms into view behind it.',
  find: {
    en: ['sliding paper door reveals garden', 'paper screen slides open to a garden', 'translucent shoji door opens', 'sliding screen sunlight garden reveal', 'paper wall door opens on blossoms'],
    zh: ['拉开纸门露出庭院', '推拉纸屏风开向花园', '纸门滑开见庭院', '障子门打开花园', '纸门后是花园'],
  },
  events: ['level.start', 'chest.open', 'ui.confirm'],
  timing: 'once',
  duration,
  extent: 3.6,
  extentMax: 4.6,
  kind: 'peel',
  objects: ['door', 'frame', 'garden'],
  params: {
    doorWidth: { default: 2.4, min: 2, max: 3, about: 'Width of the sliding paper panel in units.' },
    slide: { default: 2.15, min: 1.3, max: 2.8, about: 'Distance the panel slides sideways past the opening.' },
    slideTime: { default: 1.15, min: 0.75, max: 1.55, about: 'Seconds the panel takes to slide aside.' },
    garden: { default: 1, min: 0.72, max: 1.3, about: 'Height and fullness of the garden plants through the opening.' },
    bloom: { default: 1, min: 0.55, max: 1.35, about: 'How wide the garden blossoms open.' },
    petals: { default: 26, min: 8, max: 46, about: 'Number of drifting petals and pollen motes.' },
    breeze: { default: 1, min: 0.35, max: 1.8, about: 'How strongly the breeze carries petals out of the opening.' },
    sun: { default: 1, min: 0.55, max: 1.4, about: 'Size and spread of the sunlight behind the screen.' },
  },
  variants: {
    moonlit: {
      about: 'A cool blue paper screen opens onto a pale golden garden with only a few drifting petals.',
      colors: ['#9fd4ff', '#24346b', '#ffd98a', '#eef7ff'],
      params: { petals: 14, bloom: 0.72, sun: 0.65, breeze: 0.6 },
    },
    hasty: {
      about: 'The screen snaps aside fast with a quick burst of blossoms, petals and dust.',
      params: { slideTime: 0.78, bloom: 1.28, petals: 36, breeze: 1.55 },
    },
    lush: {
      about: 'A tall spring garden bursts through a wide, slow-opening screen in strong sun.',
      params: { garden: 1.3, bloom: 1.32, petals: 44, sun: 1.32, slide: 2.6, slideTime: 1.46 },
    },
  },
  build(fx) {
    const { doorWidth, slide, slideTime, garden, bloom, petals, breeze, sun } = fx.p as Record<
      'doorWidth' | 'slide' | 'slideTime' | 'garden' | 'bloom' | 'petals' | 'breeze' | 'sun', number>;
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const w = doorWidth * k;
    const sd = slide * k;
    const halfW = w / 2;
    const halfH = 1.466 * k;
    const t0 = 0.36;
    const st = slideTime * (calm ? 1.12 : 1);
    const travel = (t: number): number => sd * ease.inOut(clamp01((t - t0) / st));
    const opening = (t: number): number => clamp01((t - t0) / st);
    const growT = t0 + 0.08;
    const grow = (u: number): number => calm
      ? ease.outCubic(clamp01((u * duration - t0) / (st * 0.85)))
      : ease.outCubic(clamp01((u * duration - growT) / 0.95));
    const openBlossom = (u: number): number => calm
      ? 0.35 + 0.65 * ease.outCubic(clamp01((u * duration - t0) / (st * 0.85)))
      : 0.3 + 0.7 * ease.outCubic(clamp01((u * duration - growT - 0.22) / 0.85));
    const life = (u: number): number => calm
      ? 1 - ease.smooth(clamp01((u * duration - 2.86) / 0.62))
      : ease.outCubic(clamp01((u * duration) / 0.22)) * (1 - ease.outCubic(clamp01((u * duration - 3.02) / 0.44)));
    const pool = (u: number): number => Math.min(
      ease.outCubic(clamp01((u * duration - t0 - 0.05) / 0.55)),
      1 - ease.outCubic(clamp01((u * duration - 2.88) / 0.56)));

    const gardenSeed = fx.rand.range(0, 1);
    const sunSeed = fx.rand.range(0, 1);
    const floorSeed = fx.rand.range(0, 1);

    // The low sun behind the garden, backlighting the opening.
    fx.shape(sunBloom, {
      name: 'sunlight',
      dur: duration,
      pos: [0, 0],
      size: [1.36 * k, 1.62 * k],
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: life,
      glow: 0.55,
      p: { rays: Math.round(4 + 2 * sun), seed: sunSeed },
    });

    // The revealed garden: grass, stems, leaves and blossoms growing into the opening.
    fx.shape(gardenBed, {
      name: 'garden',
      dur: duration,
      pos: [0, -0.28 * k],
      size: [halfW * 0.98, 1.36 * k],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: life,
      glow: 0.18,
      p: {
        grow: grow,
        bloom: (u: number): number => bloom * openBlossom(u),
        vigor: garden,
        seed: gardenSeed,
      },
    });

    // Sunlight spilling onto the ground through the open threshold.
    const poolK = 0.68 + 0.32 * sun;
    fx.shape(sunPool, {
      name: 'sunlight',
      space: 'ground',
      dur: duration,
      pos: [0, -1.64 * k],
      size: [1.5 * k * poolK, 0.46 * k * poolK],
      color: 'core', color2: 'primary', color3: 'secondary',
      alpha: pool,
      glow: 0.35,
      p: { dapple: flat ? 0.8 : 1, seed: floorSeed },
    });

    // Fixed casing: doorway frame, left post and the paper wall the door slides over.
    const casingHalf = halfW + sd / 2 + 0.16 * k;
    const casingCenter = sd / 2;
    fx.shape(paperCasing, {
      name: 'frame',
      dur: duration,
      pos: [casingCenter, 0],
      size: [casingHalf, 1.62 * k],
      color: 'core', color2: 'secondary', color3: 'accent',
      alpha: life,
      glow: 0.12,
      p: {
        openL: (-halfW - casingCenter) / casingHalf,
        openR: (halfW - casingCenter) / casingHalf,
        colsRight: Math.max(1, Math.round(3 * (sd + 0.16 * k) / (2.3 * k))),
        rows: 4,
      },
    });

    // The sliding paper panel: warm sun glow shows through the paper where the sun sits behind it.
    const sunY = 0.2 * k / halfH;
    fx.shape(paperDoor, {
      name: 'door',
      dur: duration,
      pos: (u: number) => [travel(u * duration), 0],
      size: [halfW, halfH],
      rot: (u: number): number => calm ? 0 : 0.004 * Math.sin(Math.PI * opening(u * duration)),
      color: 'primary', color2: 'core', color3: 'secondary',
      alpha: life,
      glow: 0.16,
      p: {
        cols: 3,
        rows: 4,
        sunX: (u: number) => (-0.12 * k - travel(u * duration)) / halfW,
        sunY,
        sunR: 0.52 + 0.24 * sun,
        lit: 0.9,
      },
    });

    // Petals and pollen drifting out of the garden on the breeze, with real 3D depth.
    fx.field({
      name: 'petals',
      sprite: 'mote',
      count: petals * fx.intensity,
      at: t0 + 0.22,
      emit: 1.0,
      life: [0.95, 1.65],
      from3d: { shape: 'box', at: [0, 0.24 * k, 0], w: halfW * 1.56, h: 1.0 * k, d: 0.7 * k },
      dir: Math.PI * 0.94,
      spread: 0.8,
      tilt: 0.28,
      speed: [0.3 * breeze, 1.25 * breeze],
      gravity: 0.25,
      drag: 0.75,
      dragZ: 0.9,
      size: [0.072 * k, 0.125 * k],
      sizeOver: keys([0, 0.45], [0.15, 1], [0.7, 0.95], [1, 0]),
      aspect: [1.1, 1.7],
      rot: [0, Math.PI * 2],
      spin: [-2.2, 2.2],
      color: ['accent', 'core', 'primary', 'secondary'],
      alphaOver: fade(0.1, 0.32),
      glow: 0.28,
      flow: { strength: 0.3 * breeze, scale: 0.6, scroll: 0.7, z: 0.16 },
    });

    // Dust puffs shaken off the bottom rail as the panel slides.
    for (let i = 0; i < 6; i++) {
      const t = t0 + st * (i + 0.3 + fx.rand.next() * 0.35) / 6;
      const px = -halfW + travel(t) * 0.92 + (fx.rand.next() - 0.5) * 0.12;
      const load = 0.65 + 0.6 * fx.rand.next();
      const y0 = -1.36 * k;
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        from: { shape: 'box', at: [px, y0], w: 0.24 * k, h: 0.05 * k },
        flight: { from3d: { shape: 'sphere', at: [px, y0, 0.06], r: 0.075 * k }, tilt: 0.35, dragZ: 0.8 },
        count: 9 * fx.intensity * load,
        at: t,
        emit: 0.13,
        life: [0.5, 0.9],
        dir: 2.45,
        spread: 0.95,
        speed: [0.14, 0.72],
        gravity: 1.15,
        drag: 1.9,
        size: [0.15 * k, 0.3 * k],
        sizeOver: keys([0, 0.4], [0.35, 1.12], [0.72, 0.94], [1, 0]),
        color: ['accent', 'primary', 'secondary'],
        alphaOver: fade(0.08, 0.42),
        glow: 0,
      });
    }

    fx.sound('sweep', { at: t0, volume: 0.24, pitch: 0.68 / st });
    fx.sound('wind', { at: t0 + 0.15, volume: 0.12, pitch: 0.85 });
    fx.sound('tick', { at: t0 + st, volume: 0.14, pitch: 0.72 });
    fx.sound('chime', { at: growT + 0.55, volume: 0.11, pitch: 1.15 });
  },
});
