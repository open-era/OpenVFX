import { defineEffect, type Vec3 } from '../../core/index.ts';
import { packShade } from '../../shapes/pack-shade.ts';

type Controls = 'radius' | 'spread' | 'ears' | 'gaze' | 'fringe' | 'beats' | 'swell' | 'lag' | 'snarl';

export default defineEffect({
  id: 'shadow.pulsing-beasts',
  title: 'Pulsing beast shadows',
  category: 'shadow',
  kind: 'shadow', objects: [],
  use: 'Center the pack above a haunted doorway or behind a hunter as a repeating warning that beasts are near.',
  find: {
    en: ['green pulsing beast shadows', 'wolf pack silhouettes', 'glowing eyes in the dark', 'spectral hounds', 'breathing monster shadows'],
    zh: ['绿色脉动兽影', '狼群剪影', '暗处发光的眼睛', '幽灵猎犬', '呼吸般明灭的怪兽阴影'],
  },
  events: ['debuff.curse'],
  timing: 'loop', duration: 3, release: 0.65,
  extent: 2.15, extentMax: 2.95,
  params: {
    radius: { default: 1.44, min: 1.08, max: 1.72, about: 'Size of the pack leader and its two smaller companions.' },
    spread: { default: 1.17, min: 0.97, max: 1.37, about: 'Spacing of the flanking shadows relative to the leader’s size.' },
    ears: { default: 0.75, min: 0.58, max: 0.81, about: 'Height of the pointed ear tips.' },
    gaze: { default: 1, min: 0.62, max: 1.28, about: 'Size of the luminous slits under the brow.' },
    fringe: { default: 0.055, min: 0.027, max: 0.075, about: 'Width of the light tracing the fur.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses in each three-second cycle.' },
    swell: { default: 0.25, min: 0.08, max: 0.38, about: 'How far the shadows swell from rest to the crest.' },
    lag: { default: 0.17, min: 0.02, max: 0.38, about: 'Fraction of a beat before the flanking wolves answer.' },
    snarl: { default: 0.64, min: 0.16, max: 1, about: 'Length and brightness of the bared fangs.' },
  },
  variants: {
    hunt: { about: 'A close red pack bares long teeth and pulses in rapid unison.', colors: ['#fa4733', '#75112a', '#ffb949'], params: { spread: 0.98, beats: 4, lag: 0.03, snarl: 1 } },
    frost: { about: 'Wide blue sentries breathe slowly with a fine icy edge.', colors: ['#65ccff', '#384fae', '#e4ffff'], params: { beats: 1, fringe: 0.032, spread: 1.33, ears: 0.8, swell: 0.12 } },
    lurking: { about: 'Small shadows watch with narrow eyes before each answering surge.', params: { radius: 1.13, snarl: 0.21, lag: 0.36, gaze: 0.75, swell: 0.37, ears: 0.61 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, spread, ears, gaze, fringe, beats, swell, lag, snarl } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.13 : 1;
    const offset = fx.rand.range(-0.04, 0.04);
    const cycle = fx.reduced ? 1 : Math.round(beats);
    for (const [name, side] of [['leftHound', -1], ['rightHound', 1], ['leader', 0]] as const) {
      const tilt = fx.rand.range(-0.05, 0.05) - 0.21 * side;
      const drift = fx.rand.range(0, 2 * Math.PI);
      const delay = side ? lag * (1 + 0.23 * side) : 0;
      // 3D-first: the pack stands in space as upright shadow planes. The leader holds the front plane facing
      // straight out; the two flankers wait behind it on separate depth lanes, each turned a little inward about
      // the vertical so the pack closes in depth. A beat nudges each shadow toward the viewer. 2D hosts ignore z
      // and facing, so their projection keeps every position, size, colour and timing it had.
      const lane = name === 'leader' ? 0.18 : name === 'leftHound' ? -0.50 : -0.36;
      const reach = name === 'leader' ? 0.13 : 0.06;
      const yaw = -side * 0.24;
      const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
      const beat = (u: number) => {
        const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * (u * cycle - delay + offset));
        return 0.5 + (wave * wave - 0.5) * calm;
      };
      const r = radius * (side ? 0.66 : 1) * k;
      const painted = fx.recoloured(name);
      const packColor = side < 0 ? 'secondary' : side > 0 ? 'accent' : 'primary';
      const coat = fx.recoloured(name, true) ? 'primary' : packColor;
      fx.shape(packShade, {
        name, dur: 3, color: painted ? coat : 'good', color2: 'secondary', color3: 'accent',
        glow: 0, rot: u => tilt + side * 0.065 * beat(u),
        pos: (u): Vec3 => [
          side * spread * radius * k * (0.75 + 0.065 * beat(u)),
          k * ((side ? 0.32 : -0.27) + 0.115 * beat(u)),
          lane + reach * beat(u),
        ],
        facing,
        size: u => r * (1 + swell * (beat(u) - 0.5)),
        close: { size: u => Math.max(0, 1 - u * (side ? 1.58 : 1.22)) ** 2 },
        p: { beat, ear: ears, gaze, fringe, painted: painted ? 1 : 0, snarl: u => snarl * (0.55 + 0.45 * beat(u)),
          sway: u => calm * 0.085 * Math.sin(2 * Math.PI * u + drift) },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.13, pitch: 0.68 });
  },
});
