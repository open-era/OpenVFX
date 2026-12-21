import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { deckChair, poolPaving } from '../../shapes/poolside-chair.ts';

export default defineEffect({
  id: 'shadow.poolside-chair', category: 'shadow', title: 'Poolside chair shadow stretching',
  kind: 'shadow', objects: ['paving', 'pool', 'chair'],
  use: 'Place at the rear feet of a poolside chair as the afternoon sun stretches its shadow across the deck.',
  find: {
    en: ['poolside chair shadow stretching', 'deck chair shadow lengthening on tiles', 'lounge chair by the swimming pool', 'late afternoon pool deck shade'],
    zh: ['泳池边的躺椅影子拉长', '折叠椅投影', '游泳池畔的夕阳', '日光椅长影'],
  },
  events: ['level.complete'], timing: 'once', duration: 3.6,
  center: [0.48, -0.42], extent: 2.69, extentMax: 3.32,
  params: {
    reach: { default: 1.54, min: 1.06, max: 1.85, about: 'Final forward projection per unit of chair height.' },
    drift: { default: 1.05, min: 0.48, max: 1.45, about: 'Sideways spread of the shadow at sundown.' },
    span: { default: 0.59, min: 0.45, max: 0.72, about: 'Half the distance between the side rails.' },
    recline: { default: 0.29, min: 0.13, max: 0.46, about: 'Setback of the top rail from the folding hinge.' },
    slats: { default: 5, min: 3, max: 7, about: 'Number of horizontal straps across the chair back.' },
    web: { default: 0.68, min: 0.46, max: 0.89, about: 'Fraction of each strip of sunlight blocked by the webbing.' },
    tiles: { default: 6, min: 3, max: 10, about: 'Number of paving stones across the pool deck.' },
    sundown: { default: 0.72, min: 0.46, max: 0.82, about: 'Fraction of the scene spent extending the shadow.' },
  },
  variants: {
    sunset: { about: 'A long violet shadow crosses peach tiles under a coral chair.', colors: ['#ff7656', '#513673', '#ffcf88', '#fff4d6'], params: { reach: 1.85, drift: 1.38, tiles: 4, slats: 4 } },
    cabana: { about: 'Wide turquoise webbing casts a short shadow on a crowded mosaic deck.', colors: ['#16c6c8', '#173961', '#5fb4ed', '#fff5d2'], params: { web: 0.86, span: 0.72, tiles: 10, reach: 1.08, recline: 0.44 } },
    bareDeck: { about: 'Only the striped ground shadow for a game that supplies its own chair and pool.', objects: false, params: { slats: 3, web: 0.53, drift: 0.55, reach: 1.77 } },
  },
  build(fx) {
    const { reach, drift, span, recline, slats, web, tiles, sundown } = fx.p as Record<'reach' | 'drift' | 'span' | 'recline' | 'slats' | 'web' | 'tiles' | 'sundown', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * Math.PI * 2;
    const azimuth = drift * (0.95 + 0.1 * fx.rand.next());
    const size = (u: number) => k * ease.smooth(clamp01(u / 0.12)) * ease.smooth(clamp01((0.985 - u) / 0.17));
    const dusk = (u: number) => ease.smooth(clamp01((u - 0.05) / sundown));
    const travel = (u: number) => fx.reduced ? 0.53 + 0.22 * dusk(u) : dusk(u);
    const box = Math.max(2.37, 1.36 * azimuth + recline + span - 0.33, 1.36 * reach + 0.23 * span - 0.77 * recline - 0.27);
    const placement = (u: number): [number, number] => [0.48 * size(u), -0.42 * size(u)];
    const geometry = { span, recline, slats: Math.round(slats), web, box };
    const panel = { space: 'ground' as const, dur: fx.duration, glow: 0 };
    fx.shape(poolPaving, {
      ...panel, name: 'paving', pos: u => [0.48 * size(u), -0.19 * size(u)],
      size: [u => box * size(u) / 0.887, u => (box - 0.18) * size(u) / 0.887],
      color: 'core', color2: 'secondary', color3: 'accent', p: { tiles: Math.round(tiles), dusk },
    });
    fx.shape(poolPaving, {
      ...panel, name: 'pool', pos: u => [0.48 * size(u), (-0.08 - box) * size(u)],
      size: [u => box * size(u) / 0.887, u => 0.41 * size(u)],
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { tiles: Math.round(tiles), water: 1, phase: u => phase + (fx.reduced ? 0.3 : 3.8) * u },
    });
    fx.shape(deckChair, {
      ...panel, name: 'shadow', pos: placement, size: u => box * size(u),
      color: fx.recoloured('shadow') ? 'primary' : 'secondary', color2: 'secondary',
      p: { ...geometry, cast: 1, tone: fx.recoloured('shadow') ? 0.8 : 0.39,
        dx: u => 0.18 + (azimuth - 0.18) * travel(u), dy: u => -0.69 - (reach - 0.69) * travel(u) },
    });
    fx.shape(deckChair, {
      ...panel, name: 'chair', pos: placement, size: u => box * size(u),
      color: 'primary', color2: 'secondary', color3: 'core', p: geometry,
    });
    fx.sound('hit', { volume: 0.08, pitch: 0.74, at: 0.34 });
  },
});
