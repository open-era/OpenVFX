import { defineEffect } from '../../core/index.ts';
import { restingProfile, rolledArm, seatCreases, upholsteredSeat } from '../../shapes/armchair-sink.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.armchair-sink',
  title: 'Sinking into armchairs',
  category: 'ambient',
  use: 'Place between two lounge chairs when tired sitters settle back and sink into the cushions.',
  find: {
    en: ['seated figures sinking into chairs', 'slump into armchairs', 'sagging seat cushions', 'tired people sitting down', 'recline in a soft chair'],
    zh: ['坐着的人陷进椅子里', '瘫坐在扶手椅上', '坐垫下陷', '疲惫地向后靠'],
  },
  events: ['land'],
  timing: 'once', duration: 2.1, extent: 2.02, extentMax: 2.62,
  kind: 'figure', objects: ['chairs', 'sitters', 'armrests'],
  params: {
    count: { default: 2, min: 1, max: 2, about: 'Number of occupied chairs, one in profile or two facing each other.' },
    size: { default: 1, min: 0.78, max: 1.14, about: 'Scale of each occupied chair and its surrounding space.' },
    spacing: { default: 0.99, min: 0.9, max: 1.25, about: 'Distance of each chair from the midpoint in a pair.' },
    depth: { default: 0.235, min: 0.12, max: 0.276, about: 'Distance the hips press down into the padding.' },
    recline: { default: 0.176, min: 0.075, max: 0.218, about: 'How far the shoulders roll back behind the hips.' },
    back: { default: 0.56, min: 0.33, max: 0.72, about: 'Height of the upholstered chair back above its middle.' },
    settle: { default: 0.37, min: 0.23, max: 0.46, about: 'Fraction of the play spent sinking into the chair.' },
    stagger: { default: 0.1, min: 0.01, max: 0.17, about: 'Delay between the two sitters as a fraction of the play.' },
  },
  variants: {
    readingNook: { about: 'One tall armchair for a quiet moment alone.', params: { count: 1, size: 1.14, back: 0.72, settle: 0.46 }, colors: ['#48a48c', '#173553', '#ffb657'] },
    exhausted: { about: 'Both figures flop back together after a long day.', params: { depth: 0.276, recline: 0.218, stagger: 0.01, settle: 0.23 }, speed: 1.21, colors: ['#ed8062', '#743151', '#97ded9'] },
    waitingRoom: { about: 'Widely spaced low seats give just a little under the sitters.', params: { spacing: 1.23, back: 0.34, depth: 0.13, recline: 0.08, stagger: 0.16 }, colors: ['#899cce', '#324774', '#e6b458'] },
  },
  build(fx) {
    const { count, size, spacing, depth, recline, back, settle, stagger } = fx.p as Record<
      'count' | 'size' | 'spacing' | 'depth' | 'recline' | 'back' | 'settle' | 'stagger', number>;
    const calm = fx.reduced;
    const seats = Math.round(count);
    const scale = size * Math.sqrt(fx.intensity);
    const envelope = (u: number) => smooth(u / 0.125) * smooth((0.976 - u) / 0.21);
    for (let i = 0; i < seats; i++) {
      const side = i === 0 ? 1 : -1;
      const x = seats === 1 ? 0 : -side * spacing * scale;
      const height = fx.rand.range(0.91, 1.045);
      const weight = depth * fx.rand.range(0.93, 1.02);
      const start = 0.115 + i * stagger;
      const progress = (u: number) => (u - start) / settle;
      const load = (u: number) => {
        const t = progress(u);
        if (calm) return weight * (0.46 + 0.54 * smooth(t));
        return weight * (smooth(t / 0.82) + 0.085 * smooth((t - 0.64) / 0.18) - 0.115 * smooth((t - 0.82) / 0.22) + 0.03 * smooth((t - 1.04) / 0.2));
      };
      const lean = (u: number) => recline * (calm ? 0.53 + 0.47 * smooth(progress(u)) : 1.26 * smooth((progress(u) - 0.08) / 0.9) - 0.26);
      // 3D-first: every drawing stands upright in space on its own depth plane, so the chair body sits at the
      // seat's centre, the sitter inside the frame, the near armrest and sleeve proud in front and the pressed
      // seat creases on the near side of the cushion. Flat 2D hosts project the same layers at z = 0 and skip
      // their facing, so the 2D sheet stays the unchanged drawing.
      const plane = (z: number) => (u: number): [number, number, number] => [x * envelope(u), 0, z * scale * envelope(u)];
      const layer = {
        pos: plane(0.08), facing: 'upright' as const,
        size: (u: number) => scale * envelope(u), dur: fx.duration, glow: 0,
      };
      const person = { ...layer, name: 'sitters', color: 'accent', color2: 'core', color3: 'secondary' } as const;
      const pose = { side, load, lean, height, bun: i };
      const contact = start + settle * 0.68;
      fx.shape(seatCreases, {
        name: 'pressure', at: (contact - 0.12) * fx.duration, dur: 0.25 * fx.duration,
        pos: [x, 0, 0.02 * scale], facing: 'upright', size: scale, color: 'primary', color2: 'accent', glow: 0.12,
        p: { side, phase: u => calm ? 0.46 : u }, alpha: u => smooth(Math.min(u, 1 - u) * 3.3),
      });
      fx.shape(upholsteredSeat, { ...layer, pos: plane(0), name: 'chairs', color: 'secondary', color2: 'primary', p: { side, load, back } });
      fx.shape(restingProfile, { ...person, p: pose });
      fx.shape(rolledArm, { ...layer, pos: plane(0.28), name: 'armrests', color: 'secondary', color2: 'primary', p: { side, load } });
      fx.shape(restingProfile, { ...person, pos: plane(0.30), p: { ...pose, sleeve: 1 } });
      fx.sound('hit', { at: contact * fx.duration, pitch: 0.65 * height, volume: 0.17 });
    }
  },
});
