import { defineEffect, ease } from '../../core/index.ts';
import { rollerChain } from '../../shapes/bike-chain-rust.ts';

export default defineEffect({
  id: 'tech.bike-chain-rust',
  title: 'Bike chain rust',
  category: 'tech',
  use: 'Centre on the slack run of a bicycle chain to show rust taking hold at each rivet and spreading across the plates.',
  find: {
    en: ['rust spreading along bike links', 'bicycle chain rust', 'roller chain corrosion', 'rusty drivetrain', 'oxidation creeping from rivet to rivet'],
    zh: ['自行车链条生锈', '锈迹沿链节蔓延', '滚子链腐蚀', '车链氧化', '链条锈斑'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 3.2, extent: 2.5, extentMax: 3.25,
  kind: 'creep', objects: ['plates'],
  params: {
    links: { default: 5, min: 3, max: 8, about: 'Number of links between the two end pins.' },
    length: { default: 2.5, min: 1.7, max: 3.25, about: 'Half-length of the chain frame in world units.' },
    gauge: { default: 0.36, min: 0.29, max: 0.41, about: 'Plate end radius as a fraction of the pin spacing.' },
    pin: { default: 0.155, min: 0.105, max: 0.205, about: 'Rivet radius as a fraction of the pin spacing.' },
    sag: { default: 0.34, min: 0.06, max: 0.64, about: 'Bow of the slack section between the ends.' },
    grain: { default: 4.5, min: 2.2, max: 8, about: 'Number of oxide clusters per link pitch.' },
    cover: { default: 0.79, min: 0.52, max: 1, about: 'How much clean metal is buried under the rust.' },
    spreadTime: { default: 0.64, min: 0.38, max: 0.73, about: 'Fraction of the play spent travelling down the chain.' },
  },
  variants: {
    seized: {
      about: 'A short, slack section with heavy flakes and deeply corroded pins.',
      colors: ['#cc6222', '#521e10', '#ffb440', '#ebeff0'],
      params: { links: 3, gauge: 0.41, pin: 0.19, sag: 0.61, cover: 1, grain: 3 },
    },
    roadSalt: {
      about: 'Fine amber specks race along a taut narrow racing chain after a salty ride.',
      params: { links: 8, sag: 0.08, gauge: 0.31, grain: 7.6, cover: 0.59, spreadTime: 0.41 },
      parts: { rust: { colors: ['#f5aa48', '#98401d', '#ffe1ac'] } },
    },
    verdigris: {
      about: 'Slow turquoise blooms spread across the brass links of an old mechanism.',
      params: { links: 4, spreadTime: 0.72, grain: 2.35, sag: 0.18 }, speed: 0.74,
      colors: ['#40bd9e', '#11453d', '#bcf1bf', '#ffde92'],
      parts: { plates: { colors: ['#99662c', '#613711', '#f7cb62'] } },
    },
  },
  build(fx) {
    const { links, length, gauge, pin, sag, grain, cover, spreadTime } = fx.p as Record<
      'links' | 'length' | 'gauge' | 'pin' | 'sag' | 'grain' | 'cover' | 'spreadTime', number>;
    const count = Math.round(links);
    const reach = length * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(Math.min(1, u / 0.1))
      * ease.inOut(Math.max(0, Math.min(1, (0.98 - u) / 0.16)));
    const pose = { size, rot: -0.34, dur: fx.duration, glow: 0 };
    const p = {
      links: count, gauge, pin, sag, grain, cover, salt: fx.rand.range(1, 31),
      steel: fx.recoloured('plates') ? 0 : 1,
      front: (u: number) => (count + 1.6) * Math.max(0, Math.min(1, (u - 0.07) / spreadTime)) - 0.43,
    };
    fx.shape(rollerChain, {
      ...pose, name: 'plates', color: fx.recoloured('plates') ? 'accent' : 'core',
      color2: 'secondary', color3: 'primary', p: { ...p, layer: 0 },
    });
    fx.shape(rollerChain, {
      ...pose, name: 'rust', color: fx.recoloured('rust') ? 'primary' : 'gold',
      color2: fx.recoloured('rust') ? 'secondary' : 'bad', color3: 'accent', p: { ...p, layer: 1 },
    });
    fx.shape(rollerChain, {
      ...pose, name: 'flakes', color: fx.recoloured('flakes') ? 'accent' : 'gold',
      color2: fx.recoloured('flakes') ? 'secondary' : 'bad', color3: fx.recoloured('flakes') ? 'primary' : 'gold',
      p: { ...p, layer: 2 },
    });
    fx.sound('hit', { at: 0.26, pitch: 1.38, volume: 0.13 });
    fx.sound('hit', { at: fx.duration * (0.07 + spreadTime), pitch: 0.76, volume: 0.18 });
  },
});
