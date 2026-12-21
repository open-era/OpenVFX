import { defineEffect, fall, fade, keys } from '../../core/index.ts';
import { popup } from '../../shapes/ambient-popup.ts';

export default defineEffect({
  id: 'ambient.picture-books',
  title: 'Pop-up village',
  category: 'ambient',
  use: 'A storybook opens on a pop-up scene: two pages spread and paper houses fold up in tiers from the gutter and click upright. Play it where the book lies, for a story intro or a chapter opening.',
  find: {
    en: ['pop-up book', 'storybook village', 'paper houses', 'book opens', 'picture book', 'folding paper town', 'pop up card', 'fairy tale intro'],
    zh: ['立体书', '绘本村庄', '纸房子', '翻开书页', '折纸小镇', '故事书开场'],
  },
  events: ['level.start', 'scene.change', 'chest.open'],
  timing: 'once',
  duration: 2.6,
  extent: 2.9,
  // At pageWidth 3.6 the spread is 3.6 each side of the gutter with a 6% margin; paper flecks drift a little past it.
  extentMax: 4.4,
  source: 'picture-books/spread-village',
  params: {
    houses: { default: 6, min: 3, max: 8, about: 'How many paper houses stand up, in a back and a front tier.' },
    foldAngle: { default: 90, min: 40, max: 100, about: 'The angle in degrees each house stands up to: 90 upright, 40 leaning low and squat.' },
    lockSpeed: { default: 1, min: 0.8, max: 2.2, about: 'How fast the houses swing up and click one after another: higher is a quick snap.' },
    houseSize: { default: 1, min: 0.7, max: 1.3, about: 'How tall each paper house is, as a share of the page height.' },
    pageWidth: { default: 2.6, min: 1.8, max: 3.6, about: 'How far each page reaches from the gutter, in units.' },
    pageHeight: { default: 1.7, min: 1.2, max: 2.2, about: 'Half the height of the pages, in units.' },
    clicks: { default: 14, min: 0, max: 30, about: 'How many small sparks pop where the houses click into place; 0 for none.' },
    flecks: { default: 10, min: 0, max: 24, about: 'How many flecks of paper drift down over the book; 0 for none.' },
  },
  variants: {
    nursery: {
      about: 'Pastel nursery colours: soft pink, mint and butter yellow houses on a cream page.',
      colors: { secondary: '#c9b8a0', primary: '#ff9fbf', accent: '#7fe0c0', core: '#fff1c2' },
    },
    midnight: {
      about: 'A night-time story: indigo pages and houses with warm golden roofs.',
      colors: { secondary: '#27316b', primary: '#ffc857', accent: '#6c7be0', core: '#e8ecff' },
    },
    hamlet: {
      about: 'A crowded hamlet of many small houses that snap up fast, with plenty of sparks.',
      params: { houses: 8, houseSize: 0.7, lockSpeed: 1.8, clicks: 26 },
    },
    tower: {
      about: 'Tall, narrow paper towers that stand a little past upright on wide pages, with no flecks.',
      params: { houses: 4, houseSize: 1.3, foldAngle: 100, pageWidth: 3.2, flecks: 0, lockSpeed: 0.9 },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const PW = fx.p.pageWidth * k;
    const PH = fx.p.pageHeight * k;
    const D = 2.6;
    const win = 0.45 / fx.p.lockSpeed;
    const t0 = 0.1;
    const t1 = t0 + win;
    const back = Math.max(t1 + 0.05, 0.4);
    const size: [number, number] = [PW * 1.06, PH * 1.1];
    const coverSize: [number, number] = [PW * 1.09, PH * 1.13];
    const spread = keys([0, 0], [0.03, 0], [0.14, 1], [0.84, 1], [0.95, 0], [1, 0]);
    const pageFacing: [number, number, number] = [0, 0.68, 0.73];
    const backZ = 0.04 * PH;
    const frontZ = 0.56 * PH;
    const roofLead = 0.024 + fx.rand.next() * 0.008;
    const thickness = 0.1;
    const common = {
      mode: 0, spread, pw: PW, ph: PH, houses: Math.round(fx.p.houses), size: fx.p.houseSize * PH * 0.8,
      fold: (fx.p.foldAngle * Math.PI) / 180, order: 0.5, tier: 0,
      reveal: keys([0, 0], [t0, 0], [t1, 1], [1, 1]), leave: keys([0, 0], [back, 0], [0.84, 1], [1, 1]),
    };
    const solidA = fx.look.solid > 0 ? 1 : 0.8;

    // Hardcover backing behind the tilted open pages so the book reads as a solid object from the side.
    fx.shape(popup, {
      name: 'pages', dur: D, pos: [0, -0.1, -0.11], facing: pageFacing, size: coverSize,
      color: 'secondary', color2: 'primary', alpha: keys([0, solidA], [0.94, solidA], [1, 0]), glow: 0,
      p: { ...common, mode: 0 },
    });
    // The two pages, tilted open from the gutter and closing again at the end.
    fx.shape(popup, {
      name: 'pages', dur: D, pos: [0, 0, 0], facing: pageFacing, size,
      color: 'core', color2: 'secondary', alpha: keys([0, solidA], [0.94, solidA], [1, 0]), glow: 0.2,
      p: { ...common, mode: 0 },
    });
    // Back and front tiers of paper houses stand upright directly on the tilted pages at separate depths,
    // each with a rear paper backing for thickness in 3D while 2D projects both tiers unchanged.
    const drawTier = (tier: 1 | 2, z: number): void => {
      const aHouse = keys([0, 1], [0.96, 1], [1, 0]);
      fx.shape(popup, {
        name: 'walls', dur: D, pos: [0, 0, z - thickness], facing: 'upright', size,
        color: 'secondary', color2: 'primary', color3: 'accent', alpha: aHouse, glow: 0,
        p: { ...common, mode: 1, tier },
      });
      fx.shape(popup, {
        name: 'roofs', dur: D, pos: [0, 0, z - thickness], facing: 'upright', size,
        color: 'secondary', color2: 'primary', color3: 'accent', alpha: aHouse, glow: 0,
        p: { ...common, mode: 2, tier },
      });
      fx.shape(popup, {
        name: 'walls', dur: D, pos: [0, 0, z], facing: 'upright', size,
        color: 'accent', color2: 'primary', color3: 'accent', alpha: aHouse, glow: 0,
        p: { ...common, mode: 1, tier },
      });
      fx.shape(popup, {
        name: 'roofs', dur: D, pos: [0, 0, z + roofLead], facing: 'upright', size,
        color: 'secondary', color2: 'primary', color3: 'accent', alpha: aHouse, glow: 0,
        p: { ...common, mode: 2, tier },
      });
    };
    drawTier(1, backZ);
    drawTier(2, frontZ);

    // The click: sparks at the foot of the houses as they lock in place.
    if (fx.p.clicks >= 1) {
      fx.sprites({
        name: 'clicks', sprite: 'spark', at: D * (t0 + 0.3 * win), count: fx.p.clicks * fx.intensity, emit: D * win * 0.7, life: [0.2, 0.4],
        from: { shape: 'line', from: [-PW * 0.8, -0.5 * PH], to: [PW * 0.8, -0.5 * PH] }, dir: Math.PI / 2, spread: 2.4,
        speed: [1, 2.8], drag: 4, gravity: 6, size: [0.05, 0.09], aspect: [1.5, 3], sizeOver: fall(0.3),
        color: ['core', 'accent', 'primary'], glow: 0.8,
        depthOffset: (p) => (p.r[3] < 0.5 ? frontZ : backZ) + (p.r[2] - 0.5) * 0.35,
      });
    }

    // Flecks of paper that flutter down over the pages.
    if (fx.p.flecks >= 1) {
      fx.sprites({
        name: 'flecks', sprite: 'shard', at: 0.25, count: fx.p.flecks * fx.intensity, emit: 0.9, life: [0.6, 1.1],
        from: { shape: 'box', w: 2 * PW * 0.9, h: PH }, dir: -Math.PI / 2, spread: 1.2, speed: [0.1, 0.5], drag: 1.2, gravity: 0.8,
        size: [0.06, 0.11], aspect: [1, 1.6], rot: [0, 6.28], spin: [-5, 5], sizeOver: fade(0.15, 0.35),
        color: ['primary', 'accent', 'secondary', 'core'], glow: 0.2,
        depthOffset: (p) => (p.r[3] - 0.35) * 1.4 * PH,
      });
    }

    fx.light({ name: 'light', dur: 0.4, at: D * t0, color: 'primary', intensity: fall(0), radius: 3 });
    fx.feel({});
    fx.sound('pop');
  },
});
