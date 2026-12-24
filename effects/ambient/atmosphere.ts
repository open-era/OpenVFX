import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskSky, earthShadow, horizonHaze, skyRim } from '../../shapes/ambient-earthshadow.ts';

type Param =
  | 'rise'
  | 'rim'
  | 'haze'
  | 'arch'
  | 'horizon'
  | 'dusk'
  | 'stars'
  | 'soft'
  | 'blush'
  | 'discSize'
  | 'haloRadius'
  | 'arcs'
  | 'bandCount'
  | 'bandWobble'
  | 'aurora'
  | 'eclipseCover'
  | 'riseSink';

/** Half the height of the effect's square, in units: a whole-screen effect has no real size, so this frames its stars. */
const EXTENT = 5;
/** Seconds the whole play takes: a quarter of an hour of real dusk, kept to the part a player can watch. */
const DURATION = 9;

/**
 * The shadow of the Earth on the eastern sky at sunset, widened to cover celestial discs, ice-crystal halos and
 * tangent arcs, stratified planetary bands, eclipses, sun/moon rise and sink, and overhead aurora curtains. `calm`
 * is the reduced-motion version: the sky and celestial body hold steady and fade cleanly in and out.
 */
function sky(fx: Fx<Param>, calm: boolean): void {
  const {
    horizon, rise, rim, arch, dusk, soft,
    discSize, haloRadius, arcs, bandCount, bandWobble, aurora, eclipseCover, riseSink,
  } = fx.p;
  const px = fx.look.theme.pixel;
  const seed = fx.rand.next();
  const discX = (fx.rand.next() - 0.5) * 0.34;
  /** Height of the sky above the horizon, in screen units (the screen is 2 high). */
  const room = 1 - horizon;
  const edge = rise * room;
  /** How far up the band's edge has climbed, 0..1: a quick start that slows as it nears its height. */
  const climb = calm ? () => 1 : (u: number): number => ease.outCubic(Math.min(1, u / 0.7));
  const lift = (u: number): number => edge * climb(u);

  // Celestial body vertical trajectory driven by `riseSink` (-1 sinks into horizon, 0 holds steady, +1 rises up).
  const midY = Math.min(0.68 - discSize * 0.5, horizon + 0.70 * room);
  const travel = 0.24 * room * riseSink;
  const discY = (u: number): number => {
    const t = calm ? 0.5 : ease.smooth(Math.min(1, u / 0.85));
    return Math.min(0.76 - discSize * 0.65, midY + travel * (t - 0.5) * 2);
  };
  const wob = calm ? 0 : bandWobble;
  const bands = Math.round(bandCount);

  // The haze: low, pale, there from the start. `haze` 0 leaves it out.
  fx.post(horizonHaze, {
    name: 'haze', color: 'core', color2: 'primary',
    alpha: keys([0, 0], [0.16, 0.5 * fx.p.haze], [0.7, 0.5 * fx.p.haze], [0.97, 0]),
    p: { horizon, depth: 0.14 + 0.5 * fx.p.haze, soft, px },
  });
  // The dusk: appears under the band as it is lost, and lets go at the very end.
  fx.post(duskSky, {
    name: 'dusk', color: 'secondary', color2: 'accent',
    alpha: keys([0, 0], [0.38, 0], [0.76, 0.6 * dusk], [0.9, 0.5 * dusk], [1, 0]),
    p: { horizon, px },
  });
  // The shadow: the blue band, climbing and then dissolving into the dusk (or stratified into planetary bands).
  fx.post(earthShadow, {
    name: 'shadow', color: 'primary', color2: 'secondary',
    alpha: keys([0, 0], [0.1, 0.8], [0.62, 0.8], [0.93, 0], [1, 0]),
    p: { horizon, rise: lift, arch, soft, px, bands, wobble: wob, seed },
  });
  // The rim: broad at last, but pale. It starts thin and vivid and ends wide, washed out and gone.
  fx.post(skyRim, {
    name: 'rim', color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.12, fx.p.blush], [0.5, fx.p.blush], [0.86, 0], [1, 0]),
    p: {
      horizon, rise: lift, arch, soft, px, bands, wobble: wob, seed,
      width: (u) => rim * (0.3 + 0.7 * ease.smooth(Math.min(1, Math.max(0, (u - 0.1) / 0.65)))),
      wash: keys([0, 0], [0.25, 0], [0.8, 0.9], [1, 1]),
    },
  });
  // Celestial disc, halo, tangent arcs, eclipse corona and overhead aurora curtains.
  fx.post(duskSky, {
    name: 'celestial', color: 'primary', color2: 'accent', color3: 'core',
    alpha: calm
      ? keys([0, 0], [0.3, 0.52], [0.7, 0.52], [1, 0])
      : keys([0, 0], [0.14, 0.92], [0.76, 0.92], [0.96, 0], [1, 0]),
    p: {
      horizon,
      px,
      celestial: 1,
      discX,
      discY,
      discSize,
      haloRadius,
      arcs: Math.round(arcs),
      aurora,
      eclipse: eclipseCover,
      soft,
      wobble: wob,
      seed,
    },
  });
  // The first stars, coming out of the dark overhead as the rim goes.
  if (!calm && fx.p.stars > 0) {
    fx.sprites({
      name: 'stars', sprite: 'mote', at: DURATION * 0.4, emit: DURATION * 0.18, count: Math.round(fx.p.stars * fx.intensity),
      life: [1.8, 3.2], from: { shape: 'box', w: 9, h: 3, at: [0, 2.6] }, speed: 0, size: [0.07, 0.14], sizeOver: bump(0.45),
      alphaOver: bump(0.45), color: ['core', 'accent', 'core'], glow: 0.8,
    });
  }
  fx.sound('rise', { volume: 0.35, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.atmosphere',
  title: 'Earth\'s shadow',
  category: 'ambient',
  kind: 'sky',
  objects: [],
  use: 'The sky over a scene: dusk and Earth\'s shadow, moon or sun discs with ice halos and tangent arcs, planetary bands, aurora curtains, or an eclipse.',
  find: {
    en: ['earth shadow', 'belt of venus', 'twilight wedge', 'dusk', 'sunset sky', 'evening falls', 'twilight', 'sky at dusk', 'anti-twilight arch', 'moon halo', 'planet bands', 'aurora', 'eclipse', 'sun sink', 'celestial disc'],
    zh: ['地球影子', '维纳斯带', '黄昏', '暮色', '日落天空', '傍晚', '暮光', '月晕', '行星条纹', '极光', '日食', '日落沉没'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  params: {
    rise: { default: 0.5, min: 0.2, max: 0.95, about: 'How high the shadow band\'s edge climbs, as a share of the sky between the horizon and the top of the screen.' },
    rim: { default: 0.22, min: 0.06, max: 0.5, about: 'How broad the pink rim becomes at its widest, in screen heights: 0.06 a thin line, 0.5 a quarter of the screen.' },
    haze: { default: 0.5, min: 0, max: 1, about: 'Depth of the pale haze lying on the horizon: 0 for none, 1 a deep bank that veils the band\'s foot.' },
    arch: { default: 0.25, min: 0, max: 0.6, about: 'How much the band\'s edge sags toward the sides of the screen: 0 a flat edge, 0.6 a tall dome.' },
    horizon: { default: -0.45, min: -0.8, max: 0, about: 'Where the horizon line stands on the screen, from -0.8 near the bottom to 0 the middle.' },
    dusk: { default: 0.7, min: 0, max: 1, about: 'How deep the dusk colour grows over the whole sky as the band merges into it: 0 for none.' },
    stars: { default: 24, min: 0, max: 60, about: 'Stars that come out overhead as the dusk deepens: 0 for none. Rounded to a whole number.' },
    soft: { default: 1, min: 0.2, max: 3, about: 'Softness of the band\'s and the rim\'s edges in soft-edged themes: 0.2 nearly crisp, 3 a wide feather. Flat themes keep hard edges.' },
    blush: { default: 0.8, min: 0.3, max: 1, about: 'How vivid the pink rim is while it is at its strongest.' },
    discSize: { default: 0.08, min: 0, max: 0.42, about: 'Radius of the moon or sun disc in screen units; 0 hides the disc while leaving its halo.' },
    haloRadius: { default: 0.36, min: 0, max: 0.85, about: 'Radius of the luminous atmospheric halo ring around the celestial body; 0 for no halo.' },
    arcs: { default: 0, min: 0, max: 4, about: 'Number of ice-crystal tangent arcs and parhelia flanking the halo (0 for none, up to 4); rounded to a whole number.' },
    bandCount: { default: 1, min: 1, max: 6, about: 'Number of stratified planetary or atmospheric bands across the sky dome; 1 keeps the single twilight arch.' },
    bandWobble: { default: 0, min: 0, max: 1, about: 'Wave distortion rippling along the sky band edges and aurora curtains; 0 keeps smooth arcs.' },
    aurora: { default: 0, min: 0, max: 1, about: 'Strength of shimmering vertical aurora curtains waving across the upper sky; 0 for none.' },
    eclipseCover: { default: 0, min: 0, max: 1, about: 'How much of the celestial disc is occluded in eclipse, flaring a bright corona as it approaches 1; 0 for no eclipse.' },
    riseSink: { default: 0, min: -1, max: 1, about: 'Vertical motion of the celestial disc over the play: -1 sinks into the horizon, 0 holds steady, 1 rises into the sky.' },
  },
  variants: {
    polar: {
      about: 'A frozen-clear evening with a bright moon halo and twin ice arcs, icy blue band, pale rose rim and a crowd of stars.',
      colors: ['#7fc4ff', '#1b3866', '#ffc4e6', '#f2fbff'], params: { haze: 0.15, stars: 50, rim: 0.14, arch: 0.1, discSize: 0.15, haloRadius: 0.48, arcs: 2 },
    },
    ember: {
      about: 'A smoke-veiled evening: a deep plum stratified band under an orange rim and heavy haze, no stars.',
      colors: ['#6c3d62', '#27122c', '#ff7a35', '#ffd9a8'], params: { haze: 0.95, rim: 0.4, stars: 0, dusk: 1, bandCount: 3, bandWobble: 0.45, discSize: 0.12, haloRadius: 0.34 },
    },
    slow: {
      about: 'A slow dusk at half speed with a thin, long-lived rim, for a quiet scene.',
      speed: 0.5, params: { rim: 0.1, blush: 0.55 },
    },
    towering: {
      about: 'Stratified planetary bands climbing almost to the top of the screen with wavy jet-stream edges and a broad rim.',
      params: { rise: 0.92, arch: 0.05, rim: 0.42, haze: 0, bandCount: 5, bandWobble: 0.4, discSize: 0.16, haloRadius: 0.42 },
    },
    glasslake: {
      about: 'A low band over a high horizon: the shadow barely lifts, the dusk stays pale and the stars are few.',
      params: { horizon: -0.1, rise: 0.25, dusk: 0.25, stars: 8, soft: 2.5, discSize: 0.07, haloRadius: 0.2 },
    },
    nightHaze: {
      about: 'A deep indigo night sky filled with bright stars above a heavy bank of pale misty horizon haze, with no sunset rim.',
      colors: ['#101e3d', '#1c3157', '#8db0d9', '#dceeff'],
      intensity: 1.25,
      glow: 1.25,
      params: { horizon: -0.45, rise: 0.65, arch: 0.12, haze: 1, dusk: 1, stars: 60, soft: 2.8, discSize: 0.14, haloRadius: 0.44, arcs: 1 },
      parts: {
        rim: { off: true },
        haze: { colors: ['#dceeff', '#486894'] },
        dusk: { colors: ['#060c1f', '#89add6'] },
        stars: { colors: ['#ffffff', '#c4dfff'], offset: [0, -0.7] },
      },
    },
    horizonStars: {
      about: 'Low stars along a deep red-brown horizon haze band that redden from warm white to crimson and dim out into the night.',
      colors: ['#1c1118', '#0a060b', '#c93822', '#ffbfa0'],
      intensity: 1.2,
      glow: 1.15,
      params: { horizon: -0.25, rise: 0.28, arch: 0.05, rim: 0.14, blush: 0.45, haze: 0.85, dusk: 0.65, stars: 60, soft: 2.4, discSize: 0.06, haloRadius: 0.18 },
      parts: {
        haze: { colors: ['#b83c24', '#260b10'] },
        rim: { colors: ['#a82818', '#3d0c0a'] },
        stars: {
          offset: [0, -2.1],
          colors: [{ at: 0, color: '#fff8e6' }, { at: 0.35, color: '#ff9044' }, { at: 0.72, color: '#cc2816' }, { at: 1, color: '#6b0c0a' }],
        },
      },
    },
    lowSunset: {
      about: 'A warm golden-copper sun sinking into a low amber horizon band and fading into dusk, with no shadow band or stars.',
      colors: ['#d95b1e', '#3b1218', '#ff9436', '#ffb84d'],
      intensity: 1.2,
      glow: 1.2,
      params: { horizon: -0.8, rise: 0.2, arch: 0.04, rim: 0.4, blush: 0.8, haze: 0.95, dusk: 1, stars: 0, soft: 3, discSize: 0.24, haloRadius: 0.5, arcs: 1, riseSink: -1 },
      parts: {
        shadow: { off: true },
        rim: { off: true },
        dusk: { speed: 1.6, colors: ['#3b1218', '#ff9436'] },
        haze: { colors: ['#c94514', '#ffb84d'] },
      },
    },
    shadowStars: {
      about: 'A deepening dark shadow climbs across the whole sky with no rim or horizon haze, swallowing the scene until only bright stars remain.',
      colors: ['#182652', '#03050d', '#9ec2f5', '#ffffff'],
      intensity: 1.5,
      glow: 1.5,
      params: { horizon: -0.8, rise: 0.95, arch: 0.05, haze: 0, dusk: 1, stars: 60, soft: 1.8, discSize: 0, haloRadius: 0.18 },
      parts: {
        haze: { off: true },
        rim: { off: true },
        shadow: { colors: ['#182652', '#03050d'] },
        dusk: { colors: ['#03050d', '#0b1430'] },
        stars: { colors: ['#ffffff', '#cce4ff'], size: 1.55, offset: [0, -0.3] },
      },
    },
    duneDusk: {
      about: 'A warm desert sunset: a tall violet dusk shade climbs over a sandy terracotta horizon rimmed in coral, with no stars.',
      colors: ['#7a5c9e', '#241a3d', '#ff6f3a', '#ffe2b0'],
      intensity: 1.1,
      glow: 1.1,
      params: { horizon: -0.55, rise: 0.78, arch: 0.15, rim: 0.2, blush: 0.9, haze: 0.35, dusk: 0.8, stars: 0, soft: 1.2, discSize: 0.18, haloRadius: 0.36, riseSink: -0.6 },
      parts: {
        haze: { colors: ['#ffd28a', '#c96a3c'] },
        shadow: { colors: ['#7a5c9e', '#241a3d'] },
        dusk: { colors: ['#241a3d', '#ff7a3c'] },
        rim: { colors: ['#ff6f3a', '#ffe2b0'] },
      },
    },
    aurora: {
      about: 'Shimmering emerald and violet polar aurora curtains rippling across a starry night sky above a quiet horizon.',
      colors: ['#2ef2a4', '#162447', '#b44cff', '#e0fff4'],
      params: { horizon: -0.55, rise: 0.36, arch: 0.1, rim: 0.14, blush: 0.35, haze: 0.22, dusk: 0.88, stars: 48, discSize: 0.08, haloRadius: 0.22, aurora: 1, bandWobble: 0.35 },
    },
    eclipse: {
      about: 'A total celestial eclipse high in a darkened twilight sky, framed by a blazing corona, wide halo and luminous tangent arcs.',
      colors: ['#ffb84d', '#141933', '#ff5e3a', '#fff6d6'],
      params: { horizon: -0.5, rise: 0.62, arch: 0.14, rim: 0.18, blush: 0.45, haze: 0.2, dusk: 0.95, stars: 42, discSize: 0.26, haloRadius: 0.56, arcs: 3, eclipseCover: 1, riseSink: 0.35 },
    },
  },
  source: 'atmosphere/shadow-of-the-earth',
  build(fx) {
    sky(fx, false);
  },
  // Reduced motion: the band is already up; it fades in, the rim pales and it fades out, with no climbing and no stars.
  reduced(fx) {
    sky(fx, true);
  },
});
