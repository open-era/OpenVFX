import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hammockPlanks, hammockPlankPost, hammockPlankShadow } from '../../shapes/swinging-hammock-planks.ts';

const PERIOD = 3;
type Controls = 'span' | 'postHeight' | 'boards' | 'grain' | 'arc' | 'sag' | 'cloth' | 'fringe' | 'bob';

/** One builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx<Controls>): void {
  const { span, postHeight, boards, grain, arc, sag, cloth, fringe, bob } = fx.p;
  const calm = fx.reduced === true;
  const motion = calm ? 0.2 : 1;
  const phase = fx.rand.range(0, TAU);
  const cut = fx.rand.range(0.5, 24);
  // Floor-contact quad half-size: holds the deck, both posts and the whole swing of the shadow.
  const S = span * 1.36 + 0.4;
  const tieY = 0.05; // uv: anchor line across the deck
  const tieWorldY = tieY * S;
  const close = { size: (u: number): number => Math.max(0, 1 - u * 1.24) ** 2 };
  const postClose = { size: (u: number): number => Math.max(0, 1 - u * 3.6) ** 2 };

  // 1. The timber deck laid on the floor: boards under the whole scene.
  fx.shape(hammockPlanks, {
    name: 'planks', space: 'ground', size: S, glow: 0, close,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rows: Math.round(boards), grain, cut },
  });

  // 2. The hammock's cast shadow sliding and rocking across the planks, with fringe and post shadows.
  fx.shape(hammockPlankShadow, {
    name: 'shadow', space: 'ground', pos: [0, 0, 0.015], size: S, glow: 0, close,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      tie: span / S,
      tieY,
      sag: sag / S,
      half: cloth * 0.5 / S,
      swing: (arc * span * motion) / S,
      rock: arc * 0.24 * motion,
      bob: (bob * motion) / S,
      fringe: fringe / S,
      phase,
      flex: calm ? 0.35 : 1,
      tint: fx.recoloured('shadow', true) ? 1 : 0.115,
      spacing: 0.19 / S,
      tw: 0.04 / S,
      knotR: 0.115 / S,
      postLen: 0.62 / S,
    },
  });

  // 3. The two anchor posts standing upright on the deck at either end of the hammock.
  const postR = postHeight * 0.55;
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'posts', geometry: 'column', pos: [side * span, tieWorldY, 0], size: postHeight, count: 1,
      variation: 0, rot: 0, tilt: 0, alpha: 1,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.03,
      fallback: {
        shape: hammockPlankPost,
        spec: {
          name: 'posts', pos: [side * span, postHeight * 0.5], size: [postR, postHeight * 0.5],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
          p: { side, band: 0.64 }, close: postClose,
        },
      },
      close: postClose,
    });
  }

  // A soft breeze through the planks as the hammock keeps swinging.
  fx.sound('wind', { loop: true, pitch: 0.62, volume: 0.14 + 0.1 * arc });
}

export default defineEffect({
  id: 'shadow.swinging-hammock-planks',
  title: 'Swinging hammock shadow on planks',
  category: 'shadow',
  use: 'Place on a timber deck below a hanging hammock to cast its sagging, swaying silhouette across the floorboards.',
  find: {
    en: ['swinging hammock shadow on planks', 'hammock silhouette swaying over floorboards', 'hammock cast shadow on a wooden deck', 'porch hammock shadow moving across planks'],
    zh: ['木板上来回摆动的吊床影子', '木地板上摇晃的吊床投影', '吊床在甲板上的影子', '摇摆吊床的阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2.51,
  extentMax: 2.92,
  kind: 'shadow',
  objects: ['planks', 'posts'],
  params: {
    span: { default: 1.55, min: 1.15, max: 1.85, about: 'Half the distance between the two anchor posts in floor units.' },
    postHeight: { default: 1.15, min: 0.8, max: 1.4, about: 'Height of each anchor post above the deck.' },
    boards: { default: 6, min: 4, max: 9, about: 'Number of planks across the deck.' },
    grain: { default: 0.55, min: 0.1, max: 0.95, about: 'Contrast of the wood grain and knots in each plank.' },
    arc: { default: 0.26, min: 0.08, max: 0.32, about: 'Share of the half-span the hammock belly sweeps to either side.' },
    sag: { default: 0.72, min: 0.45, max: 0.88, about: 'How far the hammock belly hangs below the anchor line.' },
    cloth: { default: 0.62, min: 0.42, max: 0.78, about: 'Width of the cloth at the middle of the hammock.' },
    fringe: { default: 0.18, min: 0.0, max: 0.3, about: 'Length of the fringe tassels along the lower hem; 0 for a plain hem.' },
    bob: { default: 0.08, min: 0.0, max: 0.18, about: 'Lift of the hammock at each turning point as the ropes stretch; 0 keeps it level.' },
  },
  variants: {
    lazyAfternoon: { about: 'A slow, heavy hammock sways over warm sunlit planks while the fringe barely stirs.',
      speed: 0.7, colors: ['#d59a5a', '#5e3320', '#ffe0b0'], params: { arc: 0.12, sag: 0.86, cloth: 0.74, fringe: 0.24, span: 1.7, bob: 0.05 } },
    breezy: { about: 'A light hammock with a narrow cloth and long fluttering fringe swings fast over pale teal boards.',
      speed: 1.4, colors: ['#5fd2b8', '#1e5f5c', '#d6fff2'], params: { arc: 0.28, cloth: 0.46, fringe: 0.29, boards: 8, bob: 0.11, span: 1.45 } },
    moonlit: { about: 'A cool moonlit hammock shadow hangs deep and drifts slowly across broad silver planks.',
      speed: 0.75, colors: ['#8ba0d8', '#232a56', '#d5e6ff'], params: { arc: 0.19, sag: 0.84, cloth: 0.68, grain: 0.3, fringe: 0.15, span: 1.8 } },
    weathered: { about: 'A heavily grained grey deck of many narrow planks with a stubby post and a short hammock.',
      speed: 1.1, colors: ['#9d8a6e', '#3d332a', '#e3d2b2'], params: { boards: 9, grain: 0.93, span: 1.35, cloth: 0.52, postHeight: 0.9 } },
  },
  build: make,
  reduced: make,
});
