import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { stormCloudBank, stormSheetFlash } from '../../shapes/storm-clouds.ts';

type Params = 'coverage' | 'darkness' | 'flicker' | 'sag' | 'drift' | 'wisps' | 'underlight' | 'virga';

// Six seconds: a whole number of drawings in both stepped themes (90 at 15 fps toon, 72 at 12 fps pixel).
const PERIOD = 6;
// Seconds the clouds take to thin apart and drift away after stop().
const RELEASE = 1.4;

/**
 * Smooth periodic internal sheet-lightning envelope over u in 0..1.
 * Produces 1..3 spaced pulses per 6 s cycle (well under 3 Hz), each a soft double-flicker tucked inside the cloud.
 */
function sheetPulse(u: number, rate: number, offset: number, calm: boolean): number {
  if (rate <= 0) return 0;
  const pulses = calm ? 1 : rate < 0.75 ? 1 : rate < 1.65 ? 2 : 3;
  const amp = clamp01(rate / 1.15) * (calm ? 0.42 : 1);
  const w = (u * pulses + offset) % 1;
  if (calm) {
    // Reduced motion: one slow gentle luminous swell inside the cloud deck, never a sharp flicker.
    return amp * Math.sin(Math.PI * clamp01((w - 0.25) / 0.5)) ** 2;
  }
  // Primary flash at w = 0.22 and a softer after-flicker at w = 0.34 (about 0.25..0.4 s later).
  const a = Math.exp(-(((w - 0.22) / 0.062) ** 2));
  const b = 0.7 * Math.exp(-(((w - 0.34) / 0.072) ** 2));
  const raw = Math.min(1, a + b);
  return raw < 0.04 ? 0 : raw * amp;
}

/** Horizontal cloud pocket centre for each pulse slot, changing only while the flash is dark. */
function sheetSpot(u: number, rate: number, offset: number, seedShift: number, calm: boolean): number {
  const pulses = calm ? 1 : rate < 0.75 ? 1 : rate < 1.65 ? 2 : 3;
  const slot = Math.floor((u * pulses + offset) % pulses);
  return 0.48 * Math.sin((slot + 1) * 2.3 + seedShift * TAU);
}

