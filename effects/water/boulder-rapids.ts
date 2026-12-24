import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rapidChannel, rapidCrag } from '../../shapes/boulder-rapids.ts';

function channelBuilder(calm: boolean) {
  return function build(fx: Fx) {
    const { reach, radius, width, strands, speed, foam, spray } = fx.p as Record<'reach' | 'radius' | 'width' | 'strands' | 'speed' | 'foam' | 'spray', number>;
    const scale = reach * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1);
    // Whole crest passages keep the wave train continuous as the loop wraps.
    const cycles = calm ? 0 : Math.round(speed);
    const water = {
      radius, span: width, rows: strands, seed: phase, foam,
      // Avoid a broad burst of light as a persistent river enters a dark scene.
      tone: calm && fx.look.backdrop === 'dark' ? 0.45 : 1,
      drift: (u: number) => cycles * u,
      ripple: (u: number) => calm ? 0 : TAU * u,
    };
    const stillClose = { size: 1, p: { remaining: keys([0, 1], [0.82, 0], [1, 0]) } };
    const close = calm ? stillClose : {
      size: keys([0, 1], [0.2, 0.93], [0.8, 0], [1, 0]),
      p: { cover: keys([0, 1], [0.26, 0], [1, 0]) },
    };
    fx.shape(rapidChannel, {
      name: 'current', space: 'ground', size: scale, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: water,
    });
    fx.shape(rapidChannel, {
      name: 'whitewater', space: 'ground', size: scale, close,
      color: calm ? 'primary' : 'core', color2: calm ? 'accent' : 'primary', glow: calm ? 0 : 0.08,
      p: { ...water, crest: 1, gleam: !calm && fx.look.backdrop === 'light' ? 1.85 : 1 },
    });
    for (const [x, y, ratio, tilt] of [[-0.22, 0.045, 1, 0.16], [0.36, width*0.31/0.6, 0.69, -0.54], [0.2, -width*0.32/0.6, 0.55, 0.68]] as const) {
      const rock = radius * scale * ratio;
      const angle = tilt + fx.rand.range(-0.12, 0.12);
      fx.shape(rapidCrag, {
        name: 'boulders', space: 'ground', pos: [x*scale, y*scale], size: rock*1.13,
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        rot: angle, p: { chip: fx.rand.range(0, TAU), x, y, span: radius*ratio*1.13, tilt: angle },
        close: calm ? stillClose : { size: keys([0, 1], [0.38, 0], [1, 0]) },
      });
      if (!calm) for (const bank of [-1, 1]) {
        fx.sprites({
          name: 'spindrift', sprite: 'mote', space: 'ground',
          from: { shape: 'disc', r: 0.17*rock, at: [x*scale-0.67*rock, y*scale+bank*0.81*rock] },
          rate: spray * ratio * fx.intensity, life: [0.19, 0.4], dir: bank * 0.58, spread: 0.48,
          speed: [0.54*scale, 1.05*scale],
          size: [scale*0.013, scale*0.031], sizeOver: keys([0, 0.3], [0.22, 1], [1, 0]),
          color: ['core', 'core', 'accent'], glow: 0.17,
          close: { size: keys([0, 1], [0.29, 0], [1, 0]) },
        });
      }
    }
    fx.sound('rain', { loop: true, volume: 0.32, pitch: 0.77 });
  };
}

export default defineEffect({
  id: 'water.boulder-rapids',
  title: 'Boulder rapids',
  category: 'water',
  use: 'Place on a river reach viewed from above, pointing downstream, to split the current into foaming channels around exposed rocks.',
  find: {
    en: ['fast water splitting around boulders', 'river rapids', 'whitewater around rocks', 'forking stream', 'rushing water', 'rocky river foam'],
    zh: ['急流绕过巨石分流', '河道激流', '礁石白浪', '溪水绕石', '湍急的河水', '浪花飞溅'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 2, attack: 0, release: 0.55,
  extent: 3.2, extentMax: 4.2,
  kind: 'liquid', objects: ['boulders'], elemental: true,
  params: {
    reach: { default: 3.2, min: 2.1, max: 4.2, about: 'Half the length of the stretch of rapids.' },
    radius: { default: 0.205, min: 0.135, max: 0.245, about: 'Size of the rocks and how far the stream bends around them.' },
    width: { default: 0.59, min: 0.44, max: 0.74, about: 'Width of the river banks and spacing of the two downstream stones.' },
    strands: { default: 6, min: 3, max: 10, about: 'Number of narrow racing currents on each side of the channel.' },
    speed: { default: 5, min: 2, max: 8, about: 'Whole wave crests passing each stone in one loop.' },
    foam: { default: 0.72, min: 0.22, max: 1.3, about: 'Thickness of the foam collars and broken white streaks.' },
    spray: { default: 11, min: 4, max: 22, about: 'Droplets cast off each shoulder of the largest rock per second.' },
  },
  variants: {
    freshet: { about: 'A broad spring flood nearly swallows the rocks under boiling foam.', params: { radius: 0.145, width: 0.73, foam: 1.28, speed: 7, spray: 21 }, colors: ['#18aed7', '#124681', '#73e9ed', '#ebffff'] },
    shallows: { about: 'A narrow jade stream winds between large exposed stones at low water.', params: { width: 0.46, strands: 4, speed: 2, foam: 0.27, radius: 0.235 }, colors: ['#26b49a', '#15535f', '#8ddfb4', '#e9fff1'], parts: { spindrift: { off: true } } },
    chute: { about: 'A short racing chute throws concentrated spray from a tight cluster of rocks.', params: { reach: 2.28, strands: 8, width: 0.51, speed: 8, spray: 19, foam: 1.1 } },
    mangrove: { about: 'A dark green mangrove channel where thick pale foam curls and lingers around low root-like stones.', params: { radius: 0.14, width: 0.52, strands: 9, speed: 3, foam: 1.3, spray: 7 }, colors: ['#2f7a5a', '#123c35', '#9fe0b0', '#f2f5e4'], parts: { boulders: { colors: ['#a5804f', '#5c452b', '#dcc48f'] } } },
    earthThreads: { about: 'Bright colored strands of current separate into many thin lanes and sweep around an ocean-blue and green earthlike globe stone.', params: { radius: 0.245, strands: 10, speed: 3, foam: 0.23, spray: 9 }, colors: ['#38e0b0', '#3a5bd9', '#ffd34d', '#f4fff7'], parts: { boulders: { colors: ['#5fd27a', '#3aa8ff', '#f4fcff'] } } },
    spillway: { about: 'A broad fast spillway current carries loose broken foam patches downstream past low dark stones.', params: { reach: 4.2, radius: 0.135, width: 0.74, strands: 7, speed: 8, foam: 0.85, spray: 6 }, colors: ['#2f7d86', '#123a45', '#9fd8d4', '#f8fffd'] },
    rainThreads: { about: 'Thin pale silver rain threads race fast between dark wet stones, shedding fine spray.', params: { strands: 10, width: 0.54, radius: 0.2, speed: 8, foam: 0.22, spray: 22 }, colors: ['#87b6d4', '#27445c', '#e2f3ff', '#f7fdff'], parts: { boulders: { colors: ['#667a8b', '#3a4855', '#aebfcc'] } } },
  },
  build: channelBuilder(false),
  reduced: channelBuilder(true),
});
