import { defineEffect, ease, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import {
  whiteoutAfterimage,
  whiteoutBleach,
  whiteoutGlare,
  whiteoutRim,
  whiteoutWash,
} from '../../shapes/whiteout-flash.ts';

type Param = 'strength' | 'hold' | 'recovery' | 'bleach' | 'glare' | 'afterimage' | 'rays';

// 1.10 s total: instant blinding surge + whiteout hold + slow bleached recovery with a spotless tail for 12/15 fps themes.
const DURATION = 1.1;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * Normal: an instant blinding whiteout wash and focal starburst glare flood the screen, hold overexposed while
 * washing out colors into a high-key bleached veil, then slowly clear through drifting retinal afterimage rings
 * and a washed peripheral halo.
 * Reduced motion: drops all `flash: true` luminance spikes and camera motion, keeping a slow, smoothly eased
 * bleached veil, stationary halo ring, peripheral frame and full audio well below WCAG flash thresholds.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { strength, hold, recovery, bleach, glare, afterimage } = fx.p;
  const rays = Math.round(fx.p.rays);
  const seed = fx.rand.next();
  const px = fx.look.theme.pixel;
  const onLight = fx.look.backdrop === 'light' ? 1 : 0;
  const power = Math.min(0.96, strength * (0.86 + 0.14 * fx.intensity));

  // Keep blinding glare brighter than its primary halo when themes darken `core` for light backdrops.
  const hotRole: Role = lum(fx.look.rgb.core) >= lum(fx.look.rgb.primary) ? 'core' : 'primary';

  // Fit surge + hold + recovery cleanly inside DURATION - 0.06 s so every layer finishes strictly at 0 before the end.
  const rawIn = 0.04;
  const maxSpan = DURATION - 0.06;
  const rawTotal = rawIn + hold + recovery;
  const fit = rawTotal > maxSpan ? maxSpan / rawTotal : 1;
  const inDur = rawIn * fit;
  const holdDur = hold * fit;
  const recDur = recovery * fit;
  const span = inDur + holdDur + recDur;

  const bleachRecol = fx.recoloured('bleach') ? 1 : 0;
  const afterRecol = fx.recoloured('afterimage') ? 1 : 0;
  const rimRecol = fx.recoloured('rim') ? 1 : 0;

  if (calm) {
    // Smooth bell envelope with gentle rise and slow decay: zero luminance spikes in reduced motion.
    const calmBell = (u: number): number => {
      if (u <= 0 || u >= 0.96) return 0;
      const t = u / 0.96;
      return t < 0.34 ? ease.inOut(t / 0.34) : 1 - ease.inOut((t - 0.34) / 0.66);
    };

    // 1. Gentle slow-rising bleached haze veil.
    fx.post(whiteoutBleach, {
      name: 'bleach',
      anchored: true,
      dur: span,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => calmBell(u) * (onLight ? 0.22 : 0.28) * power,
      p: {
        bleach,
        clear: 0,
        drift: 0,
        recol: bleachRecol,
        onLight,
        px,
        calm: 1,
      },
    });

    // 2. Stationary calm retinal halo ring.
    if (afterimage > 0.01) {
      fx.post(whiteoutAfterimage, {
        name: 'afterimage',
        anchored: true,
        dur: span,
        color: 'accent',
        color2: 'secondary',
        color3: 'primary',
        alpha: (u) => calmBell(u) * Math.min(0.46, 0.24 + 0.22 * afterimage) * (0.7 + 0.3 * power),
        p: {
          expand: 0.45,
          strength: afterimage,
          rays,
          drift: 0,
          recol: afterRecol,
          onLight,
          px,
          calm: 1,
        },
      });
    }

    // 3. Soft peripheral frame cue.
    fx.post(whiteoutRim, {
      name: 'rim',
      dur: span,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: (u) => calmBell(u) * (onLight ? 0.26 : 0.36) * (0.72 + 0.28 * power),
      p: {
        width: 0.56,
        bleach,
        recol: rimRecol,
        onLight,
        px,
        seed,
      },
    });
  } else {
    const washRecol = fx.recoloured('wash') ? 1 : 0;
    const washOwn = fx.recoloured('wash', true);
    const glareRecol = fx.recoloured('glare') ? 1 : 0;
    const glareOwn = fx.recoloured('glare', true);

    // 1. Overexposed color-washing bleach veil underneath the peak flash: ramps smoothly so it stays WCAG-safe even
    // when flash layers are suppressed, then lingers as colors slowly bleed back into the view.
    const bleachRise = Math.min(0.28, (inDur + holdDur * 0.85) / Math.max(span, 0.1));
    const clearStart = Math.min(0.56, (inDur + holdDur * 1.15) / Math.max(span, 0.1));
    const bleachPeak = (onLight ? 0.36 : 0.52) * (0.65 + 0.35 * bleach) * power;
    fx.post(whiteoutBleach, {
      name: 'bleach',
      anchored: true,
      dur: span,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => {
        if (u <= 0 || u >= 0.96) return 0;
        const t = u / 0.96;
        if (t < bleachRise) return bleachPeak * ease.inOut(t / Math.max(bleachRise, 0.05));
        if (t < clearStart) return bleachPeak;
        return bleachPeak * (1 - ease.inOut((t - clearStart) / Math.max(1 - clearStart, 0.05))) ** 0.9;
      },
      p: {
        bleach,
        clear: (u) => (u <= clearStart ? 0 : ease.inOut((u - clearStart) / Math.max(0.96 - clearStart, 0.05))),
        drift: ramp(0, 1.25),
        recol: bleachRecol,
        onLight,
        px,
        calm: 0,
      },
    });

    // 2. Main blinding whiteout flash wash (`flash: true`): blasts instantaneously to peak overexposure,
    // holds blazing white over `holdDur`, then lifts cleanly as the bleached haze takes over.
    const washDur = Math.min(span - 0.04, inDur + holdDur + recDur * 0.78);
    const holdEndU = Math.min(0.66, Math.max(fx.look.theme.fps > 0 ? 0.22 : 0.15, (inDur + holdDur) / Math.max(washDur, 0.1)));
    const washPeak = Math.min(0.96, power * (onLight ? 0.82 : 0.98));
    fx.post(whiteoutWash, {
      name: 'wash',
      anchored: true,
      dur: washDur,
      flash: true,
      color: washOwn ? 'primary' : hotRole,
      color2: 'primary',
      color3: 'secondary',
      alpha: (u) => {
        if (u >= 0.96) return 0;
        const t = u / 0.96;
        if (t <= holdEndU) return washPeak;
        const f = (t - holdEndU) / Math.max(1 - holdEndU, 0.05);
        return washPeak * (1 - ease.inOut(f)) ** 1.1;
      },
      p: {
        bleach,
        rays,
        clear: (u) => (u <= holdEndU ? 0 : ease.inOut((u - holdEndU) / Math.max(0.96 - holdEndU, 0.05))),
        recol: washRecol,
        onLight,
        px,
        seed,
      },
    });

    // 3. Blinding anchored focal bloom, starburst spikes and horizontal anamorphic lens flare (`flash: true`).
    if (glare > 0.01) {
      const glareDur = Math.min(span - 0.08, inDur + holdDur + recDur * 0.50);
      const gHoldU = Math.min(0.54, (inDur + holdDur * 0.8) / Math.max(glareDur, 0.1));
      const glarePow = Math.min(0.96, power * (0.52 + 0.48 * Math.min(1.2, glare)));
      fx.post(whiteoutGlare, {
        name: 'glare',
        anchored: true,
        dur: glareDur,
        flash: true,
        color: glareOwn ? 'primary' : hotRole,
        color2: 'accent',
        color3: 'primary',
        alpha: (u) => {
          if (u >= 0.95) return 0;
          const t = u / 0.95;
          if (t <= gHoldU) return glarePow * (0.88 + 0.12 * ease.out(t / Math.max(gHoldU, 0.05)));
          return glarePow * (1 - ease.out((t - gHoldU) / Math.max(1 - gHoldU, 0.05)));
        },
        p: {
          size: (u) => {
            const base = 0.68 + 0.44 * glare;
            const swell = u < 0.22 ? 0.78 + 0.22 * ease.outCubic(u / 0.22) : 1 - 0.48 * ease.in((u - 0.22) / 0.78);
            return base * swell;
          },
          rays,
          bleach,
          recol: glareRecol,
          onLight,
          px,
          seed,
        },
      });
    }

    // 4. Lingering organic retinal phosphene blotches emerging as the whiteout recedes.
    if (afterimage > 0.01) {
      const afterAt = Math.min(0.14, inDur + holdDur * 0.45);
      const afterDur = Math.max(0.24, span - afterAt);
      const afterPeak = Math.min(0.58, (0.24 + 0.30 * Math.min(1.2, afterimage)) * (0.72 + 0.28 * power));
      fx.post(whiteoutAfterimage, {
        name: 'afterimage',
        anchored: true,
        at: afterAt,
        dur: afterDur,
        color: 'accent',
        color2: 'secondary',
        color3: 'primary',
        alpha: (u) => {
          if (u <= 0 || u >= 0.96) return 0;
          const t = u / 0.96;
          if (t < 0.24) return afterPeak * ease.inOut(t / 0.24);
          return afterPeak * (1 - ease.out((t - 0.24) / 0.76));
        },
        p: {
          expand: ramp(0.10, 0.92, ease.outCubic),
          strength: afterimage,
          rays,
          drift: ramp(0, 1, ease.out),
          recol: afterRecol,
          onLight,
          px,
          calm: 0,
        },
      });
    }

    // 5. Washed-out peripheral border halo lingering around the screen edges as normal vision returns.
    const rimPeak = (onLight ? 0.34 : 0.42) * (0.72 + 0.28 * power);
    fx.post(whiteoutRim, {
      name: 'rim',
      dur: span,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: (u) => {
        if (u <= 0 || u >= 0.96) return 0;
        const t = u / 0.96;
        if (t < 0.22) return rimPeak * ease.inOut(t / 0.22);
        return rimPeak * (1 - ease.out((t - 0.22) / 0.78));
      },
      p: {
        width: 0.44 + 0.24 * bleach,
        bleach,
        recol: rimRecol,
        onLight,
        px,
        seed,
      },
    });
  }

  // Sound & camera feel: crisp flashbang snap, high optical zing, and slow recovery sweep.
  fx.sound('heavy', { at: 0, volume: 0.58 + 0.26 * strength, pitch: 1.35 });
  fx.sound('zap', { at: 0.02, volume: 0.38 * strength, pitch: 1.55 });
  fx.sound('sweep', { at: Math.min(span * 0.55, inDur + holdDur * 0.65), volume: 0.44, pitch: 1.12 });
  if (!calm) {
    fx.feel({ shake: 0.2 * strength, zoom: 0.028 * strength, hitstop: Math.round(34 * strength) });
  }
}