/** Both versions share one builder; `calm` is the reduced-motion one: steady cloud bank with slow gentle glow. */
function make(fx: Fx<Params>, calm: boolean): void {
  const cov = fx.p.coverage;
  const dark = fx.p.darkness;
  const flicker = fx.p.flicker;
  const sag = fx.p.sag;
  // Whole drift cycles per 6 s period keep the cloud shader seamlessly periodic; calm holds still.
  const drift = calm ? 0 : Math.round(fx.p.drift);
  const under = fx.p.underlight;
  const k = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const airy = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;

  // Deck placement across the upper part of the view.
  const deckW = 4.2 * cov;
  const deckH = 1.95 * (0.72 + 0.28 * cov) * (0.78 + 0.22 * sag);
  const deckY = 2.25;
  const phaseA = fx.rand.next();
  const phaseB = (phaseA + 0.37) % 1;
  const flashOff = 0.15 + 0.65 * fx.rand.next();
  const spotSeed = fx.rand.next();

  // Honour the brief's `dark` role in default looks while ensuring every recolour (or per-part recolour) reaches
  // 100% of the cloud body, tendrils and wisps with zero leftover theme colour.
  const cloudRole: Role = fx.recoloured('clouds') ? 'secondary' : 'dark';
  const tendrilBase: Role = fx.recoloured('tendrils') ? 'secondary' : 'dark';
  const wispColors: readonly Role[] = fx.recoloured('wisps') ? ['secondary', 'primary', 'accent'] : ['dark', 'secondary', 'primary'];
  const wispDarken = !fx.recoloured('wisps');
  const shadeWisp = (p: Particle): void => {
    if (wispDarken) {
      const dim = 1 - 0.22 * dark;
      p.rgb[0] *= dim;
      p.rgb[1] *= dim;
      p.rgb[2] *= dim;
    }
  };

  // On stop the clouds erode cleanly to empty via `open: 1 -> 0` (opaque in flat/pixel, zero ghosts) and drop alpha
  // once completely thinned so no geometry remains at the end of release.
  const cloudClose = flat
    ? { p: { open: keys([0, 1], [0.72, 0]) }, alpha: keys([0, 1], [0.74, 1], [0.8, 0]) }
    : { p: { open: keys([0, 1], [0.88, 0]) }, alpha: keys([0, 1], [0.82, 0.35], [0.95, 0]) };

  // ---- clouds: two overlapping churning storm decks (back anvil + main rolling belly) across the upper sky.
  fx.shape(stormCloudBank, {
    name: 'clouds', at: 0, dur: PERIOD,
    pos: [0, deckY + 0.28], size: [deckW * 0.96, deckH * 0.92],
    color: cloudRole, color2: 'secondary', color3: 'primary',
    glow: flat ? 0 : 0.12,
    alpha: flat ? 1 : 0.92,
    p: {
      darkness: clamp01(dark + 0.12),
      sag: 0.3 * sag,
      drift,
      under: 0.55 * under,
      phase: phaseB,
      open: 1,
      band: 0.92,
    },
    close: cloudClose,
  });

  // ---- sheetFlash: soft localized glow flickering inside the cloud deck as if lightning flashed within it.
  // Placed between the back anvil and the front belly (and a gentle front-cavity echo) so it backlights the clouds
  // without ever flashing the whole screen. 0 for none.
  if (flicker > 0) {
    const flashClose = flat
      ? { p: { power: keys([0, 1], [0.35, 0]) }, alpha: keys([0, 1], [0.38, 1], [0.44, 0]) }
      : { p: { power: keys([0, 1], [0.6, 0]) }, alpha: keys([0, 1], [0.65, 0]) };

    fx.shape(stormSheetFlash, {
      name: 'sheetFlash', at: 0, dur: PERIOD,
      pos: [0, deckY + 0.05], size: [deckW * 0.88, deckH * 0.86],
      color: 'core', color2: 'primary', color3: 'accent',
      glow: flat ? 0 : 0.95,
      alpha: 1,
      p: {
        power: (u) => sheetPulse(u, flicker, flashOff, calm),
        spot: (u) => sheetSpot(u, flicker, flashOff, spotSeed, calm),
        drift,
        phase: phaseA,
      },
      close: flashClose,
    });
  }

  // Main foreground heavy cloud band with sagging lower pouches and patchy underside lighting in primary & accent.
  fx.shape(stormCloudBank, {
    name: 'clouds', at: 0, dur: PERIOD,
    pos: [0, deckY - 0.1], size: [deckW, deckH],
    color: cloudRole, color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.18,
    alpha: flat ? 1 : 0.95,
    p: {
      darkness: dark,
      sag: 0.52 * sag,
      drift,
      under: 0.92 * under,
      phase: phaseA,
      open: 1,
      band: 0.94,
    },
    close: cloudClose,
  });

  // Front backlit cavity highlight when lightning pulses inside the foreground belly.
  if (flicker > 0) {
    const frontFlashClose = flat
      ? { p: { power: keys([0, 1], [0.32, 0]) }, alpha: keys([0, 1], [0.35, 1], [0.4, 0]) }
      : { p: { power: keys([0, 1], [0.55, 0]) }, alpha: keys([0, 1], [0.6, 0]) };

    fx.shape(stormSheetFlash, {
      name: 'sheetFlash', at: 0, dur: PERIOD,
      pos: [0, deckY - 0.16], size: [deckW * 0.72, deckH * 0.62],
      color: 'core', color2: 'accent', color3: 'primary',
      glow: flat ? 0 : 0.85,
      alpha: flat ? 1 : 0.72,
      p: {
        power: (u) => 0.78 * sheetPulse(u, flicker, flashOff, calm),
        spot: (u) => sheetSpot(u, flicker, flashOff, spotSeed, calm),
        drift,
        phase: phaseB,
      },
      close: frontFlashClose,
    });
  }

  // ---- tendrils: ragged horizontal cloud wisps tearing off the sagging lower edge and drifting sideways.
  const driftDir = drift < 0 ? -1 : 1;
  const tendrilCount = 4;
  const tendrilClose = pix
    ? { size: keys([0, 1], [0.25, 0.6], [0.42, 0]), alpha: keys([0, 1], [0.44, 1], [0.48, 0]) }
    : flat
      ? { size: keys([0, 1], [0.3, 0.5], [0.48, 0]), alpha: keys([0, 1], [0.5, 1], [0.55, 0]) }
      : { size: keys([0, 1], [0.55, 0.3], [0.88, 0]), alpha: keys([0, 1], [0.85, 0]) };

  for (let i = 0; i < tendrilCount; i += 1) {
    const off = i / tendrilCount;
    const baseY = deckY - deckH * (0.42 + 0.16 * (i % 2)) - 0.15 * sag;
    const spanX = deckW * (0.48 + 0.14 * fx.rand.next());
    const startX = -driftDir * deckW * 0.38 + (fx.rand.next() - 0.5) * deckW * 0.32;
    const wavePh = fx.rand.next() * TAU;
    const paint: readonly Role[] = i % 2 === 0 ? [tendrilBase, 'primary', 'accent'] : [tendrilBase, 'accent', 'secondary'];

    fx.ribbon({
      name: 'tendrils', at: 0, dur: PERIOD, segments: 24,
      path: (s, u) => {
        const w = (u + off) % 1;
        const slide = calm ? 0 : driftDir * (w - 0.5) * deckW * 0.32;
        const x = startX + driftDir * s * spanX + slide;
        const droop = -0.22 * sag * s + (calm ? 0.04 * Math.sin(TAU * s + wavePh) : 0.1 * Math.sin(TAU * (1.25 * s - w) + wavePh));
        return [x, baseY + droop];
      },
      head: (u) => ease.outCubic(clamp01(((u + off) % 1) / 0.72)),
      tail: (u) => ease.inOut(clamp01((((u + off) % 1) - 0.18) / 0.82)),
      width: (u) => {
        const w = (u + off) % 1;
        if (flat && (w < 0.05 || w > 0.9)) return 0;
        const env = Math.sin(Math.PI * w);
        return (flat ? 0.24 : 0.38) * (0.65 + 0.35 * cov) * env;
      },
      taper: (q) => Math.sin(Math.PI * q) ** 0.85,
      color: paint,
      alpha: flat ? 1 : (u) => 0.52 * Math.sin(Math.PI * ((u + off) % 1)) ** 0.85,
      glow: flat ? 0 : 0.25,
      close: tendrilClose,
    });
  }

  // ---- wisps: torn sagging cloud puffs peeling off the lower storm belly and drifting sideways. 0 for none.
  // Max life 2 s divides the 6 s period cleanly. Real downward sag gravity ensures Styling.gravity & wind reach it.
  if (fx.p.wisps > 0) {
    fx.sprites({
      name: 'wisps', sprite: 'puff', rate: fx.p.wisps * (0.7 + 0.3 * cov) * k, life: [1.0, 2.0],
      from: { shape: 'box', w: deckW * 1.45, h: 0.45 * sag, at: [0, deckY - deckH * 0.46] },
      dir: driftDir > 0 ? 0 : Math.PI, spread: 0.45,
      speed: calm ? [0.05, 0.12] : [0.35, 0.72],
      gravity: 0.38 * (0.5 + 0.5 * sag), drag: 1.35,
      wobble: { amp: calm ? 0 : 0.16, freq: 0.5 },
      size: flat
        ? [0.24 * airy, 0.38 * airy]
        : [0.38, 0.62],
      aspect: [1.55, 2.2], rot: [-0.12, 0.12],
      sizeOver: flat ? keys([0, 0.22], [0.22, 1], [0.72, 0.9], [1, 0]) : ramp(0.55, 1.45, ease.out),
      alpha: flat ? 1 : 0.56, alphaOver: flat ? 1 : fade(0.22, 0.48),
      color: wispColors, glow: flat ? 0 : 0.22,
      each: shadeWisp,
      close: flat ? { size: keys([0, 1], [0.28, 0.55], [0.42, 0]) } : { size: keys([0, 1], [0.48, 0]) },
    });
  }

  // ---- virga: faint high-altitude moisture streaks hanging briefly beneath heavy cloud bellies and evaporating
  // before reaching the ground. Real downward gravity lets Styling.gravity, wind and floor act naturally on them.
  if (fx.p.virga > 0) {
    fx.sprites({
      name: 'virga', sprite: 'spark', rate: fx.p.virga * (0.7 + 0.3 * cov) * k, life: [0.55, 1.0],
      from: { shape: 'box', w: deckW * 1.35, h: 0.35, at: [0, deckY - deckH * 0.5] },
      dir: -Math.PI / 2 + driftDir * 0.15, spread: 0.2,
      speed: [0.6, 1.1], gravity: 3.0, drag: 1.4,
      rot: 'velocity',
      size: flat ? [0.055, 0.08] : [0.06, 0.095],
      aspect: [4.2, 6.8],
      sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.22, 1], [1, 0.3]),
      alpha: flat ? 1 : 0.52, alphaOver: flat ? 1 : fade(0.18, 0.45),
      color: ['primary', 'accent'], glow: flat ? 0 : 0.45,
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  // ---- light: moody overhead storm glow that brightens gently with internal lightning flickers.
  fx.light({
    name: 'light', at: 0, dur: PERIOD, pos: [0, deckY - 0.3], color: 'primary',
    intensity: (u) => 0.35 * under + 0.85 * sheetPulse(u, flicker, flashOff, calm),
    radius: deckW * 1.8,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // Low rolling storm ambience while active, distant muffled thunder on internal flashes, and a soft gust on stop.
  fx.sound('rain', { loop: true, volume: 0.22, pitch: 0.62 });
  if (flicker > 0) {
    fx.sound('thunder', { at: 0.9, volume: Math.min(0.45, 0.18 + 0.12 * flicker), pitch: 0.85 });
  }
  fx.sound('whoosh', { when: 'stop', volume: 0.24, pitch: 0.72 });
}

export default defineEffect({
  id: 'weather.storm-clouds',
  title: 'Storm clouds',
  category: 'weather',
  kind: 'fog',
  objects: [],
  use: 'Dark storm clouds roll in across the top of the view, with patches of underlight, sagging torn wisps and internal sheet lightning. Play it over the scene and stop it when the storm clears.',
  find: {
    en: ['storm clouds', 'dark clouds', 'thunderhead', 'overcast', 'storm sky', 'sheet lightning', 'squall', 'weather', 'clouds'],
    zh: ['乌云', '风暴云', '雷云', '阴云', '暴风雨', '天色阴沉'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 4.6,
  center: [0, 0.7],
  // At coverage 1.5 and sag 2 together, cloud deck and drifting wisps reach about 6.9 units from center.
  extentMax: 6.9,
  elemental: true,
  params: {
    coverage: { default: 1.0, min: 0.45, max: 1.5, about: 'How wide and full the storm cloud band spreads across the upper view.' },
    darkness: { default: 0.72, min: 0.15, max: 1.0, about: 'How dark and heavy the cloud deck looks: 0.15 pale overcast, 1 brooding thunderhead.' },
    flicker: { default: 1.0, min: 0, max: 2.5, about: 'How often and brightly soft lightning flickers inside the cloud deck; 0 for none.' },
    sag: { default: 1.0, min: 0.2, max: 2.0, about: 'How deeply the lower edge of the cloud band sags and hangs downward.' },
    drift: {
      default: 1, min: -2, max: 2,
      about: 'Sideways drift cycles per 6 s loop; negative drifts left, 0 holds steady. Rounded to a whole number.',
    },
    wisps: { default: 10, min: 0, max: 24, about: 'Torn sagging cloud wisps peeling off the lower edge per second; 0 for none.' },
    underlight: { default: 1.0, min: 0.2, max: 2.0, about: 'Strength of the sunlit or electric patches along the cloud underside.' },
    virga: { default: 6, min: 0, max: 18, about: 'Faint evaporating moisture trails hanging beneath heavy cloud bellies per second; 0 for none.' },
  },
  variants: {
    cloudburst: {
      about: 'White sheet lightning flickers through slate clouds above a dense curtain of silver rain.',
      colors: ['#89adce', '#1b2a42', '#e7f7ff'],
      params: { coverage: 1.1, darkness: 0.95, flicker: 2.3, virga: 18, wisps: 1, sag: 1.4, underlight: 0.6 },
      density: 4, speed: 1.2, intensity: 1.55,
      parts: {
        sheetFlash: { size: 1.25, colors: ['#d3f0ff', '#9adaff', '#ffffff'] },
        virga: { colors: ['#d5f2ff', '#88b9ef', '#b9daff'], size: 1, stretch: [1, 2.3], offset: [0, -1.2], brightness: 1.3 },
      },
    },
    overcast: {
      about: 'Quiet pale overcast sky: lighter, flatter rolling clouds with no internal lightning or moisture trails.',
      colors: ['#7c9cc2', '#4c617a', '#b8d0eb'],
      params: { darkness: 0.2, flicker: 0, sag: 0.4, virga: 0, underlight: 0.8, wisps: 6 },
    },
    mammatus: {
      about: 'Dark rounded pouches hang beneath a slowly rolling bank of slate clouds.',
      colors: ['#8292a9', '#48566c', '#b2bfd3'],
      params: { coverage: 1.05, darkness: 0.58, flicker: 0, sag: 1.4, drift: 1, wisps: 0, underlight: 0.85, virga: 0 },
      glow: 0, speed: 0.45,
      parts: {
        clouds: { rotation: Math.PI, stretch: [1, 1.55], offset: [0, 5.45] },
        tendrils: { off: true },
        light: { off: true },
      },
    },
    driftingStripe: {
      about: 'A narrow charcoal stripe of cloud drifts across the sky.',
      colors: ['#657184', '#394558', '#8595ab'],
      params: { coverage: 1.22, darkness: 0.65, flicker: 0, sag: 0.2, drift: 1, wisps: 0, underlight: 0.52, virga: 0 },
      glow: 0, speed: 0.8,
      parts: {
        clouds: { stretch: [1.05, 0.47] },
        tendrils: { off: true },
        light: { off: true },
      },
    },
    paleShimmer: {
      about: 'A pearly shimmer moves through pale blue storm clouds as their scalloped edges drift overhead.',
      colors: ['#ddf2ff', '#becde3', '#fff4ff'],
      params: { coverage: 0.92, darkness: 0.18, flicker: 1.8, sag: 1.15, wisps: 0, underlight: 1.2, virga: 0 },
      speed: 0.85,
      parts: {
        sheetFlash: { colors: ['#dbedff', '#c6dcf2', '#eff7ff'], brightness: 0.9, size: 0.95 },
        tendrils: { off: true },
      },
    },
    supercell: {
      about: 'A towering supercell thunderhead: wide, brooding canopy sagging low with frequent internal lightning and heavy torn wisps.',
      colors: ['#5a9bff', '#263b7a', '#9ee6ff'],
      params: { coverage: 1.45, darkness: 1.0, flicker: 2.4, sag: 1.85, wisps: 22, virga: 16 },
    },
    bloodStorm: {
      about: 'An ominous crimson tempest: deep red-black storm clouds pulsing with lurid scarlet lightning inside.',
      colors: ['#ff3b4e', '#6e1026', '#ff9e44'],
      params: { darkness: 0.9, flicker: 1.8, underlight: 1.6, sag: 1.4 },
    },
    toxicSquall: {
      about: 'Acid storm clouds rolling overhead: sickly green churning canopy drifting briskly with yellow-green sheet flashes.',
      colors: ['#63e639', '#245c1b', '#e2ff5c'],
      params: { darkness: 0.78, flicker: 1.5, wisps: 16, drift: 2 },
    },
    sunsetSquall: {
      about: 'Late-afternoon storm front: deep violet clouds with vivid golden-amber undersides lit by low sunlight.',
      colors: ['#ff9c38', '#4f2c75', '#ffe169'],
      params: { darkness: 0.58, underlight: 1.9, flicker: 0.45, sag: 0.85 },
    },
    drySandstorm: {
      about: 'Dry ochre sandstorm: wind-whipped dust clouds and drifting grit slit by bright glare flashes that backlight anything standing in the open.',
      colors: ['#eab15e', '#7d5228', '#ffe9b8'],
      params: { coverage: 1.38, darkness: 0.56, flicker: 2.5, sag: 0.75, drift: 2, wisps: 24, underlight: 1.85, virga: 0 },
      density: 4, speed: 1.15, intensity: 1.3, glow: 1.15,
      parts: {
        clouds: { brightness: 1.05, stretch: [1.04, 1.06] },
        sheetFlash: { colors: ['#fff6de', '#ffd987', '#ffffff'], size: 1.35, brightness: 1.65 },
        tendrils: { colors: ['#c08a4a', '#e6b56d', '#8a5a2b'], size: 1.2, brightness: 1.15 },
        wisps: { colors: ['#d19a55', '#ecc07a', '#94622e'], size: 1.45, brightness: 1.2, stretch: [1.3, 0.85] },
        virga: { off: true },
        light: { size: 1.55, brightness: 2.1, offset: [0, -0.15] },
      },
    },
    localRainCloud: {
      about: 'A small, solitary rain cloud hovering steadily in one spot and pouring a narrow vertical shower of rain beneath it.',
      colors: ['#9ec3e6', '#566b85', '#e2f2ff'],
      params: { coverage: 0.56, darkness: 0.5, flicker: 0, sag: 0.9, drift: 0, wisps: 0, underlight: 1.05, virga: 18 },
      density: 5, speed: 1.25, intensity: 1.45,
      parts: {
        clouds: { stretch: [1.02, 0.84], offset: [0, 0.35], brightness: 1.25 },
        tendrils: { off: true },
        virga: { colors: ['#d8f0ff', '#7fb8e8', '#f2faff'], size: 0.92, stretch: [0.72, 2.25], offset: [0, -1.85], brightness: 1.35 },
        light: { size: 0.6, brightness: 0.75, offset: [0, 0.25] },
      },
    },
    crimsonDownpour: {
      about: 'A low crimson storm cloud hanging close overhead while a dense reddish-silver downpour pours beneath it.',
      colors: ['#e02444', '#5a0a20', '#ff8468'],
      params: { coverage: 1.05, darkness: 0.86, flicker: 0.7, sag: 1.8, drift: 1, wisps: 8, underlight: 1.75, virga: 18 },
      density: 2, speed: 1.15, intensity: 1.65,
      parts: {
        clouds: { offset: [0, -0.8], stretch: [1.05, 1.16], brightness: 1.05 },
        tendrils: { colors: ['#e23350', '#5a0b21', '#ff8a72'], offset: [0, -0.25], size: 1.1, brightness: 1.1 },
        sheetFlash: { colors: ['#ff6a78', '#ffb590', '#fff2ec'], size: 1.15, brightness: 1.25 },
        wisps: { colors: ['#e23350', '#5a0b21', '#ff8a72'], offset: [0, -0.3], size: 1.15, brightness: 1.1 },
        virga: {
          colors: ['#ffd4d8', '#ff7b88', '#fff0ec'], size: 1.15, stretch: [1.05, 2.35], offset: [0, -1.75],
          brightness: 1.4,
        },
        light: { size: 1.35, brightness: 1.7, offset: [0, -0.65] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
