import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { dockLights, dockPlanks, dockSeams } from '../../shapes/dock-boards.ts';

const FIRE_START = 0.06;
const DECAY = 0.22;
const MAX_BOOST = 1.22;
const REVEAL_IN = 0.16;
const RETRACT_AT = 0.34;
const RETRACT_FOR = 0.24;

function fire(fx: Fx, calm: boolean) {
  const { lights, pitch, length, gap, flash, tempo, hold, sparks, spread, angle } = fx.p as Record<
    'lights' | 'pitch' | 'length' | 'gap' | 'flash' | 'tempo' | 'hold' | 'sparks' | 'spread' | 'angle',
    number
  >;
  const n = Math.max(1, Math.round(lights));
  const k = Math.sqrt(fx.intensity);
  const boards = n + 1;
  const hw = boards * pitch / 2;
  const L = length;
  const dm = fx.duration;
  const between = Math.max(1, n - 1);
  const fireSpan = calm ? 0 : tempo * dm;
  const fireStart = calm ? 0.09 : FIRE_START;
  const holdT = calm ? Math.max(0.2, dm - 0.72) : hold;
  const decayT = calm ? 0.32 : DECAY;
  const reveal = (u: number) => {
    const t = u * dm;
    const grow = ease.outCubic(Math.min(1, t / REVEAL_IN));
    const out = ease.smooth(Math.min(1, Math.max(0, (t - (dm - RETRACT_AT)) / RETRACT_FOR)));
    return grow * (1 - out);
  };

  const endFade = (u: number) => Math.min(1, (1 - u) * dm / 0.25);

  // The dock itself: sawn boards with dark seams, revealed at the start and drawn back in at the end.
  fx.shape(dockPlanks, {
    name: 'boards', space: 'ground', rot: angle, dur: dm,
    size: [hw + 0.14, L + 0.14],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: endFade,
    p: { pitch, gap, boards, len: L, reveal },
  });

  // Warm light spilling out of each seam across the faces of the adjacent boards.
  fx.shape(dockSeams, {
    name: 'seams', space: 'ground', rot: angle, dur: dm,
    size: [hw, L],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.7,
    alpha: endFade,
    p: { pitch, n, len: L, gap, start: fireStart, span: fireSpan, hold: holdT, decay: decayT },
  });

  // The flashes themselves: one bright lens in every gap, lighting up in sequence along the dock.
  const rmax = flash * k * MAX_BOOST;
  const lx = Math.max(hw, 0.5 * (n - 1) * pitch + 0.95 * rmax);
  const ly = Math.max(L, 0.34 * L + 0.95 * rmax);
  fx.shape(dockLights, {
    name: 'lights', space: 'ground', rot: angle, dur: dm,
    size: [lx, ly],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.9,
    alpha: endFade,
    p: { pitch, n, len: L, flash, scale: k, start: fireStart, span: fireSpan, hold: holdT, decay: decayT },
  });

  // Sparks spat out of each freshly fired seam across the faces of the boards either side.
  if (!calm) {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const total = Math.max(2, Math.round(sparks * fx.intensity));
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const xg = (i - 0.5 * (n - 1)) * pitch;
      const yy = side * L * (0.34 - 0.10 * ((i % 3) / 2));
      const at = FIRE_START + fireSpan * (i / between);
      const e1: [number, number] = [xg * ca - (yy - 0.13) * sa, xg * sa + (yy - 0.13) * ca];
      const e2: [number, number] = [xg * ca - (yy + 0.13) * sa, xg * sa + (yy + 0.13) * ca];
      fx.sprites({
        name: 'sparks', sprite: 'spark', space: 'ground', at, count: total, emit: 0.09,
        from: { shape: 'line', from: e1, to: e2 },
        dir: angle + (side > 0 ? 0 : Math.PI), spread,
        speed: [0.75 * k, 1.9 * k], drag: 2.6,
        life: [0.24, 0.52], size: [0.052 * k, 0.098 * k], aspect: [2.0, 3.4],
        sizeOver: (u: number) => 1 - 0.5 * u * u,
        alphaOver: (u: number) => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 1,
      });
    }
  }

  // A rising tick for each light that fires, then a chime when the last one catches.
  if (calm) {
    fx.sound('tick', { at: FIRE_START, volume: 0.22, pitch: 1.0 });
    fx.sound('sparkle', { at: FIRE_START + 0.55, volume: 0.2, pitch: 1.05 });
  } else {
    for (let i = 0; i < n; i++) {
      const f = i / between;
      fx.sound('tick', { at: FIRE_START + fireSpan * f, volume: 0.18, pitch: 0.88 + 0.16 * f });
    }
    fx.sound('sparkle', { at: FIRE_START + fireSpan + 0.04, volume: 0.22, pitch: 1.05 });
  }
}

