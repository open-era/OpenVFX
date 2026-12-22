import { defineEffect, ease } from '../../core/index.ts';
import { duff, footway, turfRoll, turningLeaf } from '../../shapes/forest-path-peel.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'nature.forest-path-peel', category: 'nature', title: 'Forest floor peeling into a path',
  use: 'Place on the ground where a hidden woodland trail opens from the near end as the leaf carpet curls back on both sides.',
  find: {
    en: ['forest floor peeling into path', 'moss rolls back to reveal a trail', 'leaf litter parting', 'hidden woodland passage opening', 'peeling turf', 'secret forest path'],
    zh: ['林地翻卷露出小径', '落叶向两侧分开', '苔藓卷起', '森林暗道开启', '草皮剥开'],
  },
  events: ['achievement'], timing: 'once', duration: 2.5,
  extent: 2.7, extentMax: 3.5, kind: 'peel', objects: ['forestFloor', 'path'],
  params: {
    radius: { default: 2.55, min: 1.7, max: 3.3, about: 'Half-size of the woodland patch in ground units.' },
    width: { default: 0.26, min: 0.16, max: 0.35, about: 'Trail half-width as a share of the patch radius.' },
    bend: { default: 0.15, min: 0.04, max: 0.22, about: 'Sideways reach of the winding trail in patch radii.' },
    curl: { default: 0.115, min: 0.055, max: 0.17, about: 'Thickness of the rolled turf at the moving split.' },
    travel: { default: 0.54, min: 0.36, max: 0.65, about: 'Share of the play spent peeling back the cover.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of large leaves carried outward on the two folds.' },
    leafSize: { default: 0.135, min: 0.085, max: 0.19, about: 'Length of each leaf relative to the patch diameter.' },
  },
  variants: {
    mossyLane: { about: 'Dense green banks curl slowly away from a narrow sandy lane.', colors: ['#71ae42', '#174934', '#e6b568', '#fff2b5'], params: { width: 0.17, count: 12, travel: 0.64, bend: 0.2 } },
    autumnRoad: { about: 'Copper leaves roll clear of a broad straight road in one quick sweep.', colors: ['#ef8429', '#6b3023', '#ffce71', '#fff5cd'], params: { width: 0.35, bend: 0.05, travel: 0.4, curl: 0.155, leafSize: 0.17 } },
    moonlit: { about: 'A winding silver footpath appears beneath sparse blue foliage.', colors: ['#458d9e', '#272852', '#aec6ed', '#dcffe8'], params: { count: 5, bend: 0.22, curl: 0.07, leafSize: 0.1 }, speed: 0.83 },
    leafBundle: { about: 'Thick foliage banks curl inward from both sides and gather into one compact leaf bundle.', colors: ['#7ea83a', '#3a5a1e', '#d9a13b', '#f5e9a8'], reverse: true, speed: 0.85, params: { radius: 1.75, width: 0.16, bend: 0.04, curl: 0.17, travel: 0.64, count: 12, leafSize: 0.19 } },
  },
  build(fx) {
    const { radius, width, bend, curl, travel, count, leafSize } = fx.p as Record<'radius' | 'width' | 'bend' | 'curl' | 'travel' | 'count' | 'leafSize', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next()*1.4 - 0.7;
    const scale = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => scale * smooth(u/0.115) * smooth((0.95-u)/0.18);
    const front = (u: number) => -0.92 + 2.45 * (u-0.105)/travel;
    const p = { phase, bend, span: width, front, roll: curl * (calm ? 0.6 : 1) };
    const base = { space: 'ground' as const, size, p, glow: 0 };
    fx.shape(duff, { ...base, name: 'forestFloor', color: 'secondary', color2: 'primary', color3: 'accent' });
    fx.shape(footway, { ...base, name: 'path', color: 'accent', color2: 'core', color3: 'secondary' });
    fx.shape(turfRoll, { ...base, name: 'folds', color: 'secondary', color2: 'primary', color3: 'core' });

    // Each blade rides its own patch of turf, turning edge-on as it crosses the crest.
    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const y = -0.72 + 1.44*(i + fx.rand.next())/n;
      const x = bend*Math.sin(3.9*y + phase);
      const span = width*(1-0.34*y);
      const offset = 0.06 + 0.76*fx.rand.next();
      const length = leafSize*(0.71+0.41*fx.rand.next())*(1-0.19*y);
      const tilt = fx.rand.next()*2.6-1.3;
      const turn = (u: number) => smooth((front(u)-y)/0.56);
      const lift = (u: number) => Math.sin(Math.PI*turn(u))*(calm ? 0.28 : 1);
      fx.shape(turningLeaf, {
        name: 'leaves', space: 'ground', glow: 0,
        color: 'secondary', color2: i%3 ? 'primary' : 'accent', color3: 'core',
        size: u => size(u)*length*(1+0.32*lift(u)),
        pos: u => {
          const rim = span * (offset + (1-offset)*turn(u)) + curl*(turn(u)*0.67 + lift(u)*0.73);
          return [size(u)*(x+side*rim),size(u)*(y+0.055*lift(u))];
        },
        rot: u => tilt + side*turn(u)*(calm ? 0.4 : 2.3),
        p: { turn: u => 1-0.78*lift(u) },
      });
    }
    fx.sound('whoosh', { at: fx.duration*0.11, volume: 0.31, pitch: 0.68 });
    fx.sound('whoosh', { at: fx.duration*(0.12 + 0.52*travel), volume: 0.19, pitch: 0.92 });
    fx.signal('open', fx.duration*(0.105+travel));
  },
});
