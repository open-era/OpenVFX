import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { shockLens } from '../../shapes/lens.ts';
import { flexCrest, pressedMetal } from '../../shapes/metal-dent-ripple.ts';

export default defineEffect({
  id: 'impact.metal-dent-ripple',
  title: 'Metal dent ripple',
  category: 'impact',
  use: 'Place on a struck metal panel to send a buckle across the surface and leave a single recessed dent.',
  find: {
    en: ['metal dent ripple from impact', 'sheet metal buckling', 'armor deformation wave', 'hammer dent', 'steel panel flex', 'metal impact ripple'],
    zh: ['金属撞击凹痕波纹', '钢板受击变形', '装甲凹陷', '锤击金属', '金属板起伏'],
  },
  kind: 'deform', objects: [], events: ['hit.heavy', 'bullet.impact'], needs: ['scene-image'],
  timing: 'once', duration: 0.92, extent: 1.88, extentMax: 2.5,
  params: {
    radius: { default: 1.82, min: 1.38, max: 2.45, about: 'Half span of the metal that flexes around the strike.' },
    dent: { default: 0.69, min: 0.42, max: 0.89, about: 'Radius of the dent including its turned lip.' },
    depth: { default: 0.73, min: 0.3, max: 1, about: 'Depth of the shadow in the hollow and strength of the surface bend.' },
    width: { default: 0.17, min: 0.1, max: 0.23, about: 'Breadth of the travelling fold relative to the panel radius.' },
    travel: { default: 0.53, min: 0.34, max: 0.65, about: 'Seconds for the leading buckle to spread and settle.' },
    buckle: { default: 0.075, min: 0.015, max: 0.105, about: 'Unevenness of the creases along the lip and moving folds.' },
    count: { default: 9, min: 3, max: 19, about: 'Number of short sparks knocked off the contact point.' },
  },
  variants: {
    steel: {
      about: 'A deep blue steel hollow with broad silver reflections for a heavy hammer blow.',
      colors: ['#93aaba', '#35475d', '#f6ffff', '#fff2c9'], params: { dent: 0.86, depth: 1, width: 0.22, travel: 0.62, count: 14 },
    },
    brass: {
      about: 'A small sharp ding with a quick narrow wave for a brass casing.',
      colors: ['#e5aa47', '#834123', '#fff4b5'], params: { dent: 0.44, radius: 1.4, travel: 0.34, width: 0.11, count: 5 }, speed: 1.18,
    },
    sheet: {
      about: 'Thin sheet metal buckles in wide uneven folds without throwing sparks.',
      params: { radius: 2.4, depth: 0.42, buckle: 0.105, width: 0.21, travel: 0.65 }, parts: { strikeSparks: { off: true } }, stretch: [1, 0.63],
    },
  },
  build(fx) {
    const { radius, dent, depth, width, travel, buckle, count } = fx.p as Record<
      'radius' | 'dent' | 'depth' | 'width' | 'travel' | 'buckle' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const reach = radius * k * (calm ? 0.75 : 1);
    const pit = dent * k;
    const tilt = fx.rand.range(-0.22, 0.22);
    const rim = fx.rand.range(0.8, 0.96);
    const soft = fx.look.solid === 0;

    // Bend the game image under the leading fold. The two shaded folds also work without a scene.
    fx.post(shockLens, {
      name: 'fold', anchored: true, dur: travel, fallback: 'none',
      p: { start: 0.17 * reach, end: 0.8 * reach, width: width * reach, strength: ramp(0.15 * depth * k, 0, ease.out) },
    });
    for (let i = 0; i < (calm ? 1 : 2); i++) {
      const lead = i === 0;
      const size = reach * (lead ? 1 : 0.8);
      fx.shape(flexCrest, {
        name: lead ? 'fold' : 'rebound', at: lead ? 0 : travel * 0.21, dur: travel * (lead ? 1 : 0.93),
        size: [size, size * rim], rot: tilt, color: lead ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        glow: 0, alpha: soft ? fall(0.48) : 1,
        p: {
          phase, buckle: buckle * 0.68, radius: ramp(calm ? 0.55 : 0.17, 0.81, ease.out),
          width: width * (lead ? 1 : 0.77), decay: keys([0, 0], [0.38, 0.02], [0.75, 0.34], [1, 1]),
        },
      });
    }
    const press = keys([0, calm ? 0.93 : 0.32], [0.1, calm ? 1 : 1.13], [0.2, 0.96], [0.3, 1], [0.7, 1], [1, 0]);
    fx.shape(pressedMetal, {
      name: 'dent', dur: 0.88, size: [u => pit * press(u), u => pit * rim * press(u)], rot: tilt,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: soft ? fall(0.63) : 1,
      p: { phase, depth, buckle },
    });
    // Sparks peel off the two most exposed folds, not from the bottom of the dent.
    const jets = Math.round(count);
    for (let i = 0; i < 2; i++) {
      const angle = tilt - phase + (i === 0 ? 0 : Math.PI * 0.8);
      const speed = (calm ? 2.4 : 7.4) * k;
      fx.sprites({
        name: 'strikeSparks', sprite: 'spark', count: (i === 0 ? Math.ceil(jets / 2) : Math.floor(jets / 2)) * fx.intensity,
        from: { shape: 'point', at: [0.47 * pit * Math.cos(angle), 0.47 * pit * rim * Math.sin(angle)] },
        dir: angle, spread: 1.62, speed: [speed * 0.47, speed], gravity: 5, drag: 5,
        life: [0.13, 0.29], size: [0.052, 0.082], aspect: [2.1, 4.1], sizeOver: fall(0.22),
        color: ['core', 'primary', 'secondary'], glow: 0.74,
      });
    }
    fx.feel({ shake: 0.16 * depth, hitstop: 22 });
    fx.sound('hit', { pitch: 0.84, volume: 0.86 });
  },
});
