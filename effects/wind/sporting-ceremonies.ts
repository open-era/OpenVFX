import { TAU, bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { relayFlame, relayRunners } from '../../shapes/wind-relay.ts';

/** One run of the relay. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 3;
// Seconds the ending takes after stop().
const RELEASE = 0.6;
/** Share of the period before the torch first moves (the flame lights up) and the share all the legs take together. */
const START = 0.07;
const RUN = 0.8;
/** The route runs this share of its length past the first and last runner, so it reads as a road, not a line between them. */
const MARGIN = 0.12;
/** Where a runner's torch hand holds the flame's foot, from the runner's feet. */
const HAND: Vec2 = [0.25, 1.0];
/** Seconds the flare at a handoff takes to open and go. */
const FLARE_TIME = 0.28;
/** Share of the route's span the road runs back across the field in depth from its first runner to its last. */
const DEPTH_RUN = 0.5;
/** How far the route's winding swings the road across the field in depth, per unit of winding. */
const DEPTH_WIND = 1.4;
/** How much a runner's card turns to follow the road: 0 faces the viewer, 1 stands square in the road. */
const TURN = 0.4;
/** Most a runner's card turns from facing the viewer, so it never reads edge-on as the road winds hard. */
const TURN_MAX = 0.35;
/** Half-size of one runner's upright card, in units: holds the figure drawn at 1:1 with room for its outline. */
const RUNNER_CARD = 0.9;

export default defineEffect({
  id: 'wind.sporting-ceremonies',
  title: 'Torch relay',
  category: 'wind',
  use: 'A ceremonial torch relay along a winding route: place it at the middle of the route, start it for the length of the ceremony and stop it when the flame arrives. Each handoff throws sparks and the smoke leans toward the crowd.',
  find: {
    en: ['torch relay', 'flame handoff', 'olympic torch', 'sporting ceremony', 'opening ceremony', 'torch pass', 'baton', 'stadium ceremony', 'flame chain'],
    zh: ['火炬传递', '圣火传递', '开幕式', '体育仪式', '火炬接力', '圣火'],
  },
  events: ['fire.burn', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 3.4,
  // The torch stands about 1.2 units above the route, so the square that holds it all sits above the feet.
  center: [0, 1.2],
  // Spacing 1.8 with four runners and a winding of 0.8, the flame at 1.5 times its size and the smoke bent 2.5 units.
  extentMax: 5.4,
  params: {
    runners: { default: 4, min: 2, max: 4, about: 'Runners in the relay, so one fewer handoffs. Rounded to a whole number.' },
    spacing: { default: 1.2, min: 0.9, max: 1.8, about: 'Distance between neighbouring runners along the route, in units.' },
    gap: { default: 0.3, min: 0.15, max: 0.6, about: 'Share of each leg the torch spends in the air between two runners: 0.15 a quick snatch, 0.6 a long, slow pass.' },
    flare: { default: 1, min: 0.5, max: 2, about: 'Size of the flash and ring where a handoff lands, and how far its light reaches.' },
    flame: { default: 1, min: 0.6, max: 1.5, about: 'Size of the torch flame.' },
    sparks: { default: 14, min: 4, max: 30, about: 'Sparks thrown at each handoff.' },
    smoke: { default: 0.35, min: 0.15, max: 0.7, about: 'Length of the smoke trail behind the flame, as a share of the route.' },
    bend: { default: 1.2, min: 0, max: 2.5, about: 'How far the smoke trail bends up toward the crowd, in units; 0 for a trail that follows the route.' },
    winding: { default: 0.4, min: 0, max: 0.8, about: 'How far the route winds up and down, in units; 0 for a straight road.' },
  },
  variants: {
    olympic: {
      about: 'A grand ceremony: a big golden flame, wide handoff flares and a shower of sparks.',
      colors: ['#ff9a1f', '#ffd24a', '#3f8cff', '#fff1c2'], params: { flame: 1.4, flare: 1.6, sparks: 26 },
    },
    sprint: {
      about: 'A fast dash: quick, snatched handoffs between runners standing close, with a short trail.',
      speed: 1.5, params: { gap: 0.15, spacing: 1, smoke: 0.2, sparks: 8 },
    },
    torchlight: {
      about: 'A night procession: pale green flames on a long winding route, with no runners drawn.',
      colors: ['#6dffb0', '#1f9f6a', '#d6ffe9'], params: { winding: 0.8, smoke: 0.6, bend: 2 }, parts: { runners: { off: true } },
    },
    gale: {
      about: 'A windy night: a small, wild flame whose long smoke streams far toward the crowd.',
      params: { flame: 0.7, bend: 2.5, smoke: 0.7, sparks: 22 }, particleSize: 1.3, wind: 6,
    },
  },
  source: 'sporting-ceremonies/flame-handoff-chain',
  build(fx) {
    const n = Math.round(fx.p.runners);
    const legs = n - 1;
    const spacing = fx.p.spacing;
    const span = legs * spacing;
    const amp = fx.p.winding;
    const gap = fx.p.gap;
    const flare = fx.p.flare;
    const fs = fx.p.flame;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Over a light backdrop every theme turns core deep, so the heart of the flame is the main colour there.
    const hot: Role = fx.look.backdrop === 'light' ? 'primary' : 'core';
    // Seconds a leg takes, and the time of each handoff: when the torch lands in the next runner's hand.
    const leg = RUN / legs;
    const landing = (k: number): number => START + (k + 1) * leg;

    // ---- the route in route space f (0 at the first runner, 1 at the last), in units
    const routeX = (f: number): number => (f - 0.5) * span;
    const routeY = (f: number): number => amp * Math.sin(TAU * 1.1 * f + 0.5);
    /** The road in space: it runs back across the field as the relay goes on, and its winding swings it in depth too. */
    const depthWave = Math.min(amp * DEPTH_WIND, span * 0.55);
    const routeZ = (f: number): number => span * DEPTH_RUN * (0.5 - f) + depthWave * Math.sin(TAU * 1.1 * f + 0.5);
    const route = (f: number): Vec3 => [routeX(f), routeY(f), routeZ(f)];
    /** Yaw of a runner's card at f: it turns partway along the road's heading there, facing the viewer at yaw 0. */
    const yawAt = (f: number): number => {
      const dx = span;
      const dz = -span * DEPTH_RUN + depthWave * TAU * 1.1 * Math.cos(TAU * 1.1 * f + 0.5);
      return Math.max(-TURN_MAX, Math.min(TURN_MAX, -TURN * Math.atan2(dz, dx)));
    };
    /** A card's right axis on the ground at f: the way its runner heads along the road. */
    const rightAt = (f: number): Vec2 => { const y = yawAt(f); return [Math.cos(y), -Math.sin(y)]; };
    /** A card's facing normal at f: its plane stands along the road. */
    const facingAt = (f: number): Vec3 => { const y = yawAt(f); return [Math.sin(y), 0, Math.cos(y)]; };
    /** The torch's raise as it leaves one hand for another: a lob over each leg, none while it is held. */
    const lob = (f: number): number => {
      const t = f * legs;
      const r = t - Math.floor(t);
      return 0.35 * 4 * r * (1 - r) * Math.min(1, spacing);
    };
    /** Where the torch flame stands for a place f on the route: just off its runner's raised hand, in space. */
    const torchAt = (f: number): Vec3 => {
      const [rx, rz] = rightAt(f);
      return [routeX(f) + HAND[0] * rx, routeY(f) + HAND[1] + lob(f), routeZ(f) + HAND[0] * rz];
    };
    /** The place along the route the torch is at by the layer's time u: held in a runner's hand, then passed on. */
    const place = (u: number): number => {
      const t = clamp01((u - START) / RUN) * legs;
      const k = Math.min(Math.floor(t), legs - 1);
      const w = t - k;
      const pass = clamp01((w - (1 - gap)) / gap);
      return (k + ease.smooth(pass)) / legs;
    };
    /** 0 while the torch is held, and 0..1 through each pass. */
    const passing = (u: number): number => {
      if (u < START || u >= START + RUN) return 0;
      const t = ((u - START) / RUN) * legs;
      const w = t - Math.min(Math.floor(t), legs - 1);
      const pass = (w - (1 - gap)) / gap;
      return pass > 0 && pass < 1 ? pass : 0;
    };
    /** How lit the flame is: it takes light on the first runner and goes out after the last. */
    const lit = keys([0, 0], [START + 0.03, 1], [START + RUN + 0.06, 1], [1, 0]);
    /** The last handoff at or before u: its index, and the seconds since it. */
    const lastLanding = (u: number): { k: number; dt: number } => {
      let k = -1;
      for (let i = 0; i < legs; i++) if (landing(i) <= u) k = i;
      return { k, dt: k < 0 ? 1e9 : (u - landing(k)) * PERIOD };
    };
    /** 0..1 of the flare that opens at a landing; 0 when none is open. */
    const flareAt = (u: number): number => {
      const l = lastLanding(u);
      return l.k >= 0 && l.dt < FLARE_TIME ? l.dt / FLARE_TIME : 0;
    };
    const flarePos = (u: number): Vec3 => {
      const k = Math.max(0, lastLanding(u).k);
      return torchAt((k + 1) / legs);
    };

    // ---- colours
    // The theme's own accent (violet, blue) paints the runners; a game's colours reach them through accent and secondary.
    const runnerPaint: Role = 'accent';
    const routePaint: Role = 'secondary';

    // ---- the route in space and the runners standing along it, each card turned with the road
    const fOfS = (s: number): number => -MARGIN + (1 + 2 * MARGIN) * s;
    const sOfF = (f: number): number => (f + MARGIN) / (1 + 2 * MARGIN);
    fx.ribbon({
      name: 'route', path: (s) => route(fOfS(s)), head: 1, tail: 0, width: (u) => 0.075 * chunk * (0.75 + 0.5 * lit(u)), color: [routePaint, routePaint, 'primary'], alpha: 0.5,
      glow: 0.4, segments: 36, close: { size: fall(0), alpha: fall(0) },
    });
    for (let i = 0; i < n; i++) {
      const f = legs > 0 ? Math.min(i, legs) / legs : 0;
      fx.shape(relayRunners, {
        name: 'runners', pos: [routeX(f), routeY(f) + 0.5, routeZ(f)], facing: facingAt(f),
        size: RUNNER_CARD, color: runnerPaint, color2: 'secondary', glow: 0.2,
        p: { count: 1, bob: 0.04, x0: 0, y0: -0.5 }, close: { size: fall(0) },
      });
    }

    // ---- the torch: a flame on a path of shapes, so the game's wind never blows it off its runner
    const flameSize = (u: number): number => fs * lit(u) * (1 + 0.45 * bump(0.25)(flareAt(u)) * (flareAt(u) > 0 ? 1 : 0));
    const flameSoft = soft ? 1 : 0;
    const flameBase = (u: number): Vec3 => { const t = torchAt(place(u)); return [t[0], t[1] + 0.9 * 0.8 * flameSize(u), t[2]]; };
    if (flameSoft) {
      fx.shape(glow, {
        name: 'flame', pos: flameBase, facing: 'upright',
        size: (u) => 1.5 * flameSize(u), color: 'secondary', color2: 'primary', glow: 1, alpha: 0.6, p: { power: 1.8 }, close: { size: fall(0) },
      });
    }
    fx.shape(relayFlame, {
      name: 'flame', pos: flameBase, facing: 'upright', size: (u) => 0.8 * flameSize(u), color: 'primary', color2: hot, color3: 'secondary', glow: 0.9,
      p: { width: 0.5, lean: (u) => 0.12 - 0.5 * Math.sin(Math.PI * passing(u)), flick: 1 }, close: { size: fall(0) },
    });

    // ---- the smoke: a thin trail that bends toward the crowd, up and a little back, the further it is from the flame
    const reach = fx.p.smoke;
    const smokeHead = (u: number): number => sOfF(place(u));
    const smokeLen = (u: number): number => reach * keys([0, 0], [START + 0.2, 1], [START + RUN + 0.02, 1], [0.97, 0])(u);
    const crowd = fx.p.bend;
    fx.ribbon({
      name: 'smoke',
      path: (s, u) => {
        const head = smokeHead(u);
        const len = Math.max(smokeLen(u), 1e-3);
        const age = clamp01((head - s) / len);
        const t = torchAt(clamp01(fOfS(s)));
        const sway = 0.08 * Math.sin(TAU * (2 * age - 2 * u)) * age;
        return [t[0] - 0.25 * age * crowd + sway, t[1] + 0.35 + crowd * age ** 1.5, t[2] + 0.5 * crowd * age ** 1.5];
      },
      head: smokeHead, tail: (u) => Math.max(0, smokeHead(u) - smokeLen(u)),
      width: (u) => (0.22 + 0.1 * fx.p.flame) * (smokeLen(u) > 0.01 ? 1 : 0), taper: (s) => 0.25 + 0.75 * s,
      color: ['secondary', 'primary'], alpha: 0.85, glow: 0.5, segments: 40, close: { size: fall(0), alpha: fall(0) },
    });

    // ---- each handoff: a flash and ring where the flame lands, sparks, a puff of smoke, a flare of light
    const flareSize = (r: number): number => 1.1 * flare * r;
    fx.shape(burst, {
      name: 'flare', pos: flarePos, facing: 'upright', rot: fx.rand.angle(), size: (u) => 1.15 * flare * ease.outCubic(flareAt(u)) * (1 - flareAt(u) ** 2) * (flareAt(u) > 0 ? 1 : 0.001) + 0.001,
      color: hot, color2: 'primary', glow: 0.9, p: { spikes: 6, sharp: 2 }, close: { size: fall(0) },
    });
    if (flat) {
      fx.shape(solidRing, {
        name: 'flare', pos: flarePos, facing: 'upright', size: (u) => flareSize(1) * 1.2 + 0.001,
        color: 'accent', color2: 'primary', glow: 0,
        p: {
          radius: (u) => (flareAt(u) > 0 ? 0.3 + 0.6 * ease.outCubic(flareAt(u)) : 0),
          width: (u) => (flareAt(u) > 0 ? 0.16 * chunk * (1 - flareAt(u)) : 0),
        },
        close: { size: fall(0) },
      });
    } else {
      fx.shape(ring, {
        name: 'flare', pos: flarePos, facing: 'upright', size: (u) => flareSize(1) * 1.2 + 0.001, color: 'accent', color2: 'primary', glow: 0.8,
        alpha: (u) => (flareAt(u) > 0 ? 1 - flareAt(u) : 0),
        p: {
          radius: (u) => (flareAt(u) > 0 ? 0.25 + 0.65 * ease.outCubic(flareAt(u)) : 0),
          width: (u) => 0.02 + 0.12 * (1 - flareAt(u)),
        },
        close: { size: fall(0) },
      });
    }

    for (let k = 0; k < legs; k++) {
      const at = landing(k) * PERIOD;
      const spot = torchAt((k + 1) / legs);
      fx.sprites({
        name: 'sparks', sprite: 'spark', at, count: fx.p.sparks * fx.intensity, emit: 0.05, life: [0.3, 0.65],
        from: { shape: 'disc', r: 0.12, at: [spot[0], spot[1] + 0.3] }, dir: Math.PI / 2, spread: 2.6, speed: [2.5, 7], gravity: 5, drag: 2,
        flight: { from3d: { shape: 'sphere', at: [spot[0], spot[1] + 0.3, spot[2]], r: 0.12 } },
        size: [0.05, 0.1], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'primary', 'accent'], glow: 1, close: { size: fall(0) },
      });
      fx.sprites({
        name: 'smoke', sprite: 'puff', at: at + 0.04, count: 4 * fx.intensity, emit: 0.15, life: [1, 1.5],
        from: { shape: 'disc', r: 0.2, at: [spot[0], spot[1] + 0.7] }, dir: Math.PI / 2 + 0.25, spread: 0.7, speed: [0.5, 1.2], gravity: -0.6, drag: 1,
        flight: { from3d: { shape: 'sphere', at: [spot[0], spot[1] + 0.7, spot[2]], r: 0.2 }, tilt: 0.25 },
        size: [0.16, 0.3], sizeOver: pix ? fall(0.5) : ramp(0.6, 1.3, ease.out), alphaOver: pix ? undefined : fade(0.12, 0.7), alpha: 0.55,
        color: 'secondary', glow: 0.4, close: { size: fall(0) },
      });
    }

    // The flame's own light, brightest as a handoff lands.
    fx.light({
      name: 'light', pos: [0, 1.4], color: 'primary', radius: 2.5 + 0.5 * span,
      intensity: (u) => 0.9 * lit(u) * fs + 0.8 * flare * bump(0.2)(flareAt(u)),
      close: { alpha: fall(0) },
    });

    fx.sound('sparkle', { volume: 0.5 });
    fx.sound('whoosh', { when: 'stop', volume: 0.5 });
  },
});
