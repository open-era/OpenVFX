import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { grinFan, grinFloor, grinMouth } from '../../shapes/grin-sunbeams.ts';

const DURATION = 1.15;

export default defineEffect({
  id: 'light.grin-sunbeams',
  title: 'Sunbeams fanning from a grin',
  category: 'light',
  kind: 'lightcast',
  objects: ['grin'],
  use: 'Play on a character or emote when a wide grin flashes and golden sunbeams fan upward along the curve of the smile.',
  find: {
    en: ['sunbeams fanning from grin', 'grinning smile with rays', 'smug grin sunburst', 'smile beams of light', 'cheeky grin shine', 'light rays from a smile'],
    zh: ['咧嘴笑放光芒', '笑容射出阳光', '微笑光束扇开', '得意笑脸闪光', '笑容放射阳光'],
  },
  events: ['victory', 'combo'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.8,
  center: [0, 0.8],
  params: {
    beams: { default: 7, min: 3, max: 12, about: 'Number of sunbeams fanning out of the grin.' },
    spread: { default: 0.65, min: 0.35, max: 0.9, about: 'Half-angle of the fan in radians: how far the outer beams lean from straight up.' },
    reach: { default: 2.5, min: 1.5, max: 2.8, about: 'Length of the beams from the grin in units.' },
    girth: { default: 1, min: 0.55, max: 1.45, about: 'Width of each sunbeam.' },
    smile: { default: 1.05, min: 0.7, max: 1.25, about: 'Half-width of the grin in units.' },
    curl: { default: 0.58, min: 0.28, max: 0.78, about: 'How deeply the corners of the grin turn up.' },
    glints: { default: 46, min: 12, max: 96, about: 'Sun motes and sparkles drifting in the beams.' },
    linger: { default: 0.56, min: 0.3, max: 0.72, about: 'Fraction of the play the beams hold at full brightness before fading.' },
  },
  variants: {
    sunburst: {
      about: 'A blazing wide fan of eleven thick beams bursts from a huge grin and fades quickly.',
      colors: ['#ffcf4a', '#ff7a1a', '#fff4b8', '#fffdf0'],
      params: { beams: 11, spread: 0.88, reach: 2.75, girth: 1.3, smile: 1.22, curl: 0.72, glints: 88, linger: 0.4 },
      speed: 1.15,
    },
    smirk: {
      about: 'A narrow sly smirk sends out a few short thin beams at a relaxed pace.',
      params: { beams: 5, spread: 0.38, reach: 1.7, girth: 0.62, smile: 0.78, curl: 0.36, glints: 18, linger: 0.62 },
      speed: 0.85,
    },
    radiant: {
      about: 'Many fine pale gold beams hold their glow long and high like a saintly halo.',
      colors: ['#fff0b0', '#ffc04d', '#ffffff', '#fffbe6'],
      params: { beams: 12, spread: 0.7, reach: 2.8, girth: 0.6, smile: 1.1, curl: 0.66, glints: 92, linger: 0.72 },
      speed: 0.8,
    },
    moonlit: {
      about: 'A sly nocturnal grin casts cool violet beams with hardly any sparkle.',
      colors: ['#b88cff', '#5a3bd6', '#e6d2ff', '#ffffff'],
      params: { beams: 7, spread: 0.55, reach: 2.4, girth: 0.85, smile: 1.0, curl: 0.5, glints: 14, linger: 0.68 },
      parts: { sparkles: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) {
    const { beams, spread, reach, girth, smile, curl, glints, linger } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const beamCount = Math.max(1, Math.round(beams));
    const halfW = smile * k;
    const lift = curl * k;
    const dip = -0.42 * k;
    const reachK = reach * k;
    const girthK = girth * k;
    const thick = 0.32 * k;
    const cy = 0.8;
    const R = 0.94 * halfW + reachK * Math.sin(spread) + 0.26 * girthK * Math.cos(spread) + 0.12 * k;
    const phase = fx.rand.range(0, Math.PI * 2);
    const endFade = Math.min(0.96, linger + 0.34);
    const energy = keys([0, 0], [0.05, 1], [linger, 1], [Math.max(linger + 0.02, endFade - 0.05), 0.35], [endFade, 0], [1, 0]);
    const beamAlpha = keys([0, 1], [Math.max(0.2, linger * 0.9), 1], [endFade, 0], [1, 0]);
    const grow = (u: number) => ease.outCubic(clamp01(u / 0.16));
    const open = (u: number) => 0.24 + 0.76 * ease.outCubic(clamp01(u / 0.24));

    // The warm light the fan throws on the floor: a ground layer that lies flat in 3D and squashes in 2D.
    const poolGrow = (u: number) => 0.35 + 0.65 * ease.outCubic(clamp01(u / 0.24));
    const poolAlpha = keys([0, 0], [0.08, 1], [linger, 1], [Math.min(0.96, linger + 0.3), 0], [1, 0]);
    const floorW = 1.95 * (smile / 1.05) * k;
    const floorD = 0.82 * (smile / 1.05) * k;
    fx.shape(grinFloor, {
      name: 'floorLight', space: 'ground', pos: [0, -0.55 * k],
      size: [u => floorW * poolGrow(u), u => floorD * poolGrow(u)],
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.3,
      alpha: poolAlpha, p: { rays: beamCount, spin: phase },
    });

    // The sunbeams: wide shafts first, then their hot cores over them.
    for (const pass of [0, 1]) {
      for (let start = 0; start < beamCount; start += 8) {
        fx.shape(grinFan, {
          name: 'sunbeams', pos: [0, cy], size: R,
          color: pass === 0 ? 'gold' : 'core',
          color2: pass === 0 ? 'secondary' : 'gold',
          color3: pass === 0 ? 'accent' : 'primary',
          glow: pass === 0 ? 0.5 : 0.85, alpha: beamAlpha,
          p: {
            total: beamCount, start, size: R, cy, halfW, lift, dip, thick, fan: spread, reach: reachK,
            girth: girthK, open, grow, fade: energy, pass,
          },
        });
      }
    }

    // The grin: a crescent mouth with teeth and a twinkling star glint on its corner.
    const bottom = dip - thick - 0.24 * k;
    const topY = Math.max(dip + lift + 0.16 * k, dip + lift * 0.548 + thick * 0.72 + 0.56 * k);
    const gh = (topY - bottom) / 2;
    const gy = (topY + bottom) / 2;
    const gw = Math.max(halfW * 1.12, halfW * 0.74 + 0.42 * k) + 0.22 * k;
    const pop = (u: number) => 0.35 + 0.65 * ease.outBack(clamp01(u / 0.14));
    const grinAlpha = keys([0, 0.35], [0.07, 1], [linger + 0.08, 1], [Math.min(0.95, linger + 0.3), 0], [1, 0]);
    const glide = keys([0, 0.4], [0.07, 1], [0.2, 0.55], [0.31, 1], [0.52, 0.75], [0.72, 0]);
    fx.shape(grinMouth, {
      name: 'grin', pos: [0, gy], size: [u => gw * pop(u), u => gh * pop(u)],
      color: 'gold', color2: 'secondary', color3: 'core', glow: 0.32,
      alpha: grinAlpha,
      p: {
        gw, gy, gh, halfW, lift, dip, thick, teeth: Math.max(3, Math.round(beamCount * 0.72)),
        glide, open: (u: number) => 0.62 + 0.38 * ease.outCubic(clamp01(u / 0.13)),
      },
    });

    // Sun motes fill the fan in space: a 3D box volume of drifting dust.
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.round(glints * 1.1 * fx.intensity), emit: 0.18,
      life: [0.42, 0.8],
      from3d: { shape: 'box', at: [0, 0.42 * reachK, 0], w: 0.98 * reachK, h: 0.7 * reachK, d: 0.7 * reachK },
      speed: [0.06, 0.38 * k], drag: 1.3, gravity: -0.22,
      size: [0.036 * k, 0.085 * k], sizeOver: (u: number) => Math.sin(Math.PI * clamp01(u)) ** 0.8,
      alphaOver: fade(0.16, 0.5), color: ['core', 'gold', 'accent'], glow: 0.78,
    });

    // A quick three-dimensional scattershot of star sparks out of the middle of the fan.
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: 0.04, emit: 0.12,
      count: Math.max(3, Math.round(glints * 0.34 * fx.intensity)),
      life: [0.3, 0.56],
      from: { shape: 'disc', at: [0, 0.34 * reachK], r: 0.28 * reachK },
      flight: { from3d: { shape: 'sphere', at: [0, 0.34 * reachK, 0.1 * k], r: 0.28 * reachK }, tilt: 0.32 },
      speed: [0.9 * k, 2.5 * k], drag: 2.1, gravity: -0.25,
      size: [0.06 * k, 0.11 * k], rot: [0, 6.2832], spin: [-2.5, 2.5],
      sizeOver: fall(0.22), alphaOver: fade(0.06, 0.42),
      color: ['core', 'gold', 'accent'], glow: 0.9,
    });

    fx.light({ name: 'sunbeams', color: 'primary', radius: 5.2 * k, intensity: u => 1.2 * energy(u) });
    fx.feel({ zoom: 0.035 });
    fx.sound('sparkle', { at: 0.02, volume: 0.72, pitch: 1.15 });
    fx.sound('sweep', { at: 0.01, volume: 0.22, pitch: 1.35 });
  },
});
