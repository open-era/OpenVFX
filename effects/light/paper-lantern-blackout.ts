import { defineEffect } from '../../core/index.ts';
import { lanternSpill, pleatedGlobe } from '../../shapes/paper-lantern-blackout.ts';

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.paper-lantern-blackout',
  title: 'Paper lantern blackout',
  category: 'light',
  use: 'Center this strand across a festival street when the lights go out at the end of a round.',
  find: {
    en: ['paper globes darkening in wave', 'paper lanterns going out one by one', 'festival lights dim in sequence', 'string of lanterns blackout'],
    zh: ['纸灯笼依次熄灭', '一串灯笼逐个变暗', '节庆灯火渐次熄灭'],
  },
  events: ['game.over', 'level.complete'],
  timing: 'once', duration: 2.6, extent: 3.9, extentMax: 5.2,
  kind: 'glow', objects: ['cord', 'lanterns'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of paper globes on the strand.' },
    span: { default: 5.1, min: 3.8, max: 6.3, about: 'Distance between the outside lamps.' },
    radius: { default: 0.54, min: 0.36, max: 0.68, about: 'Globe radius before fitting between neighbours.' },
    sag: { default: 1.35, min: 0.35, max: 2.1, about: 'Dip at the middle of the cord.' },
    fringe: { default: 0.32, min: 0.14, max: 0.46, about: 'Length of the silk tassels in globe radii.' },
    folds: { default: 7, min: 4, max: 10, about: 'Number of curved bamboo ribs beneath each shade.' },
    travel: { default: 1.33, min: 0.7, max: 1.48, about: 'Seconds between the first and last light starting to dim.' },
    fade: { default: 0.32, min: 0.16, max: 0.48, about: 'Seconds each light takes to go out.' },
    spill: { default: 1, min: 0.78, max: 1.21, about: 'Spread of light around the paper.' },
  },
  variants: {
    courtyard: { about: 'Three large, low hanging lanterns go dark over a doorway.', params: { count: 3, span: 4, radius: 0.68, sag: 0.67, fade: 0.46 } },
    procession: { about: 'A steep, crowded strand of small globes goes out in a rush.', params: { count: 7, span: 5.8, sag: 2, travel: 0.76, fade: 0.17, radius: 0.4 } },
    lastEmbers: { about: 'Long tassels hang from warm amber shades as the last light ebbs.', colors: ['#ff722c', '#ac2635', '#ffec91'], params: { fringe: 0.46, folds: 4, travel: 1.45, spill: 1.18 } },
  },
  build(fx) {
    const { count, span, radius, sag, fringe, folds, travel, fade, spill } = fx.p as Record<
      'count' | 'span' | 'radius' | 'sag' | 'fringe' | 'folds' | 'travel' | 'fade' | 'spill', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const half = span * k / 2;
    const R = Math.min(radius, 0.46 * span / (n - 1)) * k;
    const arch = (x: number) => k * sag * (x*x - 0.5) + R * 1.35;
    const finish = (u: number) => 1 - smooth((u - 0.815) / 0.117);
    const weight = fx.look.theme.pixel > 0 ? 0.125 : 0.084;
    const cordEnd = 0.932;
    const width = (u: number) => k * weight * finish(u*cordEnd);
    const hangers: [number, number, number][] = [];
    fx.ribbon({ name: 'cord', dur: fx.duration*cordEnd, path: s => {
      const t = (2*s - 1) * (1 + 0.5*R/half);
      return [half*t, arch(t)];
    }, color: ['secondary', 'primary', 'secondary'], width, taper: () => 1, segments: 40, glow: 0 });

    for (let i = 0; i < n; i++) {
      const s = i / (n-1);
      const t = 2*s - 1;
      const x = t * half;
      const y = arch(t);
      const r = R * (0.92 + fx.rand.next()*0.12);
      // A circle hung below a sloping line needs extra clearance on its uphill side.
      const slope = 2 * k * sag * t / half;
      const clearance = Math.max(0, Math.hypot(1, slope) - 1.22);
      const string = R * (0.38 + clearance + fx.rand.next()*0.25 + (i % 2)*0.58);
      const start = 0.26 + s*travel;
      const heat = (u: number) => 1 - smooth((u*fx.duration - start)/fade);
      const size = (u: number) => r * (1 - smooth((u - 0.786 - 0.031*s) / 0.115));
      const pos = (u: number): [number, number] => [x, y - string*finish(u) - size(u)];
      hangers.push([x, y, string]);
      const reach = fx.look.solid > 0 ? 1.83 : 2.35;
      fx.shape(lanternSpill, { name: 'radiance', pos, size: u => size(u)*reach*spill*Math.sqrt(heat(u)),
        color: 'primary', color2: 'accent', glow: 0.86, p: { strength: heat } });
      fx.shape(pleatedGlobe, { name: 'lanterns', pos, size: [u => 1.12*size(u), u => 1.65*size(u)],
        color: i === Math.floor(n/2) ? 'accent' : i % 2 ? 'secondary' : 'primary',
        color2: i % 2 ? 'accent' : 'secondary', color3: 'core', glow: 0,
        p: { heat, folds: Math.round(folds), fringe } });
      fx.sound('hit', { at: start + 0.56*fade, pitch: 1.36 - 0.58*s, volume: 0.11 });
    }

    // Each vertical run has a zero-width vertex at either end, so moving the
    // pen across to the next hanger never lays a diagonal stroke.
    fx.ribbon({ name: 'cord', dur: fx.duration*cordEnd, segments: n*6,
      path: (s, u) => {
        const step = Math.round(s*n*6);
        const [x, y, length] = hangers[Math.min(n-1, Math.floor(step/6))]!;
        const v = step === n*6 ? 1 : Math.min(1, Math.max(0, (step%6 - 1)/3));
        return [x, y - v*length*finish(u*cordEnd)];
      },
      taper: s => {
        const vertex = Math.round(s*n*6)%6;
        return vertex === 0 || vertex === 5 ? 0 : 0.76;
      },
      width, color: 'secondary', glow: 0,
    });
  },
});
