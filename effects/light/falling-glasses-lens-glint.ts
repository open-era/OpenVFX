import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { fallingSpectacles, spectacleGlint } from '../../shapes/falling-glasses-lens-glint.ts';

type Controls = 'size' | 'drop' | 'roll' | 'depth' | 'rim' | 'band' | 'glintSize' | 'glintTime';

function pose(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { size, drop, roll, depth, rim, band, glintSize, glintTime } = fx.p;
    const { gravity, wind } = fx.look;
    const direction = fx.rand.sign();
    const tilt = fx.rand.range(0.16, 0.32);
    const drift = fx.rand.range(-0.25, 0.25);
    const motion = calm ? 0.17 : 1;
    const span = size * Math.sqrt(fx.intensity);
    const duration = fx.duration;
    const width = (u: number) => span * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.66) / 0.255))));
    const turn = (u: number) => direction * (tilt - roll * motion * (0.6*u + 0.4*u*u));
    const pos = (u: number): [number, number] => [
      motion * (drift*u + 0.5*wind*(u*duration)**2), -motion*drop*gravity*u*u,
    ];
    const body = { pos, dur: duration, size: [width, (u: number) => width(u)*0.66] as const, rot: turn };
    const fold = (u: number) => depth + 0.14 + motion*0.09*Math.sin(5*u+0.5);
    // The spectacles hang in space on a tilted plane facing the viewer at the start of the fall, not
    // turning to face the camera. The four drawn layers sit at slightly different depths (temples
    // behind, lenses, rims and reflection stepped forward) and drift in depth together as they drop,
    // so the 45 degree view sees the glasses foreshorten and their layers slip past one another.
    // Flat 2D hosts ignore the third position value and the facing, keeping the original drawing.
    const face: [number, number, number] = [-0.24, 0.427, 0.871];
    const drift3 = (u: number) => 0.30 * Math.sin(Math.PI * u) + 0.08 * (u - 0.5);
    const withDepth = (offset: number) => (u: number): [number, number, number] => {
      const [x, y] = pos(u);
      return [x, y, drift3(u) + offset];
    };
    fx.shape(fallingSpectacles, {
      dur: duration, size: body.size, rot: turn, pos: withDepth(-0.13), facing: face,
      name: 'temples', color: 'secondary', color2: 'accent', p: { layer: 0, depth, rim, fold },
    });
    fx.shape(fallingSpectacles, {
      dur: duration, size: body.size, rot: turn, pos: withDepth(-0.03), facing: face,
      name: 'lenses', color: 'secondary', color2: 'primary', color3: 'core', p: { layer: 1, depth },
    });
    fx.shape(fallingSpectacles, {
      dur: duration, size: body.size, rot: turn, pos: withDepth(0.05), facing: face,
      name: 'frames', color: 'primary', color2: 'accent', color3: 'core', p: { layer: 2, depth, rim },
    });
    // The strip of sky crosses the far lens first, then catches on the near rim.
    const sweep = (u: number) => 0.52 + (u-glintTime)*3.65;
    fx.shape(fallingSpectacles, {
      dur: duration, size: body.size, rot: turn, pos: withDepth(0.08), facing: face,
      name: 'reflection', color: 'core', color2: 'accent', glow: 0.15,
      p: { layer: 3, depth, rim, band, sweep },
    });
    const peak = (u: number) => ease.smooth(Math.max(0,1-Math.abs(u-glintTime)/0.19));
    fx.shape(spectacleGlint, {
      name: 'glint', dur: duration, color: 'core', color2: 'accent', glow: fx.look.backdrop === 'light' ? 0 : 0.36,
      facing: face,
      pos: (u): [number, number, number] => {
        const [x,y] = pos(u);
        const a = turn(u);
        const dx = width(u)*(0.59 + (u-glintTime)*0.36);
        const dy = width(u)*depth*0.62;
        return [x + dx*Math.cos(a) - dy*Math.sin(a), y + dx*Math.sin(a) + dy*Math.cos(a), drift3(u) + 0.13];
      },
      size: u => width(u)*glintSize*peak(u)*(calm ? 0.72 : 1), rot: u => 0.22 + motion*(u-glintTime)*1.8,
    });
    fx.sound('whoosh', { volume: 0.16, pitch: 1.3 });
    fx.sound('sparkle', { at: glintTime*duration, volume: 0.56, pitch: 1.22 });
  };
}

export default defineEffect({
  id: 'light.falling-glasses-lens-glint',
  title: 'Falling glasses lens glint',
  category: 'light',
  use: 'Play at eye level when a blow knocks a pair of glasses loose and the turning lenses catch the light.',
  find: {
    en: ['falling glasses lens glint', 'spectacles knocked off', 'dropped eyeglasses', 'glasses slipping off face', 'lens reflection flash'],
    zh: ['眼镜掉落镜片闪光', '眼镜被打飞', '眼镜滑落', '镜片反光'],
  },
  events: ['hit.heavy', 'hit.crit'],
  timing: 'once', duration: 0.92, extent: 1.96, extentMax: 2.68, center: [0, -0.68],
  kind: 'glints', objects: ['temples', 'lenses', 'frames'], elemental: true,
  params: {
    size: { default: 1.26, min: 0.91, max: 1.55, about: 'Half-span of the spectacles including room for the flare.' },
    drop: { default: 2.6, min: 1.55, max: 3.35, about: 'Distance the bridge falls in a full play under normal gravity.' },
    roll: { default: 1.37, min: 0.45, max: 2.5, about: 'How far the spectacles turn in radians as they drop.' },
    depth: { default: 0.27, min: 0.195, max: 0.334, about: 'Lens height from narrow readers to deep sunglasses.' },
    rim: { default: 0.059, min: 0.038, max: 0.085, about: 'Thickness of the metal rims, hinges and folded arms.' },
    band: { default: 0.073, min: 0.038, max: 0.123, about: 'Breadth of the paired diagonal reflections on the lenses.' },
    glintSize: { default: 0.49, min: 0.29, max: 0.67, about: 'Reach of the four rays on the second lens.' },
    glintTime: { default: 0.5, min: 0.39, max: 0.64, about: 'Fraction of the fall when the second lens catches the light.' },
  },
  variants: {
    readingGlasses: { about: 'Slim brass readers slip almost straight down with a small late glint.', colors: ['#ffc25e','#8e503a','#ffeab2'], params: { size: 1.08, depth: 0.2, rim: 0.04, roll: 0.62, glintSize: 0.31, glintTime: 0.6 } },
    sunglasses: { about: 'Chunky dark shades tumble quickly with a broad streak of reflected sky.', colors: ['#4261b4','#101533','#52d6ef'], speed: 1.22, params: { depth: 0.33, rim: 0.084, band: 0.117, roll: 2.36 } },
    slowReveal: { about: 'A slow silver and lilac drop holds the bright star in view for a dramatic reveal.', colors: ['#abe7ff','#805dc8','#ffacf2'], speed: 0.66, params: { drop: 1.72, size: 1.44, glintSize: 0.65, glintTime: 0.43 } },
  },
  build: pose(false),
  reduced: pose(true),
});
