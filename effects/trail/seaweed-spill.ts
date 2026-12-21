import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'trail.seaweed-spill',
  title: 'Spilling seaweed clumps',
  category: 'trail',
  use: 'Play at a torn net or a swimmer brushing through kelp, facing along +x, to shed a trail of tangled fronds behind it.',
  find: {
    en: ['spilling seaweed clumps trail', 'kelp wake', 'torn seaweed drifting away', 'floating algae tufts', 'trailing marine weeds'],
    zh: ['海草团洒落拖尾', '海带碎片', '水草飘散', '海藻尾迹'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 1.95, center: [-1.02, -0.32], extent: 1.82, extentMax: 2.85,
  kind: 'trail', objects: [], elemental: true,
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of separate handfuls released into the wake.' },
    speed: { default: 3.8, min: 2.5, max: 5.2, about: 'Speed at which clumps slip back into the current.' },
    spread: { default: 0.34, min: 0.12, max: 0.52, about: 'Angle between the wake axis and its outer strands.' },
    length: { default: 0.53, min: 0.34, max: 0.72, about: 'Length of the longest blades on each knot.' },
    width: { default: 0.075, min: 0.05, max: 0.11, about: 'Width of the folded blades.' },
    curl: { default: 0.75, min: 0.22, max: 1.25, about: 'Bend in radians where the blade tips turn back.' },
    sink: { default: 2.3, min: 0.65, max: 3.3, about: 'Downward acceleration of the sodden weed.' },
    bubbles: { default: 18, min: 6, max: 36, about: 'Number of air bubbles shaken loose from the fronds.' },
  },
  variants: {
    kelpForest: { about: 'Broad green kelp fans unravel slowly in sheltered water.', colors: ['#50ad66', '#176353', '#c2df61'], params: { length: 0.71, width: 0.1, count: 4, sink: 1, speed: 2.9 } },
    redTide: { about: 'A dense russet tangle breaks apart in a turbulent wake.', colors: ['#ca4842', '#752445', '#ffad55'], params: { count: 9, curl: 1.22, spread: 0.5, bubbles: 32 } },
    eelgrass: { about: 'Thin, nearly straight blades stream back in a narrow fast current.', colors: ['#86c98c', '#32706d', '#e3f4ae'], params: { width: 0.05, length: 0.68, speed: 5, spread: 0.14, curl: 0.24 } },
  },
  build(fx) {
    const { count, speed, spread, length, width, curl, sink, bubbles } = fx.p as Record<
      'count' | 'speed' | 'spread' | 'length' | 'width' | 'curl' | 'sink' | 'bubbles', number>;
    const calm = fx.reduced ? 0.58 : 1;
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const unfurl = keys([0, 0.48], [0.13, 1], [0.63, 1], [0.83, 0.76], [1, 0]);
    const phase = fx.rand.angle();
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const at = t * 0.8;
      const side = Math.sin(phase + i * 2.4);
      const dir = Math.PI + side * spread;
      const tilt = fx.rand.range(-0.36, 0.36);
      const z = fx.rand.range(-0.15, 0.15);
      const y = -side * 0.12;
      const scale = fx.rand.range(0.75, 1.16);
      const life = fx.rand.range(0.94, 1.11);
      const drift = speed * fx.rand.range(0.9, 1.06) * (0.7 + 0.3 * calm);
      const motion = { at, life, dir, spread: 0, speed: drift, gravity: sink * calm, drag: 1.55, world: true };
      // Each tuft shares one launch, but its blades fan out on both sides of the root in depth.
      const axis = dir + fx.rand.range(-1.05, 1.05);
      for (let j = -1; j <= 1; j++) {
        const start = axis + j * 0.95;
        const bend = curl * (j || fx.rand.sign()) * 0.78;
        const span = length * scale * (j === 0 ? 1 : 0.77);
        const depth = fx.rand.range(-0.55, 0.55);
        const half = span * 0.25 * Math.cos(depth);
        let x0 = 0, y0 = y;
        for (let k = 0; k < 2; k++) {
          const rot = start - bend * k;
          const dx = half * Math.cos(rot), dy = half * Math.sin(rot);
          const x = x0 + dx, h = y0 + dy;
          const d = z + span * (0.25 + k * 0.5) * Math.sin(depth);
          const size = width * scale * (k ? 1.58 : 1.04) / fx.look.chunk;
          fx.sprites({ ...motion, name: k ? 'tips' : 'fronds', sprite: k ? 'petal' : 'disc', count: 1,
            from: { shape: 'point', at: [x, h] },
            flight: { from3d: { shape: 'sphere', at: [x, h, d], r: 0.008 }, tilt, dragZ: 1.55 },
            rot, spin: (k ? -1 : 1) * bend * 0.36 * calm,
            size, aspect: (k ? 1.84 : 1.34) * half / size / fx.look.chunk, sizeOver: unfurl,
            color: k ? (j ? 'primary' : 'accent') : (j ? 'secondary' : 'primary'), glow: 0.04,
          });
          x0 += 2 * dx; y0 += 2 * dy;
          if (k === 0) {
            const foldZ = z + 0.5 * span * Math.sin(depth);
            fx.sprites({ ...motion, name: 'fronds', sprite: 'disc', count: 1,
              from: { shape: 'point', at: [x0, y0] },
              flight: { from3d: { shape: 'sphere', at: [x0, y0, foldZ], r: 0.008 }, tilt },
              rot: start - 0.5 * bend, size: size * 0.79, aspect: 1.65, sizeOver: unfurl,
              color: j === 0 ? 'accent' : 'primary', glow: 0,
            });
          }
        }
      }
      fx.sprites({ ...motion, name: 'bladders', sprite: 'disc', count: 3,
        from: { shape: 'disc', at: [0, y], r: width },
        flight: { from3d: { shape: 'sphere', at: [0, y, z], r: width }, tilt },
        size: [width * 0.56, width * 0.92], sizeOver: unfurl, color: ['accent', 'accent', 'secondary'], glow: 0,
      });
    }
    fx.sprites({ name: 'shreds', sprite: 'petal', count: count * 2 * fx.intensity, at: 0.06, emit: 0.79,
      from: { shape: 'disc', r: 0.1 }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.1 }, tilt: -0.22, flowZ: 0.22 },
      dir: Math.PI, spread: spread * 2.7, speed: [speed * 0.46, speed], drag: 1.7, gravity: sink * 1.25 * calm,
      size: [width * 0.4, width * 0.72], aspect: [1.5, 2.7], rot: [0, Math.PI], spin: [-5 * calm, 5 * calm],
      life: [0.55, 0.94], sizeOver: unfurl, world: true, color: ['primary', 'accent', 'secondary'], glow: 0,
    });
    fx.sprites({ name: 'bubbles', sprite: 'ring', count: bubbles * fx.intensity, at: 0.1, emit: 0.81,
      from: { shape: 'disc', r: 0.13 }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.13 }, tilt: 0.26, flowZ: 0.14 },
      dir: Math.PI, spread: spread * 1.6, speed: [speed * 0.38, speed * 0.92], gravity: -2.9 * calm, drag: 1.9,
      life: [0.45, 0.91], size: [0.036, 0.084], sizeOver: keys([0, 0.3], [0.39, 1], [0.73, 0.84], [1, 0]),
      color: ['primary', 'core', 'accent'], glow: 0.19, world: true,
    });
    fx.sound('splash', { volume: 0.44, pitch: 0.86 });
    fx.sound('bubble', { at: 0.39, volume: 0.32 });
  },
});
