import { defineEffect } from '../../core/index.ts';
import { umbrellaCloth, umbrellaHook, umbrellaShade } from '../../shapes/umbrella-ripple.ts';

const duration = 2.4;
const seats = [
  [0, 0, 0], [-0.56, 0.78, 1], [0.56, -0.78, 1],
  [0.97, 0.62, 2], [-0.97, -0.62, 2],
] as const;

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.umbrella-ripple',
  title: 'Umbrellas opening in a ripple',
  category: 'ambient',
  use: 'Place at the centre of a crowd as the first drops of rain make umbrellas spring open in succession.',
  find: {
    en: ['umbrellas opening in ripple', 'umbrellas popping open', 'wave of unfolding parasols', 'crowd opening umbrellas in rain'],
    zh: ['雨伞依次撑开', '人群中接连开伞', '波浪式开伞', '雨伞展开投影'],
  },
  events: ['weather.thunder', 'spawn'],
  timing: 'once', duration, extent: 3.2, extentMax: 4.35,
  kind: 'wave', objects: ['handles', 'canopies'],
  params: {
    count: { default: 5, min: 1, max: 5, about: 'Number of umbrellas in the staggered crowd.' },
    radius: { default: 1, min: 0.76, max: 1.18, about: 'Size of the umbrellas and their cast shadows.' },
    spacing: { default: 1.96, min: 1.72, max: 2.3, about: 'Distance between neighbours in umbrella radii.' },
    delay: { default: 0.26, min: 0.12, max: 0.32, about: 'Seconds between successive pairs snapping open.' },
    unfurl: { default: 0.42, min: 0.25, max: 0.68, about: 'Seconds it takes each canopy to open.' },
    dome: { default: 0.76, min: 0.57, max: 0.91, about: 'Height of the open canopy above the pointed hem.' },
    scallop: { default: 0.115, min: 0.055, max: 0.19, about: 'Arch cut into the hem between adjacent ribs.' },
    grip: { default: 0.15, min: 0.1, max: 0.21, about: 'Bend radius of each hooked handle.' },
    shadow: { default: 0.91, min: 0.58, max: 1.24, about: 'Width of each spreading shadow relative to the cloth.' },
  },
  variants: {
    spreadingShadow: {
      about: 'One large umbrella opens slowly and casts a broad spreading shadow.',
      scale: 1.8, params: { count: 1, radius: 1.18, unfurl: 0.68, shadow: 1.24, grip: 0.19 },
      colors: ['#e64b46', '#952541', '#ffc46b', '#ffe5b3'],
    },
    backlitShelf: {
      about: 'A single dark parasol unfolds with a bright rim over a pool of cool shelf light.',
      scale: 1.85, colors: ['#354971', '#161b39', '#b2f5ff', '#f7ffff'],
      params: { count: 1, radius: 1.15, unfurl: 0.66, dome: 0.7, scallop: 0.09, grip: 0.19, shadow: 1.2 },
      parts: {
        handles: { colors: ['#597493', '#bcefff'] },
        shadows: { colors: ['#d2faff', '#4ec4ee'], size: 1.16 },
      },
    },
    boardwalk: {
      about: 'Three shallow striped beach parasols open in quick succession.',
      params: { count: 3, dome: 0.57, delay: 0.14, spacing: 2.25, scallop: 0.06 },
      colors: ['#29c0bd', '#1465a2', '#fff2ba'],
    },
    downpour: {
      about: 'A tight cluster of deep rain hoods snaps open almost at once.',
      params: { spacing: 1.75, dome: 0.9, delay: 0.12, unfurl: 0.25, radius: 0.89 },
      colors: ['#8472fc', '#462782', '#61ddfe'],
    },
  },
  build(fx) {
    const { count, radius, spacing, delay, unfurl, dome, scallop, grip, shadow } = fx.p as
      Record<'count' | 'radius' | 'spacing' | 'delay' | 'unfurl' | 'dome' | 'scallop' | 'grip' | 'shadow', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const shadeWidth = Math.round(count) === 1 ? shadow : shadow * Math.min(1, spacing / 2.55);
    const crowd = seats.slice(0, Math.round(count)).map(([x, y, row], i) => {
      const tilt = fx.rand.range(-0.13, 0.13);
      const size = r * (i === 0 ? 1.06 : fx.rand.range(0.92, 1));
      const start = 0.16 + row * delay + fx.rand.range(0, 0.045);
      const open = (u: number) => {
        const v = (u * duration - start) / unfurl;
        return smooth(v * 1.26) + 0.055 * Math.sin(Math.PI * smooth((v - 0.52) / 0.57));
      };
      const scale = (u: number) => size * smooth(u * duration / 0.16) *
        (1 - smooth((u * duration - 1.75 - row * 0.055) / 0.32));
      return { x: x * spacing * r, y: y * spacing * r, tilt, open, scale, i };
    }).sort((a, b) => b.y - a.y);

    for (const { x, y, scale, open } of crowd) {
      const z = -y * 0.48;
      fx.shape(umbrellaShade, {
        name: 'shadows', dur: duration, facing: [0, 0, 1],
        pos: u => [x + scale(u) * 0.09, y - scale(u) * (0.81 + grip * 0.85 + 0.08 * (shadow - 0.91)), z - 0.05 * r],
        size: u => scale(u) * shadeWidth, color: fx.recoloured('shadows', true) ? 'primary' : 'dark', color2: 'secondary',
        alpha: fx.look.solid > 0 ? 1 : 0.72, glow: 0,
        p: { spread: u => 0.16 + 0.84 * open(u), depth: u => 0.07 + 0.12 * open(u) },
      });
    }
    for (const { x, y, tilt, open, scale, i } of crowd) {
      const z = -y * 0.48;
      const rot = (u: number) => tilt * (1.25 - 0.65 * open(u));
      fx.shape(umbrellaHook, {
        name: 'handles', dur: duration, facing: [0, 0, 1], pos: [x, y, z], size: scale, rot, color: 'secondary', color2: 'accent', glow: 0, p: { grip },
      });
      fx.shape(umbrellaCloth, {
        name: 'canopies', dur: duration, facing: [0, 0, 1], pos: [x, y, z + 0.055 * r], size: scale, rot, glow: 0,
        color: i % 3 === 1 ? 'secondary' : 'primary', color2: i % 3 === 1 ? 'primary' : 'secondary',
        color3: 'accent', p: { open, dome, scallop },
      });
    }
    for (let i = 0; i <= Math.floor(Math.round(count) / 2); i++) {
      fx.sound('hit', { at: 0.18 + delay * i + unfurl * 0.73, volume: 0.15, pitch: 1.35 + 0.12 * i });
    }
  },
});
