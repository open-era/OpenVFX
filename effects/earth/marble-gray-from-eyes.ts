import { defineEffect, ease } from '../../core/index.ts';
import { marbleGrayEyes, marbleGrayFace, marbleGrayStars, marbleGrayWash } from '../../shapes/marble-gray-from-eyes.ts';

const unit = (v: number) => Math.min(1, Math.max(0, v));

export default defineEffect({
  id: 'earth.marble-gray-from-eyes',
  title: 'Marble turns gray from the eyes',
  category: 'earth',
  use: 'Play centred on a carved marble face when a curse drains its painted colour to ash grey spreading outward from the eyes as the lids close.',
  find: {
    en: ['marble turning gray from eyes', 'grey spreading from the eyes across marble', 'marble face drains to gray', 'painted stone face greys from eyes', 'eyelids close as marble loses colour'],
    zh: ['大理石从眼睛开始变灰', '雕像眼睛变灰蔓延', '石像褪色成灰', '石像闭眼变灰', '灰色从眼睛扩散到石面'],
  },
  events: ['spell.cast', 'hit.heavy'],
  timing: 'once',
  duration: 3,
  extent: 1.7,
  extentMax: 2.45,
  kind: 'creep',
  objects: ['face'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 2.1, about: 'Half-size of the marble face in world units.' },
    reach: { default: 1.45, min: 0.5, max: 1.85, about: 'How far the grey creeps from the eyes across the face, in face half-sizes.' },
    spread: { default: 1.5, min: 0.8, max: 2, about: 'Seconds the grey takes to creep from the eyes across the marble.' },
    lid: { default: 1, min: 0.15, max: 1, about: 'How far the eyelids close as the colour drains; 0.15 leaves them nearly open.' },
    veins: { default: 1, min: 0.2, max: 1.8, about: 'Strength of the marble veining and painted pigment.' },
    mottle: { default: 0.55, min: 0.15, max: 1, about: 'Raggedness of the grey front as it spreads across the marble.' },
    count: { default: 12, min: 0, max: 36, about: 'Marble flakes shed as the stone drains; 0 for none.' },
    stars: { default: 0, min: 0, max: 16, about: 'Small stars across the face that open into glowing eyes; 0 for none.' },
  },
  variants: {
    starEyes: {
      about: 'A dark night slab where scattered stars open into glowing eyes while the lids stay half open.',
      colors: ['#22356e', '#070b22', '#8fe9ff', '#fff2bf'],
      params: { stars: 15, lid: 0.25, reach: 1.35, veins: 0.55, mottle: 0.35, count: 6, spread: 1.5 },
      glow: 1.6,
    },
    ashen: {
      about: 'A slow, heavy wash leaves a dense deep-grey stone with bold veins and a thick fall of dust.',
      colors: ['#b7a693', '#453d3a', '#e8dcc8', '#fff8ec'],
      params: { spread: 1.9, reach: 1.85, veins: 1.7, mottle: 0.95, count: 30 },
      speed: 0.85,
    },
    quickFreeze: {
      about: 'A brisk cold drain snaps the lids shut and sends the grey racing outward with icy colours and many flakes.',
      colors: ['#9ab8d8', '#2f3f60', '#dff3ff', '#ffffff'],
      params: { spread: 0.8, reach: 1.5, veins: 1.35, mottle: 0.3, count: 26 },
      speed: 1.2,
    },
    paintedIdol: {
      about: 'A brightly painted idol keeps its rouge and crimson border as the grey creeps only halfway across and the eyes stay mostly open.',
      colors: ['#f0b24a', '#8d3f38', '#e0475c', '#fff4dc'],
      params: { reach: 0.85, spread: 1.65, veins: 0.4, lid: 0.65, mottle: 0.25, count: 5 },
    },
  },
  build(fx) {
    const { radius, reach, spread, lid, veins, mottle, count, stars } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const dur = fx.duration;
    const phase = fx.rand.next();
    const starPhase = fx.rand.next();
    const erodeEnd = dur - 0.06;
    const erodeStart = Math.min(erodeEnd - 0.66, Math.max(0.2 + spread, erodeEnd - 1.4));
    const frontAt = (u: number) => reach * ease.inOut(unit((u * dur - 0.08) / spread));
    const erodeAt = (u: number) => ease.inOut(unit((u * dur - erodeStart) / Math.max(0.2, erodeEnd - erodeStart)));
    const fadeOut = (u: number) => 1 - ease.inOut(unit((u - 0.82) / 0.08));
    const openAt = (u: number) => 1 - lid * ease.inOut(unit((u * dur - 0.15) / (spread * 0.78)));
    const drainAt = (u: number) => unit((u * dur - 0.12) / (spread * 0.82));
    const starOpenAt = (u: number) => ease.inOut(unit((u * dur - 0.2) / Math.min(1.25, spread * 0.78)));
    const dustAt = Math.max(0.3, Math.min(erodeStart - 0.1, erodeEnd - 0.75 - 0.3));
    const dustEmit = Math.max(0.25, Math.min(1.25, erodeEnd - 0.75 - dustAt));

    fx.shape(marbleGrayFace, {
      name: 'face',
      dur,
      size: r,
      alpha: fadeOut,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      p: { veins, phase, erode: erodeAt },
    });
    fx.shape(marbleGrayWash, {
      name: 'gray',
      dur,
      size: r,
      alpha: fadeOut,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      p: { veins, phase, mottle, front: frontAt, erode: erodeAt },
    });
    fx.shape(marbleGrayEyes, {
      name: 'eyes',
      dur,
      size: r,
      alpha: fadeOut,
      color: 'core',
      color2: 'accent',
      color3: 'secondary',
      glow: 0.55,
      p: { open: openAt, drain: drainAt, erode: erodeAt, phase },
    });
    fx.shape(marbleGrayStars, {
      name: 'stars',
      dur,
      size: r,
      alpha: fadeOut,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.7,
      p: { count: Math.round(stars), open: starOpenAt, erode: erodeAt, phase: starPhase },
    });
    fx.sprites({
      name: 'dust',
      sprite: 'shard',
      count: Math.round(count) * fx.intensity,
      at: dustAt,
      emit: dustEmit,
      life: [0.45, 0.75],
      from: { shape: 'box', w: r * 0.95, h: r * 1.15 },
      dir: -Math.PI / 2,
      spread: 0.9,
      speed: [0.14 * k, 0.52 * k],
      gravity: 2,
      drag: 0.35,
      size: [0.042 * k, 0.08 * k],
      aspect: [1.2, 2.2],
      spin: [-5, 5],
      sizeOver: (u) => 1 - u * u,
      color: ['primary', 'accent', 'secondary'],
      glow: 0.2,
    });
    fx.sound('sweep', { at: 0.05, volume: 0.45, pitch: 0.62 });
    fx.sound('hiss', { at: 0.2 + spread * 0.3, volume: 0.26, pitch: 0.82 });
    fx.sound('pop', { at: erodeStart + 0.08, volume: 0.22, pitch: 0.5 });
  },
});
