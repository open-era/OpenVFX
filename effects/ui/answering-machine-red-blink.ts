import { bump, clamp01, defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  answeringMachinePanel,
  counterPulseArc,
  sevenSegmentCounter,
} from '../../shapes/ui-answering-machine-red-blink.ts';

type Param =
  | 'blinkRate'
  | 'digitGlow'
  | 'countLimit'
  | 'panelSize'
  | 'ringReach'
  | 'waveAmp'
  | 'motes'
  | 'sparks';

/** Seamless loop period in seconds (exact whole frames in both 15 fps toon and 12 fps pixel). */
const PERIOD = 2.0;
/** Snappy power-off release duration when stop() is called. */
const RELEASE = 0.5;
/**
 * Height of the console's centre above the floor. The housing is a solid mesh standing on the floor, so every
 * layer is lifted by this amount and the play declares it as its centre: flat 2D hosts cancel the lift exactly,
 * keeping the 2D sheet where it was, while the lit 3D floor view rests the console on the ground.
 */
const FLOOR_LIFT = 0.72;
/** Flat 2D hosts draw ground solids from 30 degrees above, foreshortening height by cos 30 = sqrt(0.75). */
const FLAT_SQUASH = Math.sqrt(0.75);

type P2 = readonly [number, number];

/** A closed counterclockwise rounded-rectangle outline in [right, up] local units for an extruded solid. */
function roundedRect(halfW: number, halfH: number, radius: number, perCorner = 3): P2[] {
  const pts: [number, number][] = [];
  const cx = halfW - radius;
  const cy = halfH - radius;
  const centers: [number, number][] = [[cx, cy], [-cx, cy], [-cx, -cy], [cx, -cy]];
  const starts = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
  for (let k = 0; k < 4; k += 1) {
    const [ox, oy] = centers[k]!;
    for (let i = 0; i <= perCorner; i += 1) {
      const a = starts[k]! + (i / perCorner) * (Math.PI / 2);
      pts.push([ox + Math.cos(a) * radius, oy + Math.sin(a) * radius]);
    }
  }
  return pts;
}

// Solid console parts in the drawn panel's own q-units: an inset bevelled housing body and a raised faceplate tray.
// They sit wholly inside the drawn panel's opaque housing in the flat view so the 2D sheet is unchanged.
const HOUSING_HALF_W = 1.10;
const HOUSING_HALF_H = 0.68;
const HOUSING_DEPTH = 0.42;
const FACEPLATE_HALF_W = 0.96;
const FACEPLATE_HALF_H = 0.44;
const FACEPLATE_DEPTH = 0.09;
const HOUSING_SOLID = {
  kind: 'extrude',
  outline: roundedRect(HOUSING_HALF_W, HOUSING_HALF_H, 0.10, 3),
  depth: HOUSING_DEPTH,
  bevel: 0.05,
} as const;
const FACEPLATE_SOLID = {
  kind: 'extrude',
  outline: roundedRect(FACEPLATE_HALF_W, FACEPLATE_HALF_H, 0.07, 3),
  depth: FACEPLATE_DEPTH,
  bevel: 0.022,
} as const;

/**
 * Answering machine red blink: a beveled retro answering machine console whose two-digit 7-segment counter
 * blinks twice for each waiting call cycle and then settles into a steady warm glow, complete with a speaker-grille
 * signal waveform, alert pulse ring, rising LED motes and crisp jewel sparks.
 * `calm` is the reduced-motion version: gentle breathing glow with no sharp blinking or sparks.
 */
