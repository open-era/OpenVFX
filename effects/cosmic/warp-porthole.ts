import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { portFrame, portSky, portTracks } from '../../shapes/warp-porthole.ts';

type Controls = 'radius' | 'rim' | 'bolts' | 'count' | 'passes' | 'length' | 'width' | 'bank';

function build(fx: Fx<Controls>) {
  const { radius, rim, bolts, count, passes, length, width, bank } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const aperture = 0.963 - rim;
  const phase = fx.rand.next();
  const lanes = Math.round(count * Math.sqrt(fx.intensity));
  const travel = calm ? 0 : Math.round(passes);
  const close = { size: keys([0, 1], [0.26, 1], [0.78, 0], [1, 0]) };
  fx.shape(portSky, {
    name: 'night', size: radius, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { aperture, phase, travel: calm ? 0 : 1 },
  });
  // The farthest points occupy a small volume well behind the lip. Short lives keep
  // the twinkling dust within the pane even when the host adds a breeze.
  const span = radius * aperture;
  const dustSize = width * span * (fx.look.solid > 0 ? 0.72 : 1.1);
  fx.field({
    name: 'stardust', sprite: 'mote', rate: lanes * 8, life: 0.25,
    from3d: { shape: 'sphere', at: [0, 0, -0.65*span], r: 0.68*span },
    dir: Math.PI + bank, spread: 0, speed: calm ? 0 : 0.34*span, tilt: 0.12,
    size: [dustSize*0.65, dustSize*1.35], sizeOver: u => Math.sin(Math.PI*u),
    color: ['primary', 'core', 'accent'], glow: 0.64, close: { size: keys([0, 1], [0.25, 0]) },
  });
  // A longer exposure gives the close plane a broad luminous wake. Each
  // plane advances an integral number of repeats, including at the loop seam.
  fx.shape(portTracks, {
    name: 'farStars', size: radius, close, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.48,
    p: { aperture, bank, depth: 1.85, lanes, phase, travel, point: width*1.1, exposure: length*(calm ? 0.4 : 0.82) },
  });
  fx.shape(portTracks, {
    name: 'streaks', size: radius, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.68,
    p: { aperture, bank, depth: 1, lanes, phase: fx.rand.next(), travel: travel*2, point: width, exposure: length*(calm ? 0.48 : 1) },
  });
  fx.shape(portFrame, {
    name: 'porthole', size: radius, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { aperture, phase, bolts: Math.round(bolts), sweep: calm ? 0 : 1 },
  });
  fx.sound('portal', { loop: true, volume: 0.21, pitch: 0.72 });
  fx.sound('whoosh', { when: 'stop', volume: 0.23, pitch: 0.82 });
}

export default defineEffect({
  id: 'cosmic.warp-porthole', title: 'Stars streak past a round window', category: 'cosmic',
  use: 'Place at the center of a cabin porthole as a ship accelerates past the stars.',
  find: {
    en: ['stars streak past round window', 'warp speed through a porthole', 'star trails outside spaceship window', 'hyperspace side window', 'round cabin viewport'],
    zh: ['星光划过圆形舷窗', '飞船舷窗外的星轨', '超光速侧窗', '太空飞船圆窗'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 4, release: 0.6,
  kind: 'glints', objects: ['porthole', 'night'], extent: 2.55, extentMax: 3.4,
  params: {
    radius: { default: 2.55, min: 1.6, max: 3.4, about: 'Outside radius of the round window in effect units.' },
    rim: { default: 0.16, min: 0.1, max: 0.24, about: 'Fraction of the radius taken by the bolted surround.' },
    bolts: { default: 10, min: 6, max: 16, about: 'Number of recessed fasteners around the window.' },
    count: { default: 20, min: 12, max: 32, about: 'Star lanes across the near plane of the window.' },
    passes: { default: 2, min: 1, max: 4, about: 'Distant sky repeats passing the glass per cycle.' },
    length: { default: 0.55, min: 0.28, max: 0.96, about: 'Length of the near star trails relative to the opening radius.' },
    width: { default: 0.015, min: 0.01, max: 0.023, about: 'Half-width of the luminous trails in sky units.' },
    bank: { default: 0.22, min: -0.85, max: 0.85, about: 'Bank of the ship in radians relative to the passing stars.' },
  },
  variants: {
    overdrive: { about: 'A crowded rush of long streaks behind a thin observation rim.',
      params: { count: 30, passes: 4, length: 0.86, width: 0.012, rim: 0.105, bank: -0.32 } },
    cabin: { about: 'A small brass cabin port with thick glass and slower, shorter trails.',
      params: { radius: 1.88, rim: 0.23, bolts: 8, count: 14, passes: 1, length: 0.34 },
      parts: { porthole: { colors: ['#ffba65', '#683942', '#fff3bf'] } } },
    hardTurn: { about: 'Bright violet stars cross on a steep diagonal during a banked turn.',
      params: { bank: 0.81, width: 0.021, count: 16, bolts: 14 }, colors: ['#86baff', '#7148c3', '#ff89dd'] },
  },
  build, reduced: build,
});
