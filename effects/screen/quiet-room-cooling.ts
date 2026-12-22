import { defineEffect } from '../../core/index.ts';
import { quietRoomLight } from '../../shapes/quiet-room-light.ts';

const duration = 5;

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'screen.quiet-room-cooling',
  title: 'Room colors cooling quietly',
  category: 'screen',
  use: 'Play over an interior as the last warm light gives way to cool window light and the corners fall into shade.',
  find: {
    en: ['room colors cooling quietly', 'interior light turns cold', 'soft blue hour tint', 'subtle temperature shift', 'evening window light'],
    zh: ['房间色调悄然变冷', '室内冷色调渐变', '傍晚窗光', '柔和蓝色滤镜'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration,
  extent: 1,
  kind: 'wash',
  objects: [],
  params: {
    tint: { default: 0.25, min: 0.1, max: 0.48, about: 'Strength of the color reflected throughout the room.' },
    vignette: { default: 0.23, min: 0.08, max: 0.56, about: 'Depth of shade in the corners opposite the light.' },
    spill: { default: 0.29, min: 0.11, max: 0.58, about: 'Brightness of the divided patch of window light.' },
    spread: { default: 0.61, min: 0.32, max: 1, about: 'Width of the window reflection across the room.' },
    softness: { default: 0.19, min: 0.05, max: 0.46, about: 'Diffusion of the edges and crossbars in the reflected light.' },
    settle: { default: 0.58, min: 0.32, max: 0.8, about: 'Fraction of the play before the room reaches its coldest color.' },
  },
  variants: {
    twilight: { about: 'Lavender shadows linger after a narrow slash of sunset fades.', colors: ['#839df1', '#393665', '#f19a6d', '#bfd4ff'], speed: 0.74, params: { vignette: 0.52, spread: 0.38, settle: 0.73 } },
    overcast: { about: 'Wide, diffuse daylight cools the room under passing clouds.', colors: ['#89b2bd', '#4c687c', '#dacdb2', '#c8e9ed'], params: { softness: 0.45, spread: 0.98, vignette: 0.13, spill: 0.44 } },
    moonrise: { about: 'Deep blue shade sets in early around a sharply divided pool of moonlight.', colors: ['#5274bd', '#182043', '#ac81a1', '#92dafa'], params: { softness: 0.065, tint: 0.46, spill: 0.55, settle: 0.36 } },
    sunsetRim: { about: 'A broad, soft rim of sunset orange lingers in the corners and slowly fades away.', colors: ['#ffa268', '#f0664a', '#ffc182', '#fff1cf'], speed: 0.5, params: { vignette: 0.56, spread: 0.98, softness: 0.45, tint: 0.28, spill: 0.16, settle: 0.8 } },
  },
  build(fx) {
    const { tint, vignette, spill, spread, softness, settle } = fx.p as Record<'tint' | 'vignette' | 'spill' | 'spread' | 'softness' | 'settle', number>;
    const centre = fx.rand.range(-0.52, 0.52);
    const slope = fx.rand.range(0.17, 0.4) * (centre < 0 ? -1 : 1);
    const power = Math.sqrt(fx.intensity);
    const light = { centre, slope, spread, softness, chill: (u: number) => smooth((u - 0.08) / (settle - 0.08)) };
    const envelope = (u: number) => power * smooth(u / 0.25) * smooth((1 - u) / 0.28);
    // Flat palettes put their cooler contrast in the accent. Explicit palettes
    // always keep their own order, whether applied to the room or one part.
    const flat = fx.look.solid > 0;
    const room = flat && !fx.recoloured('roomTint');
    const shade = flat && !fx.recoloured('corners');
    const pane = flat && !fx.recoloured('windowLight');
    fx.post(quietRoomLight, {
      name: 'roomTint', dur: duration, color: room ? 'primary' : 'accent',
      color2: room ? 'accent' : 'primary', color3: room ? 'core' : 'secondary',
      p: { ...light, layer: 0 }, alpha: u => tint * envelope(u),
    });
    fx.post(quietRoomLight, {
      name: 'corners', dur: duration, color: shade ? 'secondary' : 'accent', color2: shade ? 'accent' : 'secondary',
      p: { ...light, layer: 1 }, alpha: u => vignette * envelope(u) * smooth(u / settle),
    });
    fx.post(quietRoomLight, {
      name: 'windowLight', dur: duration, color: pane ? 'core' : 'accent', color2: pane ? 'accent' : 'core',
      p: { ...light, layer: 2 }, alpha: u => spill * envelope(u) * (1 - 0.28 * light.chill(u)),
    });
    fx.sound('hit', { at: duration * settle, volume: 0.025, pitch: 0.55 });
  },
});
