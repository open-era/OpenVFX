import { defineEffect } from '../../core/index.ts';
import { shiftingWings } from '../../shapes/shifting-wings.ts';

function soften(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'shadow.birds-to-moths',
  title: 'Birds morph into moth shadows',
  category: 'shadow', kind: 'shadow', objects: [],
  use: 'Centre on a flock crossing a patch of light as a spell turns the birds into moth shadows.',
  find: {
    en: ['birds morph into moth shadows', 'flock of birds turning into moths', 'flying silhouettes change wings', 'shadow metamorphosis'],
    zh: ['群鸟化为蛾影', '飞鸟变飞蛾', '鸟群剪影变形', '蛾翼暗影'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.4, extent: 2.7, extentMax: 3.55,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of birds including the leader.' },
    span: { default: 1.23, min: 0.88, max: 1.5, about: 'Half span of the nearest bird in flight.' },
    spread: { default: 1, min: 0.85, max: 1.32, about: 'Spacing of the two flanks of the flock.' },
    beats: { default: 3, min: 1.5, max: 4.5, about: 'Wingbeats during the crossing before the moth flutter accelerates.' },
    turn: { default: 0.45, min: 0.31, max: 0.59, about: 'Fraction of the crossing at which the leader changes shape.' },
    breadth: { default: 1, min: 0.75, max: 1.15, about: 'Depth of the moth wings behind the leading edge.' },
    travel: { default: 1.55, min: 0.7, max: 2.1, about: 'Distance flown along the centre of the formation.' },
    dust: { default: 19, min: 6, max: 35, about: 'Scales shaken loose by the opening wings.' },
  },
  variants: {
    omen: { about: 'Three large, slow shadows change late in a close pass.', speed: 0.8, params: { count: 3, span: 1.5, beats: 1.5, turn: 0.58 } },
    swarm: { about: 'A scattered flight of small moths breaks formation early.', params: { count: 7, span: 0.92, spread: 1.23, beats: 4.3, turn: 0.32, dust: 35 } },
    moonlit: { about: 'Cool blue crescents show on broad wings gliding in place.', colors: ['#426ca0', '#191338', '#a3eaff'], params: { travel: 0.7, breadth: 1.15, dust: 9 } },
  },
  build(fx) {
    const { count, span, spread, beats, turn, breadth, travel, dust } = fx.p as Record<
      'count' | 'span' | 'spread' | 'beats' | 'turn' | 'breadth' | 'travel' | 'dust', number>;
    const calm = fx.reduced ? 0.25 : 1;
    const k = Math.sqrt(fx.intensity);
    const flock = Math.max(3, Math.min(7, Math.round(count * k)));
    // Preserve a gap around the leader even on a large, close-packed take.
    const spacing = spread + Math.max(0, 0.86 * span - spread) * 0.72;
    const drift = fx.rand.next() * 0.4 - 0.2;
    const phase = fx.rand.angle();
    const dur = fx.duration;
    const offsets: [number, number][] = [[0, 0], [-1.49, -0.94], [1.49, -0.84], [-1.47, 1.02], [1.4, 1.14], [0, -1.48], [0.1, 1.64]];
    // The flock flies as a loose wedge in depth: flanks trail behind or swing ahead of the leader.
    const depths = [0, -0.95, 0.8, 0.62, -0.78, 1.05, -1.12];
    for (let i = 0; i < flock; i++) {
      const [dx, dy] = offsets[i]!;
      const name = i === 0 ? 'leader' : 'flock';
      const base = span * k * (i === 0 ? 1 : (0.43 + fx.rand.next() * 0.13));
      const shift = phase + i * 1.68 + fx.rand.next() * 0.4;
      const when = turn + i * 0.014;
      const change = (u: number) => soften((u - when + 0.135) / 0.27);
      const beat = (u: number) => calm * Math.sin(shift + 6.283 * beats * (u + 0.85 * Math.max(0, u - when)) * (fx.reduced ? 0.4 : 1));
      const size = (u: number) => base * soften((u - i * 0.009) / 0.14) * soften((0.99 - i * 0.01 - u) / 0.18);
      const dz = depths[i]!;
      const yaw = -0.32 * dx / 1.5 + 0.18 * dz;
      fx.shape(shiftingWings, {
        name, dur, size, glow: 0,
        facing: [Math.sin(yaw), 0.12, Math.cos(yaw)],
        pos: u => [k * (dx * spacing + calm * (0.12 * Math.sin(shift + 5*u) + drift * (u - 0.5))),
          k * (dy * spacing + calm * travel * (u - 0.5) + 0.07 * beat(u)),
          k * spacing * (dz + calm * 0.22 * Math.sin(shift + 3 * u) + 0.05 * beat(u))],
        rot: u => -dx * 0.12 + calm * 0.16 * Math.sin(shift + u * 7),
        color: 'secondary', color2: i > 0 ? 'accent' : 'primary', color3: i > 0 ? 'primary' : 'accent',
        p: { change, beat, breadth, tone: fx.recoloured(name) ? 0.95 : fx.look.backdrop === 'light' ? 0.13 : 0.52 },
      });
    }
    fx.sprites({
      name: 'scales', sprite: 'shard', count: dust * fx.intensity, at: dur * (turn - 0.06), emit: 0.25,
      from: { shape: 'line', from: [-0.7 * span * k, 0], to: [0.7 * span * k, 0] },
      life: [0.29, 0.55], gravity: 2.6 * calm, speed: [0.45 * calm, 1.45 * calm], drag: 1.9,
      depthOffset: p => (p.r[3] - 0.5) * 1.1 * span * k * (0.3 + 0.7 * p.u),
      size: [0.046, 0.083], sizeOver: u => (1 - u * u) * soften(u * 7), aspect: 1.45,
      color: ['accent', 'primary', 'secondary'], glow: 0.2,
    });
    fx.sound('whoosh', { at: 0.08, volume: 0.21, pitch: 0.83 });
    fx.sound('sweep', { at: dur * (turn - 0.06), volume: 0.28, pitch: 1.45 });
  },
});
