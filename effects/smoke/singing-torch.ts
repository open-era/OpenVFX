import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { songPlume, torchCup, wickFlame } from '../../shapes/singing-torch.ts';

export default defineEffect({
  id: 'smoke.singing-torch', title: 'Singing torch smoke', category: 'smoke',
  use: 'Place at the mouth of a torch and drive handle.set("singing", level) from 0 to 1 to light the rising smoke with each sung note.',
  find: {
    en: ['torch smoke brightens with singing', 'voice reactive torch smoke', 'chant lights the plume', 'sing to illuminate smoke', 'glowing choir smoke'],
    zh: ['火把烟雾随歌声变亮', '歌声点亮烟柱', '声控火炬烟雾', '吟唱发光的烟缕'],
  },
  events: ['fire.burn'], elemental: true, kind: 'vapour', objects: ['torch'],
  timing: 'reactive', duration: 3, release: 0.72, attack: 0.18,
  center: [0, 1.05], extent: 2.05, extentMax: 2.85,
  params: {
    height: { default: 2.5, min: 1.7, max: 3.2, about: 'Height of the smoke above the flame tip.' },
    width: { default: 0.93, min: 0.6, max: 1.24, about: 'Half width of the rolling plume.' },
    curl: { default: 1, min: 0.25, max: 1.32, about: 'Sideways curl in each fold of smoke.' },
    response: { default: 0.95, min: 0.3, max: 1.3, about: 'Light caught in the smoke at full voice.' },
    flameSize: { default: 0.53, min: 0.36, max: 0.69, about: 'Half height of the flame in the torch basket.' },
    count: { default: 17, min: 8, max: 28, about: 'Smoke wisps leaving the wick per second.' },
    lift: { default: 2.2, min: 1.4, max: 2.9, about: 'Buoyant acceleration of the drifting wisps.' },
    sparks: { default: 12, min: 4, max: 24, about: 'Number of glowing cinders shed per second.' },
  },
  variants: {
    hymn: { about: 'Tall narrow gold smoke for a sustained hymn.', colors: ['#ffa32d', '#953851', '#ffec9e'], params: { height: 3.15, width: 0.68, curl: 0.42, sparks: 6 }, speed: 0.72 },
    chorus: { about: 'A broad swirling plume and a shower of embers for many voices.', params: { width: 1.24, curl: 1.25, count: 27, sparks: 23, response: 1.25 }, colors: ['#36ced9', '#62459e', '#ceffac'] },
    whisper: { about: 'A small, low flame with a slow violet whisper of smoke.', scale: 0.82, colors: ['#b69bff', '#594ea2', '#ffd0fb'], params: { height: 1.8, flameSize: 0.37, response: 0.53, count: 9, lift: 1.5, sparks: 4 } },
  },
  build(fx) {
    const { height, width, curl, response, flameSize, count, lift, sparks } = fx.p as Record<
      'height' | 'width' | 'curl' | 'response' | 'flameSize' | 'count' | 'lift' | 'sparks', number>;
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const cycles = calm ? 1 : 2;
    const foot = flameSize * 0.65;
    const close = { size: keys([0, 1], [0.23, 0.74], [0.64, 0]) };
    const snuff = { size: keys([0, 1], [0.32, 0]) };
    const extinguish = { p: { width: keys([0, 1], [0.22, 0]) }, alpha: keys([0, 1], [0.22, 0]) };
    // Without a live singer, demonstrate two smoothly sustained notes per phrase.
    const voice = (u: number) => {
      const demo = 0.5 - 0.5 * Math.cos(TAU * cycles * u);
      const level = clamp01(fx.input('singing', demo));
      return clamp01(response * (calm ? 0.26 + 0.55 * level : level));
    };

    fx.volume({ name: 'smoke', material: 'smoke', fallback: songPlume,
      pos: [0, foot + height * 0.5], size: [width, height * 0.5], thickness: 0.62,
      flow: calm ? 0.4 : 1.1, turbulence: 0.48 * curl, density: soft ? u => 0.65 + 0.72 * voice(u) : 1,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { phase, curl: calm ? curl * 0.45 : curl, voice, cycles },
      alpha: soft ? u => 0.62 + 0.38 * voice(u) : 1, glow: soft ? 0.3 : 0, close });

    const radius = width * (soft ? 0.29 : 0.105);
    fx.sprites({ name: 'wisps', sprite: 'puff', rate: count * fx.intensity, life: [1.1, 1.5],
      from: { shape: 'disc', at: [0, foot], r: 0.1 * width },
      flight: { from3d: { shape: 'sphere', at: [0, foot, 0], r: 0.1 * width }, flowZ: 0.19 * curl },
      dir: Math.PI / 2, spread: 0.46 * curl, speed: [0.51 * height, 0.67 * height],
      gravity: -lift, drag: 1.98, wobble: { amp: width * curl * (calm ? 0.06 : 0.16), freq: 1 },
      size: [radius * 0.62, radius], sizeOver: keys([0, 0.3], [0.55, 1.1], [0.79, 1.25], [1, 0]),
      color: ['secondary', 'primary', 'accent'], rot: [-1, 1], spin: calm ? 0 : [-0.7, 0.7],
      alpha: soft ? 0.46 : 0.78, alphaOver: fade(0.14, 0.27), glow: 0.18, close,
      each(p) {
        const light = clamp01(fx.input('singing', 0.5));
        const shade = 0.48 + 0.52 * clamp01(light * response);
        p.rgb[0] *= shade; p.rgb[1] *= shade; p.rgb[2] *= shade;
      },
    });
    fx.volume({ name: 'flame', material: 'fire', fallback: wickFlame,
      pos: [0, flameSize * 0.73], size: [flameSize, flameSize], thickness: 0.7,
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.74 : 0,
      p: { width: 0.56, sway: calm ? 0.18 : 0.71, cycles: calm ? 1 : 3, phase }, close: extinguish });
    fx.shape(torchCup, { name: 'torch', pos: [0, 0], size: [0.42, 0.92],
      color: 'accent', color2: 'primary', color3: 'secondary', close: snuff });
    fx.field({ name: 'cinders', sprite: 'spark', rate: sparks * fx.intensity, life: [0.55, 1],
      from3d: { shape: 'sphere', r: flameSize * 0.31, at: [0, foot, 0] },
      dir: Math.PI / 2, spread: 1.12, tilt: 0.08, speed: [1.1, 2.3], gravity: -1.4, drag: 1.32,
      flow: { strength: calm ? 0.06 : 0.26, z: 0.17, scale: 0.55 },
      size: [0.027, 0.055], aspect: [1.2, 2.2], alphaOver: fade(0.09, 0.33),
      color: ['core', 'accent', 'primary'], glow: 0.88, close: snuff });
    fx.sound('fire', { loop: true, volume: 0.24, pitch: 0.92 });
  },
});