export default defineEffect({
  id: 'screen.whiteout-flash',
  title: 'Blinding whiteout flash',
  category: 'screen',
  use: 'A blinding white flash washes out colors across the screen for a stun grenade, solar blast or sudden glare, holding overexposed before fading back through retinal afterimage rings.',
  find: {
    en: [
      'blinding white flash washing colors',
      'blinding white flash',
      'whiteout flash',
      'whiteout',
      'flashbang',
      'blinding flash',
      'color washout',
      'overexposure flash',
      'washed out flash',
      'retinal afterimage',
    ],
    zh: ['致盲白光', '闪光弹白屏', '白屏褪色', '强光致盲', '过曝闪白', '炫目白光', '色彩冲白'],
  },
  events: ['explode.large', 'hit.crit', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 4,
  elemental: true,
  kind: 'wash',
  objects: [],
  params: {
    strength: {
      default: 0.88,
      min: 0.35,
      max: 1,
      about: 'Peak blinding intensity and brightness of the whiteout flash and color-washing veil.',
    },
    hold: {
      default: 0.2,
      min: 0.04,
      max: 0.42,
      about: 'Seconds the blinding whiteout holds near peak overexposure before colors begin to return.',
    },
    recovery: {
      default: 0.78,
      min: 0.32,
      max: 0.92,
      about: 'Seconds the bleached color-wash haze and retinal afterimage take to fade back to normal vision.',
    },
    bleach: {
      default: 0.82,
      min: 0.15,
      max: 1,
      about: 'How strongly the flash washes out colors into high-key white: lower keeps richer chromatic tint, higher bleaches stark white.',
    },
    glare: {
      default: 0.78,
      min: 0,
      max: 1.2,
      about: 'Strength and reach of the blinding focal starburst and horizontal lens flare streak; 0 for none.',
    },
    afterimage: {
      default: 0.68,
      min: 0,
      max: 1.2,
      about: 'Prominence of the lingering retinal burn-in rings floating across vision as the whiteout clears; 0 for none.',
    },
    rays: {
      default: 8,
      min: 4,
      max: 14,
      about: 'Number of blinding radial starburst spikes and optical sheen lobes radiating from the flash center; rounded to a whole number.',
    },
  },
  variants: {
    flashbang: {
      about: 'A searing stun-grenade whiteout: maximum blinding brightness, prolonged hold, sharp horizontal glare and lingering retinal burn-in clouds.',
      colors: ['#d8f0ff', '#6aa6dc', '#fff6cc'],
      params: { strength: 1, hold: 0.38, recovery: 0.9, bleach: 1, glare: 1.15, afterimage: 1.1, rays: 6 },
      shake: 1.8,
      hitstop: 1.5,
      pitch: 1.35,
    },
    solarOverexposure: {
      about: 'A scorching warm sunlight whiteout: golden-amber overexposed wash with twelve sweeping sun-glare rays and a broad warm rim.',
      colors: ['#ffcf5c', '#c96f1a', '#fff0a8'],
      params: { strength: 0.92, hold: 0.26, bleach: 0.5, glare: 1.05, rays: 12, afterimage: 0.5 },
      speed: 0.85,
      pitch: 0.88,
    },
    cameraDazzle: {
      about: 'A brisk photographic flashbulb dazzle: crisp snap peak, brief hold, fast recovery and a sharp four-point lens flare.',
      colors: ['#6ed4ff', '#2d5bff', '#eefaff'],
      params: { strength: 0.95, hold: 0.08, recovery: 0.46, bleach: 0.85, glare: 1.1, rays: 4, afterimage: 0.85 },
      speed: 1.45,
      pitch: 1.42,
    },
    holySmite: {
      about: 'A radiant celestial blinding flash: pale gold and violet-white wash with wide angelic starburst rays and a glowing halo.',
      colors: ['#ffe875', '#8a5cff', '#ffffff'],
      params: { strength: 0.9, hold: 0.3, recovery: 0.88, bleach: 0.42, glare: 0.95, rays: 8, afterimage: 0.92 },
      pitch: 1.1,
    },
    softBleach: {
      about: 'A gentle high-key exposure wash: softer color-draining white haze with no harsh starburst glare and no camera shake, for flashbacks.',
      colors: ['#9ec8e6', '#4d6f91', '#e8f4fc'],
      params: { strength: 0.56, hold: 0.22, recovery: 0.78, bleach: 0.65, glare: 0, afterimage: 0.38 },
      parts: { glare: { off: true } },
      shake: 0,
      zoom: 0,
      hitstop: 0,
      volume: 0.65,
    },
    complementaryAfterimage: {
      about: 'A brief orange glare leaves a cyan retinal afterimage that slowly fades from view.',
      colors: ['#ff651f', '#008bd8', '#00dfff'],
      parts: {
        wash: { off: true },
        bleach: { off: true },
        rim: { colors: ['#006696', '#00a6cf', '#004e82'] },
        glare: { colors: ['#ff5e15', '#ff7428', '#ff4a00'] },
        afterimage: { colors: ['#00bfff', '#006eff', '#00e7ff'] },
      },
      params: { strength: 0.86, hold: 0.04, recovery: 0.92, bleach: 0.15, glare: 0.22, afterimage: 1.2, rays: 4 },
      speed: 0.62,
      shake: 0,
      zoom: 0,
      hitstop: 0,
      volume: 0,
    },
    paleWarmFade: {
      about: 'A pale ivory flash fills the screen and fades through a soft peach glow.',
      colors: ['#ff9952', '#fd854a', '#ffc585'],
      parts: { wash: { colors: ['#fffdf7', '#ffefd9', '#ffdbb4'] } },
      params: { strength: 0.9, hold: 0.08, recovery: 0.92, bleach: 0.22, glare: 0, afterimage: 0, rays: 4 },
      shake: 0,
      zoom: 0,
      hitstop: 0,
      volume: 0.45,
    },
    sunBleachedPrint: {
      about: 'A slow sun-faded wash that gradually bleaches printed colour to pale cream paper with no sudden flash.',
      colors: ['#f2e7c7', '#d4a67c', '#fff5dd'],
      parts: {
        wash: { off: true },
        glare: { off: true },
        afterimage: { off: true },
      },
      params: { strength: 0.82, hold: 0.04, recovery: 0.92, bleach: 0.95, glare: 0, afterimage: 0, rays: 4 },
      speed: 0.5,
      shake: 0,
      zoom: 0,
      hitstop: 0,
      volume: 0.35,
      pitch: 0.95,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
