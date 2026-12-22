import { defineEffect } from '../../core/index.ts';
import { wovenPick } from '../../shapes/woven-pick.ts';

type Loom = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function weave(fx: Loom, calm: boolean) {
  const { width, height, rows, threads, weight, buildTime } = fx.p as Record<'width' | 'height' | 'rows' | 'threads' | 'weight' | 'buildTime', number>;
  const count = Math.round(rows);
  const k = Math.sqrt(fx.intensity);
  const size = width * k;
  const duration = 1.8;
  const finish = 0.93;
  const cloth = {
    rows: count, threads: Math.round(threads), height, weight, calm: calm ? 1 : 0,
  };
  const bands = {
    ...cloth,
    progress: (u: number) => (count + 0.5) * u * finish / buildTime,
    release: (u: number) => count * Math.max(0, u * finish - 0.69) / (finish - 0.69),
  };
  // End the layers as well as the woven mask, including when a game swaps in a sprite.
  const unwind = (u: number) => Math.min(1, (1 - u) * count * 4);
  fx.shape(wovenPick, {
    name: 'stripes', dur: duration * finish, pos: [0, 0, -0.05 * k], facing: 'upright', size, color: 'primary', color2: 'accent', color3: 'core',
    p: { ...bands, pass: 0 }, glow: 0.12, alpha: unwind,
  });
  fx.shape(wovenPick, {
    name: 'warp', dur: duration * finish, pos: [0, 0, 0.03 * k], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'secondary',
    p: { ...bands, pass: 1 }, glow: 0.06, alpha: unwind,
  });
  if (!calm) {
    fx.shape(wovenPick, {
      name: 'shuttle', dur: duration * buildTime, pos: [0, 0, 0.11 * k], facing: 'upright', size, color: 'core', color2: 'accent',
      p: { ...cloth, progress: u => (count + 0.5) * u, pass: 2 }, glow: 0.85,
    });
  }
  fx.sound('pickup' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.woven-stripes',
  title: 'Bright woven stripes stacking up',
  category: 'light',
  use: 'Play at the centre of a crafting reward as bright threads weave a striped swatch from the bottom up.',
  find: {
    en: ['bright woven stripes stacking up', 'loom weaving', 'interlaced yarn bands', 'striped cloth forming', 'weft and warp', 'textile crafting reward'],
    zh: ['明亮编织条纹逐层向上堆叠', '织布机', '经纬交织', '彩带编织', '纺织合成奖励'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 1.8, extent: 1.85, extentMax: 2.4,
  kind: 'sweep', objects: [],
  params: {
    width: { default: 1.85, min: 1.2, max: 2.4, about: 'Set the reach of the loom on either side of the centre.' },
    height: { default: 0.58, min: 0.4, max: 0.78, about: 'Set the height of the finished stack relative to its width.' },
    rows: { default: 6, min: 4, max: 9, about: 'Choose how many alternating bands the shuttle lays down.' },
    threads: { default: 11, min: 7, max: 17, about: 'Set the number of upright warp threads crossing the bands.' },
    weight: { default: 0.58, min: 0.35, max: 0.84, about: 'Set the share of each crossing covered by the raised thread.' },
    buildTime: { default: 0.57, min: 0.34, max: 0.68, about: 'Choose the fraction of the play spent building the cloth before it holds.' },
  },
  variants: {
    brocade: { about: 'Dense gold and plum silk forms a tall panel for a rare reward.', colors: ['#ffd160', '#922965', '#ff713f'], params: { rows: 9, height: 0.76, threads: 17, weight: 0.7 } },
    sash: { about: 'Four broad turquoise bands make a quick, narrow sash for a combo.', colors: ['#32f3cc', '#15659f', '#b6ff79'], params: { rows: 4, height: 0.4, buildTime: 0.37 }, speed: 1.25 },
    basket: { about: 'Heavy, widely spaced reeds cross slowly for a rustic crafting cue.', colors: ['#f5b752', '#b74b21', '#ffe393'], params: { threads: 7, weight: 0.82, buildTime: 0.67 }, speed: 0.8 },
  },
  build(fx) { weave(fx, false); },
  reduced(fx) { weave(fx, true); },
});
