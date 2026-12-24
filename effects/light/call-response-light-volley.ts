import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bellLantern } from '../../shapes/light-call-response-light-volley.ts';

type Params =
  | 'callPitch'
  | 'lanternGlow'
  | 'sparkCount'
  | 'lanternSize'
  | 'ringRadius'
  | 'hoverHeight'
  | 'swayAmp'
  | 'emberDrift';

const DURATION = 1.75;
const ACTIVE_DUR = 1.62;
const EXIT_U = 0.76;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const pitch = fx.p.callPitch;
  const glowAmt = calm ? fx.p.lanternGlow * 0.78 : fx.p.lanternGlow;
  const lSize = fx.p.lanternSize;
  const rRadius = fx.p.ringRadius;
  const hoverH = fx.p.hoverHeight;
  const sway = calm ? 0 : fx.p.swayAmp;

  // Lantern sits slightly below center so the lifted held-breath spark crown has generous headroom above it.
  const lanternY = -0.24;
  const callAt = 0.14;

  // Smooth entry and exit curves: flat themes collapse crisply to 0 at full alpha (zero ghosting); soft themes fade smoothly.
  const exitScale = (u: number): number => {
    if (u < 0.08) return 0.68 + 0.32 * ease.outBack(u / 0.08);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.34 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.25], [0.08, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // Acoustic flare curve inside the bell lantern: flares sharply when the caller's note hits, then settles to a warm hold.
  const lanternFlare = (u: number): number => {
    const t = u * ACTIVE_DUR;
    if (t < callAt) return 0.18 + 0.25 * (t / callAt);
    const dt = t - callAt;
    if (dt < 0.18) return 0.43 + 0.72 * ease.outCubic(dt / 0.18);
    const hold = Math.max(0, 1 - (dt - 0.18) / 1.1);
    return 0.22 + 0.93 * Math.pow(hold, 1.35);
  };

  // Gentle damped pendulum swing on its bronze hook when the caller's note strikes.
  const lanternRot = (u: number): number => {
    const t = u * ACTIVE_DUR;
    if (sway <= 0 || t < callAt) return 0;
    const dt = t - callAt;
    return sway * Math.sin(dt * (5.2 + 2.4 * pitch)) * Math.exp(-dt * 2.1);
  };

  // ---- 1. Warm glass-flare back-glow halo behind the lantern so the bronze silhouette stays crisp
  const auraAt = callAt;
  const auraDur = flat ? 0.44 : 0.88;
  if (flat) {
    fx.shape(solidRing, {
      name: 'lanternAura',
      at: auraAt,
      dur: auraDur,
      pos: [0, lanternY],
      size: lSize * (0.62 + 0.18 * Math.min(1.6, glowAmt)),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0,
      p: {
        radius: keys([0, 0.26], [0.4, 0.66], [0.85, 0.74], [1, 0.76]),
        width: keys([0, 0.14], [0.28, 0.18 * Math.min(1.4, glowAmt)], [0.76, 0.08], [0.82, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(glow, {
      name: 'lanternAura',
      at: auraAt,
      dur: auraDur,
      pos: [0, lanternY],
      size: (u) => lSize * (0.58 + 0.42 * Math.min(1.8, glowAmt) * bump(0.24)(u)),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.85,
      alpha: (u) => bump(0.22)(u) * Math.min(0.62, 0.32 + 0.18 * glowAmt),
      p: { power: 1.9 },
    });
  }

  // ---- 2. Hanging bronze-hook bell lantern flaring on the caller's note
  fx.shape(bellLantern, {
    name: 'lantern',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [0, lanternY * exitScale(u)],
    size: (u) => lSize * exitScale(u),
    rot: lanternRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.68 : 0,
    alpha: layerAlpha,
    p: {
      flare: lanternFlare,
      glow: glowAmt,
      solid: solidFlag,
    },
  });

  // ---- 3. Acoustic call-note ring expanding outward from the lantern glass across the plaza
  const ringDur = Math.max(0.56, Math.min(0.95, 0.82 / Math.pow(pitch, 0.45)));
  if (flat) {
    fx.shape(solidRing, {
      name: 'callRing',
      at: callAt + 0.04,
      dur: ringDur,
      pos: [0, lanternY],
      size: rRadius * 1.18,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.84, ease.outCubic),
        width: keys([0, 0.16], [0.65, 0.1], [0.78, 0.06], [0.8, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'callRing',
      at: callAt + 0.04,
      dur: ringDur,
      pos: [0, lanternY],
      size: rRadius * 1.24,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.9,
      alpha: keys([0, 0.85], [0.22, 0.88], [1, 0]),
      p: {
        radius: ramp(0.2, 0.8, ease.outCubic),
        width: ramp(0.11, 0.025, ease.out),
        bloom: 0.78,
      },
    });
  }

  // ---- 4. Ascending musical call-note ribbon uncoiling gracefully from the glass into a held arc
  const ribbonDur = 1.05;
  const arcBaseW = (pix ? 0.11 : 0.082) * Math.min(1.4, 0.72 + 0.3 * glowAmt);
  const ribbonWidth = (u: number): number => {
    const env = flat ? keys([0, 0.5], [0.16, 1], [0.76, 0.9], [0.88, 0], [1, 0])(u) : bump(0.32)(u);
    const w = arcBaseW * env;
    return flat && w < 0.02 ? 0 : w;
  };
  fx.ribbon({
    name: 'noteRibbon',
    at: callAt + 0.06,
    dur: ribbonDur,
    segments: 22,
    path: (s, u) => {
      const sweep = ease.outCubic(Math.min(1, u * 1.15));
      const head = sweep;
      const tail = Math.max(0, head - 0.52);
      const frac = tail + (head - tail) * s;
      // Spiral upward around the lantern into a suspended halo arc at hoverH.
      const angle = -Math.PI * 0.5 + frac * Math.PI * (1.8 + 0.65 * pitch);
      const rad = lSize * 0.42 + frac * (rRadius * 0.45);
      const rise = frac * (hoverH * 0.82 + 0.25 * (pitch - 0.6));
      return [Math.cos(angle) * rad, lanternY + rise + Math.sin(angle) * rad * 0.34];
    },
    width: ribbonWidth,
    taper: (s) => Math.sin(s * Math.PI),
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alpha: flat ? (u) => (ribbonWidth(u) > 0 ? 1 : 0) : fade(0.1, 0.28),
    glow: soft ? 0.9 : 0,
  });

  // ---- 5. Held-breath crown of sparks lifting off the lantern glass and hovering in midair waiting for an answer
  const sparkTotal = fx.p.sparkCount * k * (calm ? 0.5 : 1) * (pix ? 0.75 : 1);
  const sparkSizeOver = flat
    ? keys([0, 0.25], [0.16, 1], [0.76, 0.85], [0.88, 0.45], [0.881, 0])
    : keys([0, 0.2], [0.18, 1], [0.72, 0.92], [1, 0.15]);
  fx.sprites({
    name: 'sparkCrown',
    at: callAt + 0.06,
    sprite: 'flare',
    count: sparkTotal,
    emit: 0.16,
    life: [0.95, 1.28],
    from: { shape: 'ring', r: lSize * 0.54, at: [0, lanternY + lSize * 0.08] },
    dir: Math.PI * 0.5,
    spread: calm ? 0.26 : 0.42,
    // Brisk initial lift damped sharply by drag so the ring climbs to hoverH and hangs like a held breath!
    speed: [hoverH * 2.15, hoverH * 2.75],
    drag: 3.15,
    gravity: calm ? -0.15 : -0.32,
    size: pix ? [0.075, 0.12] : [0.095, 0.175],
    sizeOver: sparkSizeOver,
    wobble: { amp: calm ? 0.03 : 0.08, freq: 1.8 },
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.0, 2.0],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? undefined : fade(0.08, 0.28),
    glow: soft ? 0.95 : 0,
  });

  // ---- 6. Warm glass-light ember flecks breaking off the flared lantern and drifting down under real gravity
  const emberTotal = fx.p.emberDrift * k * (calm ? 0.45 : 1) * (pix ? 0.72 : 1);
  const emberSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.74, 0.8], [0.88, 0.4], [0.881, 0])
    : keys([0, 0.25], [0.2, 1], [0.76, 0.82], [1, 0.18]);
  fx.sprites({
    name: 'cinderFlecks',
    at: callAt + 0.08,
    sprite: 'mote',
    count: emberTotal,
    emit: 0.32,
    life: [0.65, 1.05],
    from: { shape: 'box', w: lSize * 0.55, h: lSize * 0.35, at: [0, lanternY - lSize * 0.22] },
    dir: -Math.PI * 0.5,
    spread: calm ? 0.65 : 1.15,
    speed: calm ? [0.25, 0.55] : [0.45, 0.95],
    drag: 1.1,
    gravity: calm ? 1.25 : 2.5,
    size: pix ? [0.055, 0.085] : flat ? [0.042, 0.068] : [0.058, 0.098],
    sizeOver: emberSizeOver,
    wobble: { amp: calm ? 0.04 : 0.09, freq: 2.1 },
    color: lightBg ? ['secondary', 'primary', 'accent'] : ['secondary', 'primary', 'core'],
    alphaOver: flat ? undefined : fade(0.08, 0.35),
    glow: soft ? 0.7 : 0,
  });

  // ---- 7. Plaza lantern point light flaring sharply on the call and holding warmly while awaiting a reply
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [0, lanternY],
    color: 'accent',
    intensity: (u) => (0.28 + 1.2 * lanternFlare(u)) * Math.min(1.5, glowAmt) * (u > EXIT_U ? 1 - (u - EXIT_U) / (1 - EXIT_U) : 1),
    radius: Math.max(2.2, rRadius * 1.45 + lSize),
  });

  // Gentle tactile pulse right when the bell-lantern note rings out.
  fx.feel({ at: callAt + 0.04, shake: 0.04, zoom: 0.01 });

  // Musical call chime scaled by callPitch, followed by a delicate hovering spark shimmer.
  fx.sound('sparkle', { at: callAt, volume: 0.78, pitch: 0.95 * pitch });
  fx.sound('heal', { at: callAt + 0.06, volume: 0.48, pitch: 1.08 * pitch });
  fx.sound('sparkle', { at: callAt + 0.42, volume: 0.38, pitch: 1.32 * pitch });
}

export default defineEffect({
  id: 'light.call-response-light-volley',
  title: 'Call Response Light Volley',
  category: 'light',
  kind: 'glow',
  objects: ['lantern'],
  use: 'A hanging bell-shaped lantern flares as a musical call rings out across a plaza, lifting a ring of sparks off its glass to hang in the air like a held breath waiting for a reply.',
  find: {
    en: [
      'bell lantern',
      'call and response',
      'light volley',
      'hanging lantern flare',
      'spark halo',
      'signal chime',
      'plaza beacon',
      'musical light',
    ],
    zh: ['灯笼应答', '光影呼应', '钟形提灯', '星火光环', '信号灯芒', '广场灯讯'],
  },
  events: ['spell.cast', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  // At lanternSize 1.65, ringRadius 2.2, hoverHeight 1.65: callRing reaches ~2.7, lifted sparks ~2.8, falling flecks ~2.6 -> 3.6 keeps bounds crisp.
  extentMax: 3.6,
  source: 'call-response-light-volley/varrow-bell-lantern-call',
  params: {
    callPitch: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'Musical pitch of the caller note, scaling chime pitch, acoustic ring speed, and the upward lift of the sung ribbon.',
    },
    lanternGlow: {
      default: 1.15,
      min: 0.4,
      max: 2.0,
      about: 'Brightness and bloom strength of the hanging bell lantern glass core and flaring aura.',
    },
    sparkCount: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Sparks lifting off the lantern glass to hang in a floating ring; 0 for none.',
    },
    lanternSize: {
      default: 1.15,
      min: 0.72,
      max: 1.65,
      about: 'Scale of the hanging bronze bell lantern, in units.',
    },
    ringRadius: {
      default: 1.45,
      min: 0.85,
      max: 2.2,
      about: 'Reach of the expanding acoustic call ring radiating off the lantern glass, in units.',
    },
    hoverHeight: {
      default: 0.95,
      min: 0.45,
      max: 1.65,
      about: 'How high above the lantern glass the held-breath spark crown rises and hangs, in units.',
    },
    swayAmp: {
      default: 0.14,
      min: 0,
      max: 0.32,
      about: 'Pendulum swing angle of the hanging lantern on its bronze hook when the note flares; 0 holds it still.',
    },
    emberDrift: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine warm light flecks shedding downward off the flared lantern bell under gravity; 0 for none.',
    },
  },
  variants: {
    amberPlaza: {
      about: 'Warm evening plaza lantern: golden glass flare over forged bronze with a generous floating spark crown.',
      colors: ['#ffd166', '#5e3c23', '#ff7b29', '#fff7d6'],
      params: { lanternGlow: 1.55, sparkCount: 30, hoverHeight: 1.15 },
    },
    silverVesper: {
      about: 'High soprano twilight bell: moonlit cyan-and-indigo lantern casting a wide acoustic ring and soaring ribbon.',
      colors: ['#8ce8ff', '#2a3866', '#d875ff', '#ffffff'],
      speed: 1.15,
      params: { callPitch: 1.5, ringRadius: 2.05, lanternGlow: 1.4, hoverHeight: 1.45 },
    },
    watchTower: {
      about: 'Deep bass warning lantern: oversized crimson-and-iron bell swinging heavily with intense flare and falling cinders.',
      colors: ['#ff884d', '#362229', '#ff2e4c', '#ffe699'],
      speed: 0.85,
      volume: 1.2,
      params: { callPitch: 0.65, lanternSize: 1.55, lanternGlow: 1.85, swayAmp: 0.28, emberDrift: 30 },
    },
    heldBreath: {
      about: 'Quiet, airy lantern call with no shockwave ring or ribbon and zero falling flecks, leaving only the bell and hovering sparks.',
      params: { lanternGlow: 0.95, sparkCount: 28, emberDrift: 0, swayAmp: 0.06 },
      parts: { callRing: { off: true }, noteRibbon: { off: true } },
      volume: 0.65,
    },
    glassChime: {
      about: 'Pure floating acoustic chime with the bronze lantern hidden: emerald-and-gold bell ring, ribbon, and hovering sparks.',
      colors: ['#4af2b8', '#1a3842', '#ffd23f', '#f5fff8'],
      params: { callPitch: 1.35, ringRadius: 1.85, sparkCount: 36 },
      parts: { lantern: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
