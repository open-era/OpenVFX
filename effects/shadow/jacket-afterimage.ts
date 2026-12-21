import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { jacketCut, jacketWall } from '../../shapes/jacket-afterimage.ts';

const duration = 3.4;
const across = (u: number, start: number, end: number) => ease.smooth(clamp01((u - start) / (end - start)));

export default defineEffect({
  id: 'shadow.jacket-afterimage', title: 'Lingering jacket shadow', category: 'shadow',
  use: 'Play at the centre of a lit wall when a jacket is lifted off a peg but its shadow stays behind.',
  find: {
    en: ['jacket leaves lingering wall shadow', 'coat taken off hook leaves its silhouette', 'garment shadow stays behind', 'haunted coat peg', 'jacket afterimage on brick wall'],
    zh: ['夹克移走后墙上残留的影子', '外套取下后衣影不散', '墙上留下衣服的剪影', '挂衣钩下的残影'],
  },
  timing: 'once', duration, events: ['spawn'], extent: 2.2, extentMax: 3.2,
  kind: 'shadow', objects: ['wall', 'jacket'],
  params: {
    radius: { default: 2.2, min: 1.45, max: 3.2, about: 'Radius of the illuminated wall patch in units.' },
    reach: { default: 0.87, min: 0.64, max: 0.96, about: 'Size of the jacket relative to the pool of light.' },
    flare: { default: 0.25, min: 0.15, max: 0.35, about: 'Outward slope of the hanging sleeves.' },
    cast: { default: 0.11, min: 0.035, max: 0.2, about: 'Sideways offset of the shadow from the peg.' },
    feather: { default: 0.043, min: 0.012, max: 0.095, about: 'Spread of the shadow edge on the masonry.' },
    pull: { default: 0.26, min: 0.17, max: 0.35, about: 'Fraction of the play spent lifting and pulling away the coat.' },
    linger: { default: 0.67, min: 0.56, max: 0.77, about: 'Fraction of the play before the abandoned outline starts dissolving.' },
    grain: { default: 0.64, min: 0.22, max: 1, about: 'Relief of the brick joints and plaster under the shadow.' },
  },
  variants: {
    moonlight: { about: 'A broad winter coat leaves a long, soft blue shadow in moonlight.',
      colors: ['#719cef', '#31306e', '#d0f6ff'], params: { reach: 0.96, flare: 0.35, feather: 0.087, linger: 0.76 }, speed: 0.81 },
    snatched: { about: 'A red jacket whips off the peg, leaving a sharp print in the lamplight.',
      colors: ['#ed462d', '#642244', '#ffcf73'], params: { pull: 0.17, cast: 0.19, feather: 0.014, linger: 0.57 }, speed: 1.24 },
    smallCoat: { about: 'A small narrow coat slips away from a low hook on a rough wall.',
      params: { reach: 0.65, flare: 0.16, grain: 0.99, pull: 0.34, cast: 0.05 }, hue: 85 },
  },
  build(fx) {
    const { radius, reach, flare, cast, feather, pull, linger, grain } = fx.p as Record<
      'radius' | 'reach' | 'flare' | 'cast' | 'feather' | 'pull' | 'linger' | 'grain', number>;
    const drape = fx.rand.range(-0.048, 0.048);
    const direction = fx.rand.sign();
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const light = (u: number) => across(u, 0, 0.11) * (1 - across(u, 0.8, 0.975));
    const reveal = flat ? light : 1;
    const size = radius * Math.sqrt(fx.intensity);
    const plane = { dur: duration, glow: 0, size: flat ? (u: number) => size * (1 - across(u, 0.88, 0.975)) : size,
      alpha: flat ? 1 : light };
    const release = (u: number) => across(u, 0.14, 0.14 + pull);
    const tug = (u: number) => Math.sin(Math.PI * release(u));
    const surface = { reach, flare, cast, feather, grain, reveal };
    fx.shape(jacketWall, { ...plane, name: 'wall', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { grain, reveal, peg: 0.609 * reach - 0.005 } });
    fx.shape(jacketCut, { ...plane, name: 'shadow', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...surface, projected: 1, bend: drape, melt: u => across(u, linger, 0.925) } });
    fx.shape(jacketCut, { ...plane, name: 'jacket', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...surface, bend: u => drape + (calm ? 0 : 0.18 * direction * tug(u)),
        turn: u => calm ? 0 : -direction * 0.22 * tug(u),
        travel: u => direction * (calm ? 0.12 : 1.96) * release(u) ** 1.55,
        lift: u => (calm ? 0.05 : 0.19) * across(u, 0.14, 0.14 + pull * 0.44),
        melt: calm ? release : 0 } });
    fx.sound('whoosh', { at: duration * (0.14 + pull * 0.23), pitch: 0.82, volume: 0.19 });
  },
});
