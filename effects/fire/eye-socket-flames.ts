import { defineEffect, keys } from '../../core/index.ts';
import { socketBone, socketCast, socketFire, socketCinders } from '../../shapes/eye-socket-flames.ts';

export default defineEffect({
  id: 'fire.eye-socket-flames',
  title: 'Eye socket flames',
  category: 'fire',
  use: 'Center between the eyes of an undead foe to light its sockets and cast flickering shadows below the cheekbones.',
  find: {
    en: ['eye socket flames cast shadows', 'burning skull eyes', 'ghost fire in hollow eyes', 'undead gaze', 'flickering cheekbone shadows'],
    zh: ['眼窝火焰投下阴影', '骷髅眼眶鬼火', '燃烧双眼', '亡灵凝视', '颧骨投影'],
  },
  events: ['spell.cast'],
  timing: 'loop', duration: 2, release: 0.42,
  extent: 1.42, extentMax: 1.76, elemental: true,
  kind: 'flame', objects: ['skull'],
  params: {
    radius: { default: 1, min: 0.7, max: 1.2, about: 'Size of the skull and distance between the two fires.' },
    height: { default: 1, min: 0.65, max: 1.26, about: 'Reach of the tallest tongue above each eye.' },
    width: { default: 1, min: 0.68, max: 1.22, about: 'Width of each fire at the socket rim.' },
    curl: { default: 1, min: 0.3, max: 1.55, about: 'Sideways curl of the tips and swing of the shadows.' },
    shadow: { default: 1, min: 0.55, max: 1.25, about: 'Length of the two shadows cast by the cheekbones.' },
    heat: { default: 0.72, min: 0.24, max: 1, about: 'Strength of the light spilling across the brow and cheeks.' },
    count: { default: 4, min: 2, max: 7, about: 'Number of bright flecks along each fire.' },
  },
  variants: {
    infernal: { about: 'High orange flames throw long shadows when a foe enrages.', colors: ['#ff6321', '#94172e', '#ffbd39', '#fff7c2'], params: { height: 1.22, shadow: 1.24, curl: 1.45, count: 7 }, speed: 1.2 },
    witchfire: { about: 'Thin green wisps twist out of the eyes of a restless spirit.', colors: ['#40ffc2', '#145268', '#acff42', '#ecfff8'], params: { width: 0.7, curl: 1.5, heat: 0.48 }, speed: 0.72 },
    embers: { about: 'Low crimson coals smoulder in the sockets of a dormant guardian.', colors: ['#e73926', '#651544', '#ffa04e', '#ffdac3'], params: { height: 0.66, width: 1.18, shadow: 0.6, heat: 0.28, count: 2 }, speed: 0.55 },
    socketVapor: {
      about: 'Pale vapor curls slowly out of a skull’s empty eye sockets.',
      colors: ['#9ba7ac', '#798085', '#b6c2c6', '#879399'], speed: 0.4,
      params: { height: 1.25, width: 0.68, curl: 1.5, heat: 0.24, shadow: 0.56 },
      parts: { cinders: { off: true } },
    },
  },
  build(fx) {
    const { radius, height, width, curl, shadow, heat, count } = fx.p;
    const size = 1.56 * radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.18, 0.94], [0.72, 0], [1, 0]) };
    const common = { size, close, dur: 2, glow: 0, facing: 'upright' as const };
    // Sculpt the skull back across 8 tight slices so the cranium has real depth behind the lit face.
    for (let slice = 7; slice >= 0; slice -= 1) {
      const t = slice / 7;
      const scale = Math.sqrt(1 - 0.52 * t * t);
      const sliceClose = slice === 0 ? close : { size: keys([0, 1], [0.16, 0.72 * (1 - 0.07 * slice)], [0.45, 0], [1, 0]) };
      fx.shape(socketBone, {
        ...common, name: 'skull', close: sliceClose,
        pos: [0, 0, -slice * 0.04 * size],
        size: size * scale,
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { heat: heat * (1 - 0.11 * slice), curl },
      });
    }
    fx.shape(socketCast, {
      ...common, name: 'shadows', pos: [0, 0, 0.025 * size],
      color: 'dark', color2: 'secondary', p: { shadow, curl },
    });
    // Layer the flames tightly forward out of the sockets so the tongues blend into a thick 3D flame.
    for (const [slice, sScale, wScale, hScale] of [[0, 1, 1, 1], [1, 0.94, 0.92, 0.96], [2, 0.85, 0.82, 0.88]] as const) {
      fx.shape(socketFire, {
        ...common, name: 'flames',
        close: slice === 0 ? close : { size: keys([0, 1], [0.16, 0.7], [0.45, 0], [1, 0]) },
        pos: [0, 0, (0.025 + slice * 0.032) * size],
        size: size * sScale,
        color: 'primary', color2: 'accent', color3: 'core',
        p: { height: height * hScale, width: width * wScale, curl },
      });
    }
    for (const slice of [0, 1] as const) {
      fx.shape(socketCinders, {
        ...common, name: 'cinders',
        close: slice === 0 ? close : { size: keys([0, 1], [0.16, 0.7], [0.45, 0], [1, 0]) },
        pos: [0, 0, (0.06 + slice * 0.065) * size],
        color: 'accent', color2: 'core',
        p: { count: Math.round(count), height, curl: curl * (1 + 0.08 * slice) },
      });
    }
    fx.sound('fire' as Parameters<typeof fx.sound>[0], { loop: true });
  },
});
