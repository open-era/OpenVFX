import { defineEffect, keys } from '../../core/index.ts';
import { lampPool, lampSpill, lampCast, lampPosts, pendantBulb, pendantShade } from '../../shapes/receding-shadows.ts';

const duration = 2.4;

function build(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { radius, depth, shade, spacing, width, height, length, flicker, settle } = fx.p as Record<
      'radius' | 'depth' | 'shade' | 'spacing' | 'width' | 'height' | 'length' | 'flicker' | 'settle', number
    >;
    const k = Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [.085, 1], [.8, 1], [.91, .48], [.98, 0], [1, 0]);
    const size = (u: number) => 2.4 * k * envelope(u);
    const recovery = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - .09) / settle));
      return t*t*(3 - 2*t);
    };
    // The second dropout is shorter. Each restrike leaves the shadows closer to the feet.
    const dips = keys([0, 0], [.14, 0], [.19, 1], [.24, .04], [.35, .02], [.39, .83], [.43, 0], [.56, 0], [.59, .42], [.64, 0], [1, 0]);
    const power = (u: number) => (.58 + .42*recovery(u)) * (1 - dips(u)*flicker*(calm ? .12 : 1));
    const cast = (u: number) => Math.min(length, .72*(radius-spacing)) *
      ((calm ? .67 : .93) - (calm ? .38 : .72)*recovery(u) + .14*(1-power(u)));
    const common = { dur: duration, size, glow: 0 };
    fx.shape(lampSpill, {
      ...common, name: 'beam', color: 'primary', color2: 'secondary',
      p: { spread: u => radius * (.57 + .26*power(u)), shade, power },
    });
    fx.shape(lampPool, {
      ...common, name: 'pool', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { reach: u => radius * (.87 + .13*power(u)), depth, power },
    });
    fx.shape(lampCast, {
      ...common, name: 'shadows', color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'primary',
      p: { reach: cast, spacing, width, skew: fx.rand.range(-.08, .08) },
    });
    fx.shape(lampPosts, {
      ...common, name: 'posts', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { spacing, width, height, power },
    });
    fx.shape(pendantBulb, {
      ...common, name: 'bulb', color: 'accent', color2: 'primary', color3: 'core', glow: .46,
      p: { shade, power },
    });
    fx.shape(pendantShade, {
      ...common, name: 'lamp', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { shade, power },
    });
    fx.sound('click' as Parameters<typeof fx.sound>[0], { at: .06 });
    fx.sound('click' as Parameters<typeof fx.sound>[0], { at: .94, pitch: .78 });
  };
}

export default defineEffect({
  id: 'light.receding-shadows',
  title: 'Flickering lamp with shrinking shadows',
  category: 'light',
  use: 'Place midway between a pendant and the floor when power returns and the shadows of two posts draw back to their feet.',
  find: {
    en: ['flickering lamp casting shrinking shadows', 'pendant light flickers back on', 'shortening cast shadows', 'power restored', 'shadows retreat under a lamp'],
    zh: ['灯光闪烁，影子逐渐缩短', '吊灯忽明忽暗', '恢复供电', '灯下投影收缩'],
  },
  events: ['charge.release'],
  timing: 'once', duration, extent: 2.4, extentMax: 2.4,
  kind: 'shadow', objects: ['posts', 'bulb', 'lamp'],
  params: {
    radius: { default: 2.12, min: 1.72, max: 2.34, about: 'Half-width of the light pool and the fan above it.' },
    depth: { default: .83, min: .58, max: 1.14, about: 'Front-to-back depth of the lit floor.' },
    shade: { default: .52, min: .36, max: .74, about: 'Radius of the pendant shade and its glass globe.' },
    spacing: { default: .61, min: .4, max: .78, about: 'Distance of each post from the lamp axis.' },
    width: { default: .14, min: .105, max: .19, about: 'Radius of the post caps and their cast silhouettes.' },
    height: { default: .52, min: .37, max: .78, about: 'Height from each post foot to its cap.' },
    length: { default: 1.02, min: .61, max: 1.1, about: 'Initial outward reach of each shadow before it shrinks.' },
    flicker: { default: .81, min: .23, max: .96, about: 'Depth of the voltage dips before the bulb steadies.' },
    settle: { default: .58, min: .32, max: .73, about: 'Fraction of the play spent drawing the shadows inward.' },
  },
  variants: {
    gaslight: { about: 'A slow amber recovery under a broad old shade for a narrow street.', colors: ['#ffb839','#7d3c29','#ffe9a5'], speed: .76, params: { shade: .71, flicker: .42, settle: .72 } },
    emergency: { about: 'A red emergency light sputters over tall posts and a shallow pool.', colors: ['#fc443d','#621739','#ffaa72'], params: { height: .75, depth: .59, flicker: .95, shade: .38 } },
    moonlight: { about: 'A broad blue pool with close-set posts and a quick, gentle restrike.', colors: ['#77bbff','#383684','#a5fff8'], params: { spacing: .42, radius: 2.32, depth: 1.08, flicker: .28, settle: .36 } },
    doorway: { about: 'Close-set door jambs cast long shadows that draw back steadily to the threshold under warm light.', colors: ['#ffd27a','#5a2d18','#fff3cf'], speed: .82, params: { spacing: .4, width: .15, length: 1.1, radius: 2.3, depth: .68, flicker: .23, settle: .73 } },
    sensorPulse: { about: 'A cold mint sensor lamp pulses three times, pushing the post shadows outward on each dip as they draw in.', colors: ['#9dffd8','#1a4c4a','#f2fff8'], speed: .86, params: { flicker: .96, settle: .32, spacing: .45, length: 1.1, radius: 2.3, height: .64 } },
  },
  build: build(false),
  reduced: build(true),
});
