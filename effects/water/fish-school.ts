import { defineEffect, ease, fall } from '../../core/index.ts';
import { shoalRank } from '../../shapes/shoal-rank.ts';

type SchoolFx = Parameters<NonNullable<Parameters<typeof defineEffect>[0]['build']>>[0];

function swim(fx: SchoolFx, calm: boolean) {
  const p = fx.p;
  const count = Math.min(8, Math.max(2, Math.round(p.count! * Math.sqrt(fx.intensity))));
  const k = Math.sqrt(fx.intensity);
  const box = Math.max(1, p.reach! + 0.5 * (count - 1) * p.spacing! * 0.91 + 1.26 * p.length! + 0.05);
  const layers = 3;
  for (const lane of [-1, 1, 0]) {
    const name = lane < 0 ? 'lowerShoal' : lane > 0 ? 'upperShoal' : 'leaders';
    const n = lane === 0 ? count : Math.max(2, count - 1);
    const base = Math.floor(n / layers), rem = n % layers;
    for (let layer = 0; layer < layers; layer++) {
      // Each rank is bent into three depth slices: a slice of its fish sits on its own
      // plane at its own depth, yaw and bank, and drifts gently in depth as it turns,
      // so the school wheels through space instead of one camera-facing card.
      const first = layer * base + Math.min(layer, rem);
      const last = first + base + (layer < rem ? 1 : 0) - 1;
      const yaw = -lane * 0.3 + (layer - 1) * 0.2;
      const bank = (layer - 1) * 0.17 + lane * 0.04;
      const depth = -lane * 0.48 + (layer - 1) * 0.34;
      const phase = layer * 2.1 + lane * 0.9;
      fx.shape(shoalRank, {
        name, dur: 5, size: 3.6 * box * k, close: { size: fall(0, ease.out) },
        pos: (u): [number, number, number] => [0, 0, depth + 0.12 * Math.sin(6.2831853 * u + phase)],
        facing: [Math.sin(yaw), bank, Math.cos(yaw)],
        color: lane === 0 ? 'primary' : 'accent', color2: 'secondary', color3: lane > 0 ? 'primary' : 'core',
        glow: fx.look.solid > 0 ? 0 : 0.16 + 0.35 * p.pulse!,
        p: {
          lane, count: n,
          reach: p.reach! / box, height: p.height! / box, spacing: p.spacing! / box, length: p.length! / box,
          lag: p.lag!, beat: p.beat! * (calm ? 0.2 : 1), sheen: p.sheen! * (calm ? 0.25 : 1),
          cross: p.cross!, pulse: p.pulse! * (calm ? 0.15 : 1), calm: calm ? 1 : 0,
          first, last,
        },
      });
    }
  }
  fx.sound('whoosh', { pitch: 0.65 });
}

export default defineEffect({
  id: 'water.fish-school',
  title: 'Shimmering fish school',
  category: 'water',
  use: 'Center this school on an underwater clearing where the fish bank together and flash their flanks.',
  find: {
    en: ['shimmering fish school turning together', 'shoal of fish', 'synchronized swimming fish', 'banking sardines', 'underwater fish swarm'],
    zh: ['闪光鱼群集体转向', '成群游鱼', '水下鱼群', '沙丁鱼群'],
  },
  events: [],
  timing: 'loop', duration: 5, release: 0.6,
  extent: 3.6, extentMax: 5.6,
  kind: 'flock', objects: [], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Fish in the leading rank, with one fewer in each flanking rank.' },
    reach: { default: 0.31, min: 0.15, max: 0.43, about: 'Horizontal reach of the synchronized turn.' },
    height: { default: 0.22, min: 0.12, max: 0.34, about: 'Depth of the dive between the two banks.' },
    spacing: { default: 0.25, min: 0.21, max: 0.3, about: 'Distance between neighboring lanes and fish.' },
    length: { default: 0.133, min: 0.095, max: 0.16, about: 'Half the nose-to-tail length of a fish relative to the school.' },
    lag: { default: 0.115, min: 0.05, max: 0.34, about: 'Delay in radians between successive fish starting their turn.' },
    beat: { default: 0.19, min: 0.06, max: 0.36, about: 'Sideways flick of each forked tail.' },
    sheen: { default: 0.84, min: 0.15, max: 1, about: 'Strength of the reflection sweeping over the scales.' },
    cross: { default: 0, min: 0, max: 1, about: 'How far the outer ranks cross through the leaders, with 0 for parallel lanes.' },
    pulse: { default: 0.22, min: 0.05, max: 1, about: 'Strength of the shared pulse of light as the fish bank.' },
  },
  variants: {
    crossing: { about: 'Two currents cross the center from opposite directions before turning back.', params: { cross: 1, lag: 0.28, height: 0.15, count: 6, length: 0.11 }, colors: ['#26b6de', '#1866ac', '#ff9859', '#fff9cb'] },
    luminous: { about: 'A slow pulse of turquoise light passes through a deep-sea shoal.', colors: ['#49ffe3', '#1265ce', '#508cff', '#eaffff'], params: { pulse: 1, length: 0.15, count: 4, spacing: 0.29 }, speed: 0.8 },
    minnows: { about: 'Small river minnows weave in a long, quick silver stream.', params: { count: 8, length: 0.098, spacing: 0.22, height: 0.13, beat: 0.32, lag: 0.1 }, speed: 1.45, colors: ['#9dc69a', '#23596f', '#6abcb3', '#fffad3'] },
  },
  build(fx) { swim(fx, false); },
  reduced(fx) { swim(fx, true); },
});
