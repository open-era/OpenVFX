import { defineEffect, keys } from '../../core/index.ts';
import { avatarFog, avatarMedallion } from '../../shapes/avatar-mist.ts';

export default defineEffect({
  id: 'status.avatar-mist',
  title: 'Grey mist dimming an avatar icon',
  category: 'status',
  use: 'Play at the centre of a party portrait when a player dies, with objects off to veil an existing icon.',
  find: {
    en: ['grey mist dimming avatar icon', 'gray fog over profile badge', 'player portrait fades to grey', 'fallen teammate icon', 'offline avatar'],
    zh: ['灰雾笼罩头像', '头像变暗', '阵亡队友头像', '离线头像', '玩家图标褪色'],
  },
  events: ['player.death'],
  timing: 'once', duration: 1.8, extent: 1.65, extentMax: 2.35,
  kind: 'vapour', objects: ['portrait', 'bezel'],
  params: {
    radius: { default: 1.1, min: 0.78, max: 1.45, about: 'Radius of the avatar and its surrounding mist.' },
    head: { default: 0.246, min: 0.19, max: 0.29, about: 'Head radius as a fraction of the badge size.' },
    rim: { default: 0.08, min: 0.045, max: 0.13, about: 'Width of the outer bevel.' },
    banks: { default: 3, min: 2, max: 5, about: 'Number of staggered fog banks.' },
    thickness: { default: 0.33, min: 0.2, max: 0.46, about: 'Vertical spread of each veil.' },
    curl: { default: 0.19, min: 0.06, max: 0.27, about: 'Depth of the folds along each bank.' },
    sweep: { default: 0.48, min: 0.34, max: 0.62, about: 'Fraction of the play taken to darken the badge.' },
    shade: { default: 0.56, min: 0.32, max: 0.75, about: 'Fraction of the light lost behind the mist.' },
  },
  variants: {
    offline: { about: 'A small, narrow-rimmed badge for an offline friend.', scale: 0.73, params: { banks: 2, rim: 0.05, shade: 0.68 } },
    frost: { about: 'Thick blue fog slowly freezes a portrait.', colors: ['#70b5dd', '#254471', '#b0ecff'], speed: 0.8, params: { thickness: 0.45, sweep: 0.6, banks: 4 } },
    revive: { about: 'Lift the veil and restore the portrait as a player returns.', reverse: true, speed: 1.25, params: { rim: 0.12, curl: 0.25 } },
  },
  build(fx) {
    const { radius, head, rim, banks, thickness, curl, sweep, shade } = fx.p as Record<
      'radius' | 'head' | 'rim' | 'banks' | 'thickness' | 'curl' | 'sweep' | 'shade', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const wave = fx.rand.range(0, 6.28);
    const drift = fx.reduced ? 0.24 : 1;
    const size = keys([0, 0], [0.1, R], [0.76, R], [0.85, 0.86 * R], [0.97, 0]);
    const front = keys([0, 0], [0.14, 0], [0.14 + sweep, 1], [1, 1]);
    for (const name of ['portrait', 'bezel'] as const) {
      fx.shape(avatarMedallion, {
        name, size, color: 'primary', color2: 'secondary', color3: name === 'portrait' ? 'core' : 'accent', glow: 0,
        p: { rim: name === 'bezel' ? 1 : 0, weight: rim, head, front, shade, wave, grey: fx.recoloured(name) ? 0 : 1 },
      });
    }

    // Cross the face at different depths. Keep the wisps independent of the optional portrait.
    const count = Math.round(banks);
    const height = R * thickness * Math.min(1, 3 / count) * (fx.look.solid > 0 ? 0.8 : 1);
    for (let i = 0; i < count; i++) {
      const lane = i / (count - 1);
      const sign = i % 2 ? -1 : 1;
      const phase = fx.rand.range(0.2, 7);
      const billow = fx.rand.range(0.9, 1.08);
      const level = 0.94 * (lane - 0.5) + fx.rand.range(-0.065, 0.065);
      const tilt = sign * fx.rand.range(0.04, 0.16);
      const envelope = keys([0, 0], [0.25, 1], [0.59, 1], [0.83, 0.68], [1, 0]);
      fx.shape(avatarFog, {
        name: 'mist', at: 1.8 * (0.09 + 0.4 * sweep * lane), dur: 1.8 * (0.8 - 0.34 * sweep * lane),
        size: [u => R * 1.38 * envelope(u), u => height * billow * envelope(u)],
        pos: u => [R * sign * drift * (u - 0.47) * 0.62, R * (level + drift * (u - 0.5) * 0.54)],
        rot: u => tilt * (1.3 - drift * u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { shift: u => sign * drift * u * 0.84, curl, phase, grey: fx.recoloured('mist') ? 0 : 1, density: billow },
      });
    }
    fx.sound('pop', { at: 0.24, pitch: 0.65, volume: 0.24 });
  },
});
