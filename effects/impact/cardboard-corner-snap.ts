import { defineEffect, ease, fall } from '../../core/index.ts';
import { cardboardContact, cardboardSlab } from '../../shapes/impact-cardboard-corner-snap-depth.ts';

export default defineEffect({
  id: 'impact.cardboard-corner-snap',
  title: 'Cardboard corner snap',
  category: 'impact',
  use: 'Play at the foot of a standing punched cardboard cutout when its four scored corners buckle and snap off.',
  find: {
    en: ['cardboard cutout corners snapping', 'corrugated card breaking', 'snap off paper corners', 'die cut star', 'torn cardboard scraps'],
    zh: ['纸板剪影四角断裂', '瓦楞纸板崩角', '卡纸折断', '镂空星形纸板', '纸屑飞散'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 0.85,
  center: [0, 0.95],
  extent: 2.25,
  extentMax: 2.85,
  kind: 'debris',
  objects: ['board'],
  params: {
    width: { default: 2.15, min: 1.65, max: 2.65, about: 'Width of the unbroken card in world units.' },
    corner: { default: 0.23, min: 0.16, max: 0.3, about: 'Share of the width torn from each end of an edge.' },
    punch: { default: 0.22, min: 0.14, max: 0.29, about: 'Radius of the star punched through the centre, relative to card width.' },
    travel: { default: 0.26, min: 0.14, max: 0.33, about: 'Distance the tips spring out as a fraction of the width.' },
    twist: { default: 1.85, min: 0.55, max: 3.2, about: 'How far the tips turn in radians as they break free.' },
    tension: { default: 0.17, min: 0.1, max: 0.26, about: 'Seconds spent bending the corners before the break.' },
    fibres: { default: 6, min: 2, max: 11, about: 'Number of paper splinters ejected at each tear.' },
  },
  variants: {
    kraft: { about: 'A heavy packing board sheds thick brown wedges and a shower of fibres.', colors: ['#d79a51', '#713d23', '#ffe3a9'], params: { corner: 0.3, fibres: 11, tension: 0.25 } },
    ticket: { about: 'A small bright ticket loses just its tips with a quick click.', colors: ['#ff6273', '#8c2047', '#fff2c1'], params: { width: 1.7, corner: 0.16, tension: 0.1, fibres: 3 }, speed: 1.25 },
    pinwheel: { about: 'Wide spinning scraps fly off a large star opening in slow motion.', params: { punch: 0.29, travel: 0.33, twist: 3.2 }, speed: 0.76, parts: { fibres: { off: true } } },
  },
  build(fx) {
    const { width, corner, punch, travel, twist, tension, fibres } = fx.p as Record<'width' | 'corner' | 'punch' | 'travel' | 'twist' | 'tension' | 'fibres', number>;
    const size = width * Math.sqrt(fx.intensity);
    const grain = fx.rand.range(0, 1);
    const turn = fx.rand.range(-0.11, 0.11);
    const after = (u: number) => Math.max(0, (u * 0.82 - tension) / (0.82 - tension));
    const bend = (u: number) => Math.min(1, u * 0.82 / tension);
    const grow = (u: number) => size * (0.84 + 0.16 * ease.outCubic(bend(u)));
    const boardSize = (u: number) => grow(u) * (1 - 0.08 * Math.sin(10 * after(u)) * Math.exp(-5 * after(u))) * fall(0.42)(after(u));
    // The cutout stands upright on the floor: its quad is centred just high enough that its lowest rotated
    // corner (0.49 |sin turn| + 0.39 cos turn of the quad) sits a hair above the ground contact mark.
    const restUv = 0.49 * Math.abs(Math.sin(turn)) + 0.39 * Math.cos(turn);
    const gapY = size * 0.02;
    const standY = (half: number) => gapY + restUv * half;
    // 3D pose of the slab: a slight rest lean shows the cut edge, the punch presses the card back and the
    // break kicks it in a damped recoil; the loose tips fold, snap and tumble out of plane with the same
    // travel and twist, each drifting toward or away from the camera.
    const kick = (u: number) => { const a = after(u); return a <= 0 ? 0 : Math.exp(-5.5 * a) * Math.sin(9.5 * a); };
    const press = (u: number) => bend(u) * (1 - Math.min(1, after(u) * 7));
    const yaw = (u: number) => 0.15 + 0.08 * press(u) + 0.26 * kick(u);
    const pitch = (u: number) => 0.14 + 0.24 * press(u) + 0.34 * kick(u);
    const turnOut = (u: number) => Math.sqrt(Math.min(1, after(u) * 2.6));
    const tumble = (u: number) => 0.9 * turnOut(u) * Math.min(1.35, twist / 1.7);
    const depth = (u: number) => 0.14 * turnOut(u);
    const paper = { cut: corner, grain, tooth: 0.018, hole: punch };

    // ---- 1. Floor contact mark (`board`): the shadow and torn chads under the standing cutout (space: 'ground').
    fx.shape(cardboardContact, {
      name: 'board', space: 'ground', dur: 0.82, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      size: [(u) => boardSize(u) * 0.72, (u) => boardSize(u) * 0.23],
      p: {
        soft: 0.6, grain,
        dense: (u) => 0.72 + 0.28 * Math.max(0, 1 - after(u) * 5),
        spread: (u) => ease.out(after(u)),
        dust: (u) => Math.max(0, 1 - after(u) * 1.1),
      },
    });
    // ---- 2. The standing card (`board`): the punched star cutout, a tilted thick slab above the floor mark.
    fx.shape(cardboardSlab, {
      name: 'board', dur: 0.82, rot: turn, pos: (u) => [0, standY(boardSize(u))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      size: boardSize,
      p: { piece: 0, ...paper, yaw, pitch, thick: 0.07, cam: 3.4, tumble: 0, depth: 0 },
    });
    // ---- 3. Four scored tips (`corners`): attached while the corners bend, then loose slabs tumbling away in space.
    fx.shape(cardboardSlab, {
      name: 'corners', dur: 0.82, rot: turn, pos: (u) => [0, standY(grow(u))],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      size: grow, alpha: (u) => fall(0.78)(after(u)),
      p: {
        ...paper, piece: 1,
        shrink: (u) => fall(0.44)(Math.min(1, after(u) / 0.79)),
        fold: (u) => 1 - 0.56 * bend(u) ** 3 * (1 - Math.min(1, after(u) * 8)),
        gap: (u) => travel * ease.outCubic(after(u)),
        twist: (u) => twist * ease.out(after(u)),
        yaw, pitch, thick: 0.07, cam: 3.4, tumble, depth,
      },
    });
    // ---- 4. Paper splinters (`fibres`): ejected from each tear in a 3D ball through the card's depth, falling
    // with the scene's gravity and drifting with its wind. The planar `from` stays authored for the 2D projection.
    const snapLift = standY(size);
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const sx = x * (0.49 - corner / 2) * size;
      const sy = y * (0.39 - corner / 2) * size;
      const dir = Math.atan2(y, x) + turn;
      const px = sx * Math.cos(turn) - sy * Math.sin(turn);
      const py = snapLift + sx * Math.sin(turn) + sy * Math.cos(turn);
      fx.sprites({
        name: 'fibres', at: tension, sprite: 'shard', count: Math.round(fibres * fx.intensity),
        from: { shape: 'point', at: [px, py] },
        flight: {
          from3d: { shape: 'sphere', at: [px, py, 0], r: 0.06 * size },
          tilt: 0.2, dragZ: 3.7, flowZ: 0.16 * size,
        },
        dir, spread: 1.35, speed: [1.6, 4.3], gravity: 5, drag: 3.7, life: [0.22, 0.49],
        size: [0.052, 0.088], aspect: [1.55, 3.1], sizeOver: fall(0.32),
        color: ['core', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.feel({ at: tension, shake: 0.07 });
    fx.sound('hit', { at: tension, volume: 0.54 });
  },
});
