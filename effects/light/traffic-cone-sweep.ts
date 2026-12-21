import { defineEffect } from '../../core/index.ts';
import { coneFoot, coneShell, roadSpill } from '../../shapes/traffic-cone-sweep.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.traffic-cone-sweep',
  title: 'Headlights on traffic cones',
  category: 'light',
  use: 'Place at road level in the middle of a row of traffic cones as a vehicle passes from left to right.',
  find: {
    en: ['traffic cones reflecting passing light', 'headlights sweeping across road cones', 'reflective tape lighting up in sequence', 'roadwork safety cone glints'],
    zh: ['车灯扫过反光路锥', '交通锥反光带依次亮起', '施工雪糕筒反光'],
  },
  events: ['level.start'],
  timing: 'once', duration: 1.8,
  extent: 2.95, extentMax: 4.55, center: [0, 0.62],
  kind: 'sweep', objects: ['cones', 'bases'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of cones along the shoulder.' },
    spacing: { default: 1.52, min: 1.31, max: 1.85, about: 'Distance between the centres of neighbouring bases.' },
    height: { default: 1.72, min: 1.25, max: 2.14, about: 'Height of the upright shells above the road.' },
    tape: { default: 1, min: 0.62, max: 1.45, about: 'Width of both retroreflective sleeves.' },
    crossing: { default: 0.52, min: 0.3, max: 0.64, about: 'Fraction of the play between the first and last reflections.' },
    beam: { default: 0.2, min: 0.12, max: 0.32, about: 'How long each cone stays within the headlight beam, in play fractions to either side of its peak.' },
    flare: { default: 0.56, min: 0.28, max: 0.83, about: 'Reach of the specular streak along the lower band.' },
    spill: { default: 0.91, min: 0.52, max: 1.24, about: 'Distance the light spreads along the road.' },
  },
  variants: {
    roadworks: { about: 'A work zone of four orange cones with broad silver tape.', colors: ['#ff681c', '#77230f', '#dfedff', '#fffbd7'], scale: 0.96, params: { count: 4, tape: 1.34, height: 1.51, spacing: 1.33 } },
    oncoming: { about: 'A pair of tall gate cones catches an approaching car from the opposite direction.', reverse: true, params: { count: 2, height: 2.12, spacing: 1.84, beam: 0.3 }, speed: 0.84 },
    expressway: { about: 'A fast, narrow sweep kicks sharp blue glints off four low lane markers.', colors: ['#ffb324', '#833821', '#81dfff', '#f6fdff'], scale: 0.82, params: { height: 1.28, count: 4, crossing: 0.4, beam: 0.13, flare: 0.79 }, speed: 1.28 },
  },
  build(fx) {
    const { count, spacing, height, tape, crossing, beam, flare, spill } = fx.p as Record<
      'count' | 'spacing' | 'height' | 'tape' | 'crossing' | 'beam' | 'flare' | 'spill', number>;
    const n = Math.round(count);
    const strength = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const presence = (u: number) => smooth(u / 0.13) * smooth((0.955 - u) / 0.145);
    const passing = calm ? crossing * 0.44 : crossing;
    const half = calm ? beam * 1.5 : beam;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing + fx.rand.range(-0.035, 0.035);
      const h = height * fx.rand.range(0.955, 1.045) / 1.8;
      const w = Math.min(h * 0.55, spacing * 0.38);
      const peak = 0.48 + passing * (i / (n - 1) - 0.5);
      const phase = (u: number) => (u - peak) / half;
      const focus = (u: number) => smooth(1 - Math.abs(phase(u)));
      const side = (u: number) => 0.85 * Math.max(-1, Math.min(1, phase(u) * 1.6));
      const light = (u: number) => Math.min(1, focus(u) * strength * (calm ? 0.66 : 1));
      const sizeX = (u: number) => w * presence(u);
      const sizeY = (u: number) => h * presence(u);
      // The foot and headlamp footprint share the same ground anchor. The
      // upright profile grows from the socket, never from its midpoint.
      fx.shape(roadSpill, {
        name: 'headlights', space: 'ground', pos: [x, -0.46 * spill],
        size: [u => 1.55*w*presence(u)*Math.sqrt(focus(u)), u => spill*presence(u)*Math.sqrt(focus(u))],
        color: 'accent', color2: 'secondary', alpha: u => 0.7 * light(u), glow: 0.56, p: { side },
      });
      fx.shape(coneFoot, {
        name: 'bases', space: 'ground', pos: [x, 0], rot: fx.rand.range(-0.16, 0.16),
        size: [u => sizeX(u)*1.34, u => sizeX(u)*0.78], color: 'secondary', color2: 'primary', p: { shine: light },
      });
      const profile = {
        pos: (u: number) => [x, 0.89*sizeY(u)] as [number, number], size: [sizeX, sizeY] as const,
        p: { tape, shine: light, side },
      };
      fx.shape(coneShell, { ...profile, name: 'cones', color: 'primary', color2: 'secondary', color3: 'accent' });
      fx.shape(coneShell, {
        ...profile, name: 'reflection', color: 'core', color2: 'accent', color3: 'primary', glow: 0.38,
        size: [u => 2.6*sizeX(u), sizeY],
        p: { ...profile.p, reflection: 1, slant: fx.rand.range(-0.08,0.08),
          flare: u => flare * light(u)**1.4 * (calm ? 0.33 : 1) },
      });
      fx.light({ name: 'headlights', pos: [x, h*0.57], radius: spill*1.4, color: 'accent', intensity: u => light(u)*presence(u) });
    }
    fx.sound('sweep', { at: fx.duration * (0.44 - passing/2), volume: 0.31, pitch: 0.76 });
  },
});
