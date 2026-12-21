import { bump, clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { litArrow, litRipple } from '../../shapes/bouncing-lit-arrows.ts';

type Params =
  | 'count'
  | 'spacing'
  | 'arrowSize'
  | 'dropHeight'
  | 'bounciness'
  | 'stagger'
  | 'halo'
  | 'sparks'
  | 'dust';

/** Long enough for every arrow to finish its rebounds and fade out before the end. */
const DURATION = 2.15;
/** Seconds of the first fall; rebounds follow under the same pull. */
const DROP_T = 0.28;
/** Fade-out window shared by all arrows near the end of the run. */
const FADE_LEN = 0.22;
const FADE_END = DURATION - 0.08;
const FADE_START = FADE_END - FADE_LEN;

/** Shared builder for full motion and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(1, Math.round(fx.p.count));
  const k = Math.sqrt(fx.intensity);
  const spacing = fx.p.spacing * k;
  const arrowH = fx.p.arrowSize * k;
  const dropH = fx.p.dropHeight * k;
  const e = fx.p.bounciness;
  const stagger = fx.p.stagger;
  const halo = fx.p.halo;

  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // The seed bends the row a little every play: uneven spacing, a small tilt and a phase for the lit chase.
  const chaseStart = fx.rand.next();
  const twist = fx.rand.range(-0.045, 0.045);

  const halfRow = ((count - 1) * spacing) / 2;
  const restY = 0.94 * arrowH;

  // Bounce timing after the initial drop at speed zero: three rebounds of shrinking height and length.
  const td = DROP_T;
  const tb1 = 2 * e * td;
  const tb2 = tb1 * e;
  const tb3 = tb2 * e;
  const h1 = e * e * dropH;
  const h2 = h1 * e * e;
  const h3 = h2 * e * e;
  const c0 = td;
  const c1 = td + tb1;
  const c2 = c1 + tb2;
  const c3 = c2 + tb3;
  const motionEnd = c3;

  const bounceY = (t: number): number => {
    if (calm) return 0;
    if (t <= 0) return dropH;
    if (t < td) {
      const q = t / td;
      return dropH * (1 - q * q);
    }
    let x = t - td;
    if (x < tb1) {
      const q = x / tb1;
      return h1 * 4 * q * (1 - q);
    }
    x -= tb1;
    if (x < tb2) {
      const q = x / tb2;
      return h2 * 4 * q * (1 - q);
    }
    x -= tb2;
    if (x < tb3) {
      const q = x / tb3;
      return h3 * 4 * q * (1 - q);
    }
    return 0;
  };

  // Vertical stretch while falling, then a brief squash and side bulge at each floor contact.
  const squashY = (t: number): number => {
    if (calm) return 1;
    let sy = 1;
    if (t > 0 && t < td) {
      const q = t / td;
      sy += 0.12 * q * q;
    }
    const hit = (c: number, amp: number): void => {
      const d = t - c;
      if (d >= 0 && d < 0.11) sy -= amp * Math.sin((Math.PI * d) / 0.11) * (1 - 0.25 * (d / 0.11));
    };
    hit(c0, 0.2);
    hit(c1, 0.12);
    hit(c2, 0.07);
    hit(c3, 0.04);
    return sy;
  };

  // A small damped rock after the first landing.
  const rock = (t: number): number => {
    if (calm) return 0;
    const d = t - td;
    if (d <= 0) return 0;
    return 0.09 * Math.exp(-d / 0.34) * Math.sin(d * 17);
  };

  // Lit intensity: rises as it falls, flashes white-hot at every contact, then gently chases across the row.
  const shineAt = (t: number, i: number): number => {
    if (calm) return 0.36 + 0.1 * (0.5 + 0.5 * Math.cos(TAU * (t * 0.8 - i * 0.14)));
    let v = 0.24;
    if (t >= 0 && t < td) v = Math.max(v, 0.24 + 0.3 * (t / td) ** 2);
    const flash = (c: number, amp: number): void => {
      const d = t - c;
      if (d >= 0 && d < 0.28) v = Math.max(v, amp * Math.exp(-d / 0.075));
    };
    flash(c0, 1);
    flash(c1, 0.7);
    flash(c2, 0.5);
    flash(c3, 0.35);
    if (t >= motionEnd) {
      const wave = 0.5 + 0.5 * Math.cos(TAU * (t * 1.4 - i * 0.24 + chaseStart));
      v = Math.max(v, 0.18 + 0.66 * wave * wave * wave);
    }
    return v;
  };

  const fadeAt = (t: number): number => {
    if (t <= FADE_START) return 1;
    if (t >= FADE_END) return 0;
    return 1 - (t - FADE_START) / (FADE_END - FADE_START);
  };

  const rippleBase = arrowH * halo;

  // ---- Floor rings for every landing, drawn in one shape across the row ----
  fx.shape(litRipple, {
    name: 'ripples',
    // Every ring is finished by 1.65 s even with the widest spacing and bounciest rebounds.
    dur: 1.7,
    pos: [0, 0],
    size: [halfRow + 1.45 * rippleBase, 0.72 * rippleBase],
    color: 'primary',
    color2: 'accent',
    glow: soft ? 0.8 : 0.06,
    p: {
      count,
      spacing,
      startDelay: calm ? 0.02 : c0,
      startStep: stagger,
      durA: calm ? 0.32 : 0.34,
      durB: calm ? -1 : 0.26,
      offsetB: calm ? 0 : c1 - c0,
      bandA: pix ? 0.95 : 0.34,
      bandB: pix ? 0.85 : 0.28,
      sizeR: rippleBase * (calm ? 0.75 : 1),
      bloom: soft ? 0.8 : 0,
    },
  });

  for (let i = 0; i < count; i += 1) {
    const jitter = fx.rand.range(-0.06, 0.06) * k;
    const sizeJit = 1 + fx.rand.range(-0.035, 0.035);
    const x = (i - (count - 1) / 2) * spacing + (halfRow > 0 ? jitter : 0);
    const at = i * stagger;
    const durI = DURATION - at;
    const tOf = (u: number): number => u * durI;
    const side = i % 2 === 0 ? 1 : -1;
    const ah = arrowH * sizeJit;
    const zoom = Math.max(1.1, 1.195 * halo);
    const G = ah * zoom;

    // ---- The lit arrow with its glow pool behind it ----
    fx.shape(litArrow, {
      name: 'arrows',
      at,
      pos: (u) => {
        const t = tOf(u);
        return [x, restY + bounceY(t)];
      },
      size: [
        (u) => {
          const t = tOf(u);
          const sy = squashY(t);
          const grow = calm ? 0.72 + 0.28 * ease.outCubic(clamp01(t / 0.16)) : 1;
          return G * (1 - 0.75 * (sy - 1)) * grow;
        },
        (u) => {
          const t = tOf(u);
          const sy = squashY(t);
          const grow = calm ? 0.72 + 0.28 * ease.outCubic(clamp01(t / 0.16)) : 1;
          return G * sy * grow;
        },
      ],
      rot: (u) => {
        const t = tOf(u);
        return calm ? 0 : twist + side * rock(t);
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => {
        const t = tOf(u);
        const appear = calm ? clamp01(t / 0.14) : 1;
        return appear * fadeAt(at + t);
      },
      glow: soft ? 0.5 : 0.08,
      p: { shine: (u) => shineAt(tOf(u), i), aura: halo, zoom },
    });

    // ---- Sparks thrown up at the first landing (real gravity pulls them back down) ----
    const sn = Math.round(fx.p.sparks * (calm ? 0.5 : 1) * fx.intensity);
    if (sn > 0) {
      fx.sprites({
        name: 'sparks',
        at: at + (calm ? 0.04 : c0),
        sprite: 'spark',
        count: sn,
        life: [0.24, 0.44],
        from: { shape: 'box', w: 0.34 * arrowH, h: 0.06, at: [x, 0.06] },
        dir: Math.PI / 2,
        spread: 1.15,
        speed: [1.3 * k, 3.4 * k],
        gravity: 6.5,
        drag: 2.4,
        size: [0.05 * k, 0.09 * k],
        aspect: [2.2, 4],
        sizeOver: fall(0.35),
        alphaOver: fade(0.08, 0.42),
        color: ['accent', 'primary', 'secondary'],
        glow: 0.9,
      });
    }

    // ---- Dust motes kicked up along the floor ----
    const dn = Math.round(fx.p.dust * (calm ? 0.5 : 1) * fx.intensity);
    if (dn > 0) {
      fx.sprites({
        name: 'dust',
        at: at + (calm ? 0.04 : c0),
        sprite: 'mote',
        count: dn,
        life: [0.34, 0.46],
        from: { shape: 'box', w: 0.5 * arrowH, h: 0.08, at: [x, 0.08] },
        dir: Math.PI / 2,
        spread: 1.7,
        speed: [0.45 * k, 1.5 * k],
        gravity: 1.8,
        drag: 3.2,
        size: [0.055 * k, 0.115 * k],
        aspect: [1.1, 1.6],
        sizeOver: bump(0.28),
        alphaOver: fade(0.12, 0.55),
        color: ['primary', 'secondary'],
        glow: soft ? 0.5 : 0,
      });
    }

    // ---- Soft landing thuds as each arrow hits, a light tick on its first rebound ----
    const landAt = calm ? at + 0.04 : at + c0;
    const tickAt = calm ? at + 0.18 : at + c1;
    fx.sound('hit', { at: landAt, volume: 0.32, pitch: 0.95 + 0.06 * i });
    fx.sound('tick', { at: tickAt, volume: 0.18, pitch: 1.15 + 0.07 * i });
  }

  // One bright chime as the last arrow finishes its first landing.
  const lastLand = (count - 1) * stagger + (calm ? 0.1 : c0);
  fx.sound('sparkle', { at: lastLand, volume: 0.22, pitch: 1.3 });
}

export default defineEffect({
  id: 'light.bouncing-lit-arrows',
  title: 'Bouncing lit arrows',
  category: 'light',
  use: 'Play on a floor or waypoint to point the player along a route: a row of glowing arrows drops and bounces down one after another, then stays lit.',
  find: {
    en: [
      'lit arrows bounce down sequentially',
      'bouncing lit arrows',
      'glowing arrows drop and bounce',
      'sequential arrow bounce',
      'lit direction arrows',
      'bouncing arrow row',
      'arrow prompt bounce',
    ],
    zh: ['发光箭头依次弹跳', '箭头依次下落弹跳', '亮起箭头下落', '连续弹跳箭头', '箭头指示依次落下'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 1.15],
  extentMax: 4.5,
  kind: 'lamprow',
  objects: [],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'How many lit arrows drop and bounce down in the row.' },
    spacing: { default: 1.1, min: 0.85, max: 1.35, about: 'Distance between arrow centers, in units.' },
    arrowSize: { default: 0.55, min: 0.42, max: 0.68, about: 'Half-size of each arrow glyph in units; bigger arrows are taller and wider.' },
    dropHeight: { default: 1.5, min: 0.9, max: 2.2, about: 'Clearance each arrow falls from before its first bounce, in units.' },
    bounciness: { default: 0.62, min: 0.45, max: 0.68, about: 'How high and long each rebound is; smaller numbers thud down and settle faster.' },
    stagger: { default: 0.16, min: 0.12, max: 0.18, about: 'Seconds between one arrow starting its drop and the next.' },
    halo: { default: 1, min: 0.5, max: 1.7, about: 'Size of the glow pools behind the arrows and of the landing rings.' },
    sparks: { default: 10, min: 0, max: 22, about: 'Sparks thrown up from each landing; 0 for none.' },
    dust: { default: 7, min: 0, max: 16, about: 'Dust motes kicked up at each landing; 0 for none.' },
  },
  variants: {
    cascade: {
      about: 'Five close-set arrows fall in a fast cascade, each rebounding high with bright double rings.',
      params: { count: 5, stagger: 0.14, spacing: 1.02, bounciness: 0.64, dropHeight: 1.8 },
    },
    heavy: {
      about: 'Three broad amber arrows drop hard and rebound low with wide rings and a dense spark shower.',
      colors: ['#ffb13d', '#8a3b12', '#fff2c4'],
      params: { count: 3, arrowSize: 0.68, spacing: 1.3, dropHeight: 2.1, bounciness: 0.46, halo: 1.35, sparks: 20, dust: 12, stagger: 0.18 },
    },
    soft: {
      about: 'A small cool-toned row of three gentle arrows with slow, low rebounds and a faint sparkle.',
      colors: ['#7fe8ff', '#1a6f9b', '#eaffff'],
      params: { count: 3, arrowSize: 0.46, spacing: 1.0, dropHeight: 1.1, bounciness: 0.66, halo: 1.5, sparks: 4, dust: 4, stagger: 0.18 },
      speed: 0.9,
    },
    alarm: {
      about: 'Vivid red-orange warning arrows slam down and bounce high with a thick spray of sparks and dust.',
      colors: ['#ff4a2e', '#7e160c', '#fff0b2'],
      params: { arrowSize: 0.6, dropHeight: 2.15, bounciness: 0.68, halo: 1.3, sparks: 22, dust: 14, stagger: 0.14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
