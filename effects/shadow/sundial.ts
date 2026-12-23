import { defineEffect, keys } from '../../core/index.ts';
import { dialPin, dialShade, solarHours, sunPlate } from '../../shapes/sundial.ts';

type DialFx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function draw(fx: DialFx, calm: boolean) {
  const { radius, count, rim, depth, reach, foot, sweep, softness } = fx.p as Record<'radius' | 'count' | 'rim' | 'depth' | 'reach' | 'foot' | 'sweep' | 'softness', number>;
  const span = sweep * (calm ? 0.18 : 1);
  const start = Math.PI * 0.5 + span * 0.5;
  const bearing = (u: number) => start - span * (u + 0.035 * Math.sin(6.2831853 * u));
  const open = keys([0, 0], [0.025, 0.86], [0.06, 1], [0.925, 1], [0.96, 0.83], [0.99, 0]);
  const scale = radius * Math.sqrt(fx.intensity);
  const body = { dur: 7, size: (u: number) => scale * open(u), glow: 0 };
  fx.shape(sunPlate, {
    ...body, name: 'plate', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rim, bearing },
  });
  fx.shape(solarHours, {
    ...body, name: 'hours', color: 'secondary', color2: 'accent', color3: 'core',
    p: { count: Math.round(count), depth, rim },
  });
  fx.shape(dialShade, {
    ...body, name: 'shadow', color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'secondary',
    p: { bearing, foot, softness, reach: u => reach * (1 - 0.33 * Math.sin(bearing(u))) },
  });
  fx.shape(dialPin, {
    ...body, name: 'fin', color: 'accent', color2: 'secondary', color3: 'core',
    p: { foot, bearing },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'shadow.sundial',
  title: 'Creeping sundial shadow',
  category: 'shadow',
  use: 'Centre on a time puzzle to show a long shadow shortening at noon and creeping on toward dusk.',
  find: {
    en: ['slow creeping dial shadow', 'sundial shadow', 'sun clock', 'time passing', 'gnomon shadow', 'shifting sunlight'],
    zh: ['日晷', '缓慢移动的晷影', '日影西移', '时光流逝'],
  },
  events: [],
  timing: 'once',
  duration: 7,
  extent: 1.9,
  extentMax: 2.6,
  kind: 'shadow',
  objects: ['plate', 'hours', 'fin'],
  params: {
    radius: { default: 1.8, min: 1.15, max: 2.5, about: 'Half size of the dial and its cast shadow.' },
    count: { default: 12, min: 6, max: 20, about: 'Number of hour diamonds around the face.' },
    rim: { default: 0.12, min: 0.07, max: 0.21, about: 'Width of the bevel around the plate.' },
    depth: { default: 0.15, min: 0.09, max: 0.23, about: 'How far the hour marks cut into the face.' },
    reach: { default: 0.86, min: 0.55, max: 0.9, about: 'Length of the shadow at the horizon.' },
    foot: { default: 0.25, min: 0.16, max: 0.34, about: 'Height of the raised fin and width of its shadow.' },
    sweep: { default: 2.8, min: 1.1, max: 3, about: 'Radians the shadow travels from morning to evening.' },
    softness: { default: 0.055, min: 0.014, max: 0.11, about: 'Spread of the penumbra as it leaves the pin.' },
  },
  variants: {
    equinox: { about: 'A brass dial with widely spaced marks follows the full arc of the sun.', colors: ['#e6aa51', '#4c2934', '#a75027', '#fff1c5'], params: { count: 8, sweep: 3, depth: 0.22 } },
    highNoon: { about: 'A short shadow inches across a fine silver watch face at midday.', colors: ['#aec6d4', '#273654', '#4367ae', '#fffdeb'], params: { sweep: 1.2, reach: 0.62, count: 18, rim: 0.08 }, speed: 0.75 },
    eclipse: { about: 'A broad shadow races across a violet dial with a heavy rim.', colors: ['#9d69cc', '#1d0934', '#fab763', '#ead4ff'], params: { foot: 0.34, rim: 0.2, count: 6, reach: 0.9 }, speed: 1.8 },
    stakeSunset: {
      about: 'A lone stake and its long, narrow shadow stretch across bare ground in low sunset light.',
      colors: ['#f2a14b', '#3b1b3e', '#d9552c', '#ffe9b5'],
      parts: { plate: { off: true }, hours: { off: true }, fin: { size: 1.5 } },
      params: { reach: 0.9, foot: 0.24, sweep: 3, softness: 0.09 },
      speed: 0.85,
    },
    deckNoon: {
      about: 'A broad plank-like shadow on a weathered wooden deck pulls in to its shortest point at midday, then stretches back out.',
      colors: ['#c79a66', '#261c14', '#8a623a', '#fbf0d6'],
      parts: { fin: { size: 1.45 } },
      params: { reach: 0.9, foot: 0.34, softness: 0.075, sweep: 3, depth: 0.12, rim: 0.09, count: 16 },
      speed: 0.8,
    },
    litHours: {
      about: 'A dark stone dial whose hour marks glow like lit lamps while the long shadow creeps around them.',
      parts: {
        plate: { colors: { primary: '#2a2238', secondary: '#17121f', accent: '#4a3c66' } },
        hours: { colors: { secondary: '#ffcf5c', accent: '#ffe9b0', core: '#fffdf0' }, glow: 1.5 },
        shadow: { colors: { dark: '#050408', secondary: '#0d0a14' } },
        fin: { colors: { accent: '#ffd166', secondary: '#c9791e', core: '#fff3c4' } },
      },
      params: { depth: 0.2, rim: 0.15, count: 12, sweep: 2.8, reach: 0.86 },
      speed: 0.9,
      glow: 1.35,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