export default defineEffect({
  id: 'light.dock-combo-lights',
  title: 'Combo lights between dock boards',
  category: 'light',
  kind: 'lamprow',
  objects: ['boards'],
  use: 'Place on a timber dock or boardwalk as a combo builds, to fire a chasing line of lights through the gaps between the boards.',
  find: {
    en: ['combo lights between dock boards', 'lights firing between planks', 'dock seam light sequence', 'plank gap lights combo', 'boardwalk combo lights'],
    zh: ['木板之间连击灯光', '码头板缝闪光', '木板缝隙连击亮灯', '甲板连击灯串'],
  },
  events: ['combo', 'hit.light'],
  timing: 'once',
  duration: 2,
  extent: 2.8,
  extentMax: 4.35,
  elemental: true,
  params: {
    lights: { default: 6, min: 3, max: 8, about: 'Number of seam lights that fire in sequence along the dock.' },
    pitch: { default: 0.7, min: 0.56, max: 0.82, about: 'Width of one dock board and its seam in units.' },
    length: { default: 1.2, min: 0.85, max: 1.55, about: 'Half length of the boards across the dock in units.' },
    gap: { default: 0.085, min: 0.04, max: 0.14, about: 'Half the dark gap between two boards as a share of the board pitch.' },
    flash: { default: 0.66, min: 0.4, max: 0.92, about: 'Radius of each light flash in the seam in units.' },
    tempo: { default: 0.42, min: 0.24, max: 0.56, about: 'Share of the play the firing sequence takes; smaller fires faster.' },
    hold: { default: 0.3, min: 0.14, max: 0.4, about: 'Seconds each seam light stays bright before it dims.' },
    sparks: { default: 8, min: 2, max: 14, about: 'Sparks thrown from each fired seam.' },
    spread: { default: 0.8, min: 0.35, max: 1.25, about: 'Width of the spark fan in radians.' },
    angle: { default: 0.1, min: -0.35, max: 0.35, about: 'Turn of the dock boards on the ground in radians.' },
  },
  variants: {
    quickCombo: {
      about: 'A fast bright combo snaps along every seam with a bigger flash and more sparks.',
      params: { tempo: 0.24, hold: 0.15, flash: 0.88, sparks: 11, spread: 0.55 },
    },
    wideDeck: {
      about: 'A long wide dock carries eight smaller seam lights at a shallow angle.',
      params: { lights: 8, pitch: 0.8, length: 1.5, flash: 0.5, gap: 0.06, spread: 1.1, angle: -0.26 },
      speed: 0.85,
    },
    emberGlow: {
      about: 'Four large amber lights hold a lazy warm glow with a wide fan of sparks.',
      colors: ['#ff9a3c', '#7a2d12', '#ffe6a3'],
      params: { lights: 4, pitch: 0.8, flash: 0.9, hold: 0.4, tempo: 0.5, sparks: 13, spread: 1.2 },
    },
  },
  build(fx) { fire(fx, false); },
  reduced(fx) { fire(fx, true); },
});
