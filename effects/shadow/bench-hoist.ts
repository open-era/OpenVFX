import { defineEffect, ease } from '../../core/index.ts';
import { benchFrame, benchBoards, benchWinch, hoistLinks } from '../../shapes/bench-hoist.ts';

const duration = 3.6;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

function windUp(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { length, swing, links, thickness, wheel, boards, pace, shade } = fx.p as Record<
      'length' | 'swing' | 'links' | 'thickness' | 'wheel' | 'boards' | 'pace' | 'shade', number>;
    const phase = fx.rand.range(-0.55, 0.55);
    const grain = fx.rand.range(1, 8);
    const pull = (u: number) => smooth((u - 0.105) / pace);
    const wound = (u: number) => calm ? 0.28 + 0.42 * pull(u) : pull(u);
    const sway = (u: number) => swing * (calm ? 0.08 : 1) * Math.sin(13 * u + phase) * (1 - 0.8 * pull(u));
    const size = (u: number) => 2.5 * Math.sqrt(fx.intensity) * smooth(u / 0.1) * smooth((0.99 - u) / 0.17);
    const base = { size, dur: duration, glow: 0 };
    const paint = { color: 'primary', color2: 'secondary', color3: 'accent' } as const;
    fx.shape(benchFrame, { ...base, ...paint, name: 'trestle' });
    fx.shape(benchBoards, { ...base, ...paint, name: 'planks', p: { boards: Math.round(boards), grain, wound } });
    // Both projections use the same number of exposed links and the same pendulum phase.
    const chain = { wound, sway, links: Math.round(links), thickness };
    fx.shape(hoistLinks, {
      ...base, name: 'shadow', color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'primary',
      color3: 'accent', p: { ...chain, cast: 1, length, shade },
    });
    fx.shape(benchWinch, {
      ...base, ...paint, name: 'crank', p: { wheel, turn: u => phase - wound(u) * (calm ? 2 : 7.8) },
    });
    fx.shape(hoistLinks, { ...base, name: 'chain', color: 'secondary', color2: 'accent', color3: 'core', p: chain });
    fx.sound('click', { at: 0.105 * duration, volume: 0.32, pitch: 0.78 });
    fx.sound('click', { at: (0.105 + pace) * duration, volume: 0.41, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'shadow.bench-hoist', title: 'Shortening shadow on a workbench', category: 'shadow',
  use: 'Centre on a workshop station as a hand crank winds in a chain and pulls its shadow back across the boards.',
  find: {
    en: ['shortening shadow on workbench', 'retracting hook shadow', 'winch winding up', 'workshop bench chain shade'],
    zh: ['工作台上的影子缩短', '收起吊钩', '手摇绞盘', '台面上的链条投影'],
  },
  events: ['level.start'], timing: 'once', duration, extent: 2.5, kind: 'shadow',
  objects: ['trestle', 'planks', 'crank'],
  params: {
    length: { default: 1.04, min: 0.62, max: 1.12, about: 'Reach of the hook shadow across the work surface.' },
    swing: { default: 0.19, min: 0.04, max: 0.42, about: 'Pendulum sweep of the free chain in radians.' },
    links: { default: 6, min: 4, max: 8, about: 'Number of visible links before the crank turns.' },
    thickness: { default: 1, min: 0.76, max: 1.22, about: 'Gauge of the links and the curved hook.' },
    wheel: { default: 0.18, min: 0.13, max: 0.23, about: 'Radius of the hand wheel on the hoist.' },
    boards: { default: 4, min: 2, max: 6, about: 'Number of planks across the depth of the top.' },
    pace: { default: 0.61, min: 0.38, max: 0.71, about: 'Fraction of the play spent taking in chain.' },
    shade: { default: 0.93, min: 0.58, max: 1, about: 'Depth of the shadow in the light on the planks.' },
  },
  variants: {
    swingingChain: { about: 'A loose, heavy chain swings wide as its long shadow draws in.',
      params: { swing: 0.42, thickness: 1.2, links: 4, pace: 0.71 }, colors: ['#dbac6b', '#533853', '#ffe7ad'] },
    floorCrank: { about: 'A large crank reels the shadow across the floorboards without a bench beneath it.',
      parts: { trestle: { off: true } }, params: { wheel: 0.23, swing: 0.05, boards: 6, pace: 0.49 },
      colors: ['#92b5ba', '#2c4259', '#ffd365'] },
    quickLift: { about: 'A compact winch snaps a short, fine chain back in a single quick lift.',
      speed: 1.4, params: { wheel: 0.13, pace: 0.4, thickness: 0.8, length: 0.7, boards: 2, links: 8 } },
    sunriseSwing: { about: 'A loose chain swings wide aside in warm low sunrise light, throwing a long orange shadow.',
      speed: 0.85, colors: ['#ff8f2e', '#4a1f45', '#ffe49a'], params: { swing: 0.42, length: 1.12, shade: 0.68, links: 5, thickness: 0.92, pace: 0.6 } },
  },
  build: windUp(false), reduced: windUp(true),
});