function buildAnsweringMachine(fx: Fx<Param>, calm: boolean): void {
  const { blinkRate, digitGlow, countLimit, panelSize, ringReach, waveAmp, motes, sparks } = fx.p;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);
  const ps = panelSize;

  // Solid console placement. The housing body stands on the floor at panelSize 1 (height = its half-height); its
  // `away` offset lines its flat cutout up with the drawn panel inside the opaque housing.
  const housingAway = 2 * (FLOOR_LIFT - FLAT_SQUASH * HOUSING_HALF_H);
  const housingZ = -housingAway;
  const faceZ = housingZ + (HOUSING_DEPTH / 2 + FACEPLATE_DEPTH / 2 - 0.02) * ps;
  const faceAway = -faceZ;
  const faceLift = FLOOR_LIFT + 0.05 * ps;
  // Front face plane of the console where the drawn panel, its digits, pulse ring and waveform sit in 3D.
  const cardZ = faceZ + (FACEPLATE_DEPTH / 2 + 0.02) * ps;

  // Isotropic quad half-extents: ASPECT = 1.65 / 1.0 = 1.65, leaving generous margin for outer alert pulse rings.
  const quadHalfW = 1.65 * panelSize;
  const quadHalfH = 1.0 * panelSize;

  // Deterministic seed-varied display count scaled cleanly by countLimit so both countLimit & seed vary the digits.
  const limit = Math.max(1, Math.min(99, Math.round(countLimit)));
  const shown = Math.max(1, Math.min(99, Math.round(limit * (0.65 + 0.35 * fx.rand.next()))));
  const tens = Math.floor(shown / 10);
  const ones = shown % 10;

  // Periodic double-blink + steady-glow envelope over u in [0, 1) (exact seamless match at u = 0 and u = 1!).
  // Safe under 3 Hz at every blinkRate: two distinct beats inside the first half, then settles to a steady glow (0.72).
  const doubleBlinkWindow = Math.min(0.62, Math.max(0.32, 0.48 / blinkRate));
  const blinkAt = (u: number): number => {
    if (calm) {
      return 0.70 + 0.16 * Math.sin(u * Math.PI * 2);
    }
    const steady = 0.72;
    if (u >= doubleBlinkWindow) {
      // Smooth settle into steady glow, wrapping seamlessly into u = 0.
      const rest = (u - doubleBlinkWindow) / (1 - doubleBlinkWindow);
      return steady + 0.05 * Math.sin(rest * Math.PI);
    }
    const phase = (u / doubleBlinkWindow) * 2;
    const beat = phase - Math.floor(phase);
    // Smooth two-beat blink (dips to 0.26, flares to 1.0) that starts and ends at `steady` for seamless loop wrap.
    if (u < 0.04) return lerp(steady, 0.28, u / 0.04);
    if (beat < 0.42) return lerp(0.26, 1.0, ease.outCubic(beat / 0.42));
    return lerp(1.0, 0.26, ease.smooth((beat - 0.42) / 0.58));
  };

  // Smooth shrink-shut close curve for all standing shapes so toon/pixel have zero translucent ghost on release.
  const closeShut = (u: number): number => {
    const f = clamp01(u / 0.78);
    return f < 0.2 ? lerp(1, 1.05, f / 0.2) : 1 - ease.in((f - 0.2) / 0.8);
  };
  const closeStream = (u: number): number => 1 - clamp01(u / 0.34);

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
  const solidClose = { size: closeShut };
  // In flat 2D hosts a solid draws its front silhouette first; the glowing panel, digits and ring are partly
  // additive, so the silhouette takes the backdrop's own neutral role (and a matching glow share) to leave their
  // 2D colours untouched. In the lit 3D view the body reads as dark casing with a theme rim.
  const lightBackdrop = fx.look.backdrop === 'light';
  const shellColor: Role = lightBackdrop ? 'secondary' : 'ink';
  const shellShade: Role = lightBackdrop ? 'primary' : 'dark';
  const shellRim: Role = 'secondary';
  const shellGlow = lightBackdrop ? 1 : 0;

  // 1a. Answering machine solid console: a bevelled extruded housing body standing on the floor in space.
  fx.mesh({
    name: 'machinePanel',
    // Start once the looping play's attack fade has settled so solid themes never show the silhouette while the
    // painted panel is still growing in; the console is static, so it reads as the same solid after that moment.
    at: 0.2,
    geometry: HOUSING_SOLID,
    size: ps,
    pos: [0, housingAway, HOUSING_HALF_H],
    variation: 0,
    color: shellColor,
    color2: shellShade,
    color3: shellRim,
    rim: 0.58,
    emissive: shellGlow,
    close: solidClose,
    fallback: 'none',
  });

  // 1b. Raised bevelled faceplate tray proud of the housing front, giving the console a stepped solid bezel.
  fx.mesh({
    name: 'machinePanel',
    at: 0.2,
    geometry: FACEPLATE_SOLID,
    size: ps,
    pos: [0, faceAway, faceLift],
    variation: 0,
    color: shellColor,
    color2: shellShade,
    color3: shellRim,
    rim: 0.55,
    emissive: shellGlow,
    close: solidClose,
    fallback: 'none',
  });

  // 1. Beveled desktop answering machine console housing (speaker grille, buttons, recessed LED window, status jewel).
  fx.shape(answeringMachinePanel, {
    name: 'machinePanel',
    dur: PERIOD,
    pos: [0, FLOOR_LIFT, cardZ],
    facing: [0, 0, 1],
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.14 : 0,
    close: { size: closeShut },
    p: {
      blink: blinkAt,
      glowAmt: digitGlow,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 2. Two-digit 7-segment LED counter blinking twice then settling into a steady glow.
  fx.shape(sevenSegmentCounter, {
    name: 'ledDigits',
    dur: PERIOD,
    pos: [0, FLOOR_LIFT, cardZ + 0.002 * ps],
    facing: [0, 0, 1],
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'accent',
    color3: hot('ledDigits'),
    glow: soft ? Math.min(0.85, 0.48 * digitGlow) : 0,
    close: { size: closeShut },
    p: {
      blink: blinkAt,
      glowAmt: digitGlow,
      tens,
      ones,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 3. Concentric rounded-rectangle alert pulse ring centered directly on the LED counter window.
  const ringScale = 0.72 + 0.32 * ringReach;
  const ringQuadW = 1.25 * panelSize * ringScale;
  const ringQuadH = 0.88 * panelSize * ringScale;
  fx.shape(counterPulseArc, {
    name: 'pulseRing',
    dur: PERIOD,
    pos: [0.42 * ps, FLOOR_LIFT + 0.12 * ps, cardZ + 0.004 * ps],
    facing: [0, 0, 1],
    size: [ringQuadW, ringQuadH],
    color: 'primary',
    color2: 'accent',
    glow: soft ? Math.min(0.75, 0.40 * digitGlow) : 0,
    close: { size: (u) => 1 - ease.in(clamp01(u / 0.52)) },
    p: {
      expand: (u) => {
        if (calm) return 0.35 + 0.20 * Math.sin(u * Math.PI * 2);
        if (u < doubleBlinkWindow) {
          const p = (u / doubleBlinkWindow) * 2;
          return ease.outCubic(p - Math.floor(p));
        }
        return ease.outCubic(clamp01((u - doubleBlinkWindow) / 0.35));
      },
      width: (u) => {
        if (calm) return 0.48 + 0.22 * Math.sin(u * Math.PI * 2);
        if (u < doubleBlinkWindow) {
          const p = (u / doubleBlinkWindow) * 2;
          const b = p - Math.floor(p);
          return Math.sin(b * Math.PI) * (0.72 + 0.28 * digitGlow);
        }
        const tail = clamp01((u - doubleBlinkWindow) / 0.28);
        return (1 - tail) * 0.55;
      },
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 5. Buoyant warm LED dust motes rising softly above the glowing counter window (life 0.5 divides PERIOD 2.0!).
  const moteRate = calm ? motes * 0.45 : motes;
  if (moteRate > 0) {
    fx.sprites({
      name: 'ledMotes',
      sprite: 'mote',
      rate: moteRate * n,
      dur: PERIOD,
      life: [0.30, 0.50],
      from: {
        shape: 'line',
        from: [-0.08 * ps, FLOOR_LIFT + 0.56 * ps],
        to: [0.92 * ps, FLOOR_LIFT + 0.56 * ps],
      },
      // Spatial stream: motes lift off a small volume just in front of the counter window and fan in depth.
      flight: {
        from3d: { shape: 'sphere', at: [0.42 * ps, FLOOR_LIFT + 0.56 * ps, cardZ + 0.18 * ps], r: 0.10 * ps },
        tilt: 0.18,
        dragZ: 1.5,
      },
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.42 * pt.u,
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: calm ? [0.18, 0.42] : [0.35, 0.82],
      drag: 1.5,
      gravity: calm ? -0.7 : -1.5,
      size: pix ? [0.055, 0.085] : [0.055, 0.095],
      sizeOver: keys([0, 0.3], [0.24, 1], [0.76, 0.78], [1, 0]),
      color: own('ledMotes') ? ['primary', 'secondary'] : [hot('ledMotes'), 'primary', 'accent'],
      alphaOver: pix ? undefined : bump(0.35),
      glow: soft ? 0.75 : 0.15,
      close: { size: closeStream },
    });
  }

  // 6. Crisp alert sparks popping off the status jewel and falling with real gravity (life 0.5 divides PERIOD 2.0!).
  const sparkRate = calm ? sparks * 0.3 : sparks;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'alertSparks',
      sprite: 'spark',
      rate: sparkRate * n,
      dur: PERIOD,
      life: [0.25, 0.50],
      from: { shape: 'disc', r: 0.12 * ps, at: [0.84 * ps, FLOOR_LIFT - 0.44 * ps] },
      flight: {
        from3d: { shape: 'sphere', at: [0.84 * ps, FLOOR_LIFT - 0.44 * ps, cardZ + 0.10 * ps], r: 0.06 * ps },
        tilt: 0.12,
        dragZ: 1.4,
      },
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.30 * pt.u,
      dir: Math.PI * 0.35,
      spread: 1.6,
      speed: calm ? [0.35, 0.75] : [0.95, 1.85],
      drag: 1.4,
      gravity: calm ? 2.4 : 4.8,
      size: pix ? [0.05, 0.075] : [0.055, 0.085],
      aspect: pix ? [1, 1.15] : [1.3, 2.0],
      sizeOver: keys([0, 0.5], [0.18, 1], [0.74, 0.75], [1, 0]),
      rot: 'velocity',
      color: ['accent', 'primary', 'secondary'],
      alphaOver: pix ? undefined : fall(0.65),
      glow: soft ? 0.65 : 0.12,
      close: { size: closeStream },
    });
  }

  // Crisp power-off click glint on stop().
  fx.sprites({
    name: 'ledDigits',
    when: 'stop',
    sprite: 'flare',
    count: Math.max(3, Math.round(5 * n)),
    life: [0.16, 0.26],
    from: { shape: 'box', w: 0.8 * ps, h: 0.4 * ps, at: [0.42 * ps, FLOOR_LIFT + 0.12 * ps] },
    flight: {
      from3d: { shape: 'sphere', at: [0.42 * ps, FLOOR_LIFT + 0.12 * ps, cardZ + 0.10 * ps], r: 0.12 * ps },
      tilt: 0.2,
      dragZ: 2.5,
    },
    depthOffset: (pt) => (pt.r[3] - 0.5) * 0.5,
    speed: [0.2, 0.6],
    drag: 2.5,
    size: [0.06, 0.10],
    sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]),
    color: own('ledDigits') ? ['primary', 'secondary'] : [hot('ledDigits'), 'accent'],
    alphaOver: pix ? undefined : fall(0.7),
    glow: soft ? 0.85 : 0.15,
  });

  // Pulsing red desk light under pulseRing. Declared after the sprite streams so their seeded bursts keep the
  // original layer indices and positions in the 2D sheet (a light layer never draws in 2D).
  fx.light({
    name: 'pulseRing',
    dur: PERIOD,
    pos: [0.42 * ps, FLOOR_LIFT + 0.12 * ps],
    color: 'primary',
    intensity: (u) => (0.45 + 0.85 * blinkAt(u)) * digitGlow,
    radius: (1.5 + 0.65 * ringReach) * panelSize,
    close: { alpha: (u) => 1 - ease.out(u) },
  });

  // 4. Retro voice-message waveform ribbon gliding across the left speaker grille in sync with the blink cycle,
  // laid just in front of the console's solid face and bending through depth.
  const waveW = (0.042 + 0.032 * waveAmp) * (flat ? chunk : 1);
  const grilleLeft = -0.92 * ps;
  const grilleRight = -0.18 * ps;
  const grilleY = 0.16 * ps;
  fx.ribbon({
    name: 'signalWave',
    dur: PERIOD,
    path: (s, u) => {
      const x = lerp(grilleLeft, grilleRight, s);
      const env = Math.sin(s * Math.PI);
      const active = calm ? 0.45 : 0.40 + 0.60 * blinkAt(u);
      const osc = Math.sin(s * Math.PI * 6 - u * Math.PI * 4) * 0.14 * waveAmp * ps * env * active;
      return [x, FLOOR_LIFT + grilleY + osc, cardZ + 0.008 * ps];
    },
    width: (u) => waveW * (0.65 + 0.35 * blinkAt(u)),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: own('signalWave') ? ['primary', 'secondary'] : ['accent', hot('signalWave'), 'primary'],
    alpha: flat ? 1 : 0.85,
    glow: soft ? 0.65 : 0.12,
    close: {
      size: (u) => 1 - clamp01(u / 0.45),
      alpha: (u) => 1 - clamp01(u / 0.45),
    },
    segments: 18,
  });

  // Subtle double-blip alert sound on each cycle and click-off pop on stop().
  fx.sound('sparkle', { at: 0.08, pitch: 1.15 + 0.12 * blinkRate, volume: 0.52 });
  fx.sound('sparkle', { at: Math.min(0.9, 0.08 + doubleBlinkWindow), pitch: 1.28 + 0.12 * blinkRate, volume: 0.52 });
  fx.sound('pop', { when: 'stop', pitch: 0.9, volume: 0.6 });
}

export default defineEffect({
  id: 'ui.answering-machine-red-blink',
  title: 'Answering machine red blink',
  category: 'ui',
  kind: 'hud',
  objects: ['machinePanel'],
  use: 'Play on a desk prop, intercom or notification console to show a retro two-digit counter that double-blinks for waiting messages before settling into a steady glow.',
  find: {
    en: [
      'answering machine', 'red blink', 'led counter', 'seven segment', 'voicemail',
      'waiting calls', 'message indicator', 'retro phone', 'blinking digits', 'desk console',
    ],
    zh: ['电话答录机', '红灯闪烁', '数码管计数', '留言提示灯', '未接来电', '复古答录机'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.1,
  // At panelSize 1.42 + ringReach 1.75 (ringQuadW ~3.14), everything stays cleanly inside 3.6 units.
  extentMax: 3.6,
  center: [0, FLOOR_LIFT],
  elemental: true,
  params: {
    blinkRate: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'How briskly the two-digit LED counter executes its double-blink before settling into a steady glow.',
    },
    digitGlow: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Brightness, segment thickness and red halo bleed around the two-digit LED display and status jewel.',
    },
    countLimit: {
      default: 7,
      min: 1,
      max: 99,
      about: 'Maximum waiting call count shown on the two-digit 7-segment display (01 to 99); rounded to a whole number.',
    },
    panelSize: {
      default: 1,
      min: 0.68,
      max: 1.42,
      about: 'Overall scale of the desktop answering machine console and recessed LED window.',
    },
    ringReach: {
      default: 1,
      min: 0.45,
      max: 1.75,
      about: 'Outward reach of the rounded alert ring pulsing off the counter bezel.',
    },
    waveAmp: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Height and weight of the voice-message waveform gliding across the left speaker grille.',
    },
    motes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Warm glowing indicator motes drifting upward from the LED window per second; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Crisp alert sparks popping off the status jewel and falling with gravity per second; 0 for none.',
    },
  },
  variants: {
    beigeClassic: {
      about: 'Authentic 1980s warm beige plastic console with cherry-red LED digits and soft study glow.',
      colors: ['#ff3636', '#c2b399', '#ffd27d', '#fff0e6'],
      params: { countLimit: 4, digitGlow: 1.15, blinkRate: 0.9 },
    },
    midnightVoicemail: {
      about: 'Late-night dark slate console with deep crimson digits, wide pulsing alert rings and rising motes.',
      colors: ['#ff2e55', '#3d4454', '#ff99aa', '#ffe6eb'],
      params: { countLimit: 18, ringReach: 1.55, digitGlow: 1.5, motes: 24 },
    },
    urgentInbox: {
      about: 'Full-mailbox ninety-nine alert flashing briskly in bright orange-red with tall grille waves and sparks.',
      colors: ['#ff5c1a', '#593b2e', '#ffe45e', '#fffbe6'],
      params: { countLimit: 99, blinkRate: 1.55, waveAmp: 1.6, sparks: 24 },
    },
    quietStandby: {
      about: 'Compact cool-cyan office console holding a calm low-glow counter with no motes or sparks.',
      colors: ['#4ce6ff', '#4b5c6b', '#b8f4ff'],
      params: { countLimit: 2, panelSize: 0.8, digitGlow: 0.55, motes: 0, sparks: 0 },
      parts: { ledMotes: { off: true }, alertSparks: { off: true } },
    },
    iceWarning: {
      about: 'Cold steel ice-machine panel whose frosted cyan warning ring blinks briskly with no message digits or waveform.',
      colors: ['#54e8ff', '#263a48', '#d9fbff', '#ffffff'],
      params: { panelSize: 1, blinkRate: 1.6, digitGlow: 1.8, ringReach: 1.6, motes: 5, sparks: 16 },
      parts: { ledDigits: { off: true }, signalWave: { off: true } },
    },
  },
  source: 'answering-machine-red-blink/red-led-digit-blink',
  build(fx) {
    buildAnsweringMachine(fx, false);
  },
  reduced(fx) {
    buildAnsweringMachine(fx, true);
  },
});
