import { defineEffect, ease, keys } from '../../core/index.ts';
import { blackoutVeil, shutterFlare, slitBeam } from '../../shapes/beam-blackout.ts';

export default defineEffect({
  id: 'transition.beam-blackout',
  title: 'White beam blackout',
  category: 'transition',
  use: 'Play across the screen for a blinding beam strike, then swap scenes on covered during the blackout.',
  find: {
    en: ['white beam flare then darkness', 'beam of light cuts to black', 'laser flash blackout', 'lens flare scene transition', 'white streak then fade to black'],
    zh: ['白色光束闪耀后陷入黑暗', '白光一闪切黑', '激光黑屏转场', '镜头光晕转黑场'],
  },
  events: ['scene.change', 'player.death', 'level.complete'],
  timing: 'transition',
  duration: 1.5,
  extent: 4,
  kind: 'transition',
  objects: [],
  params: {
    width: { default: 0.084, min: 0.043, max: 0.15, about: 'Peak beam thickness as a fraction of the screen height at the flare.' },
    tilt: { default: 0.04, min: -0.48, max: 0.48, about: 'Angle of the beam and its closing shadow in radians.' },
    radius: { default: 0.79, min: 0.45, max: 1.15, about: 'Reach of the flare in screen half-heights.' },
    points: { default: 5, min: 3, max: 9, about: 'Number of opposing pairs of star rays around the hot spot.' },
    strike: { default: 0.35, min: 0.26, max: 0.44, about: 'Fraction of the transition before the beam flares.' },
    hold: { default: 0.19, min: 0.1, max: 0.28, about: 'Fraction of the transition spent fully covered after the beam goes out.' },
    tint: { default: 0.08, min: 0.01, max: 0.31, about: 'How much colour remains in the darkness at the centre of the screen.' },
  },
  variants: {
    razor: { about: 'A needle of light cuts diagonally to a brief blackout for a quick room change.', speed: 1.3, params: { width: 0.044, tilt: -0.36, hold: 0.11, points: 3 } },
    supernova: { about: 'A broad golden beam blooms into a large many-pointed star before a long eclipse.', colors: { primary: '#ffce66', secondary: '#de6129', accent: '#ffefae', core: '#fffdf5' }, params: { width: 0.14, radius: 1.1, points: 8, hold: 0.26 } },
    deepSpace: { about: 'A cold blue horizon builds slowly and leaves a violet shadow over the next scene.', colors: { primary: '#677cff', secondary: '#4420ad', accent: '#54dcff', core: '#effcff' }, speed: 0.8, params: { tilt: 0, strike: 0.43, tint: 0.28, radius: 0.52 } },
    starlight: { about: 'A broad white flash clears into a lingering many-rayed star for a bright cosmic cut.', colors: ['#ffffff', '#d6ecff', '#9fd0ff'], params: { width: 0.15, tilt: 0, radius: 1.15, points: 9, strike: 0.26, hold: 0.14, tint: 0.31 }, parts: { flare: { delay: 0.65, speed: 0.5 } } },
  },
  build(fx) {
    const { width, tilt, radius, points, strike, hold, tint } = fx.p as Record<'width' | 'tilt' | 'radius' | 'points' | 'strike' | 'hold' | 'tint', number>;
    const axis = { focus: fx.rand.range(-0.19, 0.19), tilt };
    const phase = fx.rand.range(-0.34, 0.34);
    const strength = Math.sqrt(fx.intensity);
    const closed = strike + 0.115;
    const reveal = closed + hold;
    const progress = (u: number, a: number, b: number) => ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
    const power = keys([0, 0], [strike * 0.45, 0.23], [strike - 0.08, 0.42], [strike, 1], [closed, 0]);

    // Draw the shadow behind the beam. The screen stays opaque while the game swaps scenes.
    fx.post(blackoutVeil, {
      name: 'blackout', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => progress(u, 0.055, closed) * (1 - progress(u, reveal, 0.95)),
      p: { ...axis, tint, painted: fx.recoloured('blackout') ? 1 : 0, shut: u => progress(u, strike - 0.05, closed) },
    });
    const pale = fx.look.backdrop === 'light';
    fx.post(slitBeam, {
      name: 'beam', color: 'primary', color2: 'secondary', color3: 'core',
      alpha: u => progress(u, 0.055, 0.16) * (1 - progress(u, strike + 0.025, closed)),
      p: { ...axis, boost: pale && !fx.recoloured('beam') ? 1.7 : 0, width: width * strength, power, reach: u => progress(u, 0.055, strike * 0.76) },
    });
    fx.post(shutterFlare, {
      name: 'flare', color: 'accent', color2: 'primary', color3: 'core', flash: true,
      at: (strike - 0.09) * fx.duration, dur: 0.19 * fx.duration,
      alpha: u => progress(u, 0, 0.33) * (1 - progress(u, 0.54, 1)),
      p: { ...axis, boost: pale && !fx.recoloured('flare') ? 1.7 : 0, points: Math.round(points), phase, radius: u => radius * strength * (0.12 + 0.88 * progress(u, 0, 0.48)) * (1 - 0.94 * progress(u, 0.52, 1)) },
    });
    fx.signal('covered', (closed + hold / 2) * fx.duration);
    fx.sound('sweep', { at: 0.055 * fx.duration, pitch: 1.25 });
    fx.sound('hit', { at: strike * fx.duration, pitch: 0.72 });
  },
});
