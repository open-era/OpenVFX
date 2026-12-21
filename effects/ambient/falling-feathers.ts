import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Closing, Fx, Particle, Role, Vec2 } from '../../core/index.ts';
import { fallingFeather } from '../../shapes/ambient-falling-feathers.ts';

type Params =
  | 'density'
  | 'featherSize'
  | 'sway'
  | 'wind'
  | 'fallSpeed'
  | 'notches'
  | 'sheen'
  | 'wake'
  | 'down'
  | 'glints'
  | 'area';

/** Four seconds: a whole number of drawings in toon (60 at 15 fps) and pixel (48 at 12 fps), so loops never stutter. */
const PERIOD = 4;
/** Seconds after stop() for in-flight feathers and down to settle and shrink cleanly to zero. */
const RELEASE = 1.2;
/** Air drag keeping loose down and catch-light particles at a gentle feather-light terminal velocity. */
const DRAG = 3.2;

interface FeatherTrack {
  readonly phase0: number;
  readonly laneX: number;
  readonly yHover: number;
  readonly baseSize: number;
  readonly swayCycles: number;
  readonly swayMul: number;
  readonly baseTilt: number;
  readonly vaneW: number;
  readonly curlSign: number;
  readonly salt: number;
  readonly roles: readonly [Role, Role, Role];
}

/** Smooth entry and exit envelope over a feather's cyclic life t in 0..1. */
function cycleEnv(t: number): number {
  if (t < 0.13) return ease.outCubic(t / 0.13);
  if (t > 0.85) return ease.outCubic((1 - t) / 0.15);
  return 1;
}

/** Shared builder for both normal and reduced-motion falling feathers. */
function make(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const area = P.area;
  const half = area * 0.5;
  const top = area * 0.46;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Gravity, wind, lift and floor options from the game reach every layer cleanly.
  const gRaw = fx.look.gravity;
  const gMag = Math.abs(gRaw);
  const travel = clamp01(gMag);
  const up = gRaw < 0 ? -1 : 1;
  const windTotal = P.wind + fx.look.wind * 0.1;
  const windDriftHalf = Math.max(-half * 0.42, Math.min(half * 0.42, windTotal * 0.85));
  const liftOffset = Math.max(-top * 0.34, Math.min(top * 0.34, fx.look.lift * 0.06));
  const floorY = fx.look.floor ? fx.look.floor.y : -Infinity;

  // Flat styles need a slightly bolder feather silhouette so ink outlines and art pixels never swallow the vane.
  const styleBoost = flat ? 1.18 : 1 + 0.16 * fx.look.edge;
  const sizeScale = P.featherSize * styleBoost * Math.min(1.22, Math.sqrt(area / 6.4)) * (calm ? 1.08 : 1);
  const swayAmpBase = (calm ? 0.28 : 0.84) * P.sway * Math.min(1.25, Math.sqrt(area / 6.4));
  const fallFactor = Math.min(1.5, Math.sqrt(P.fallSpeed)) * Math.min(1.35, 0.6 + 0.4 * gMag);
  const sheen = P.sheen;
  const notches = P.notches;

  // Clean endings on stop(): flat styles shrink to 0 without translucent ghosts; soft styles shrink and fade out cleanly.
  const shapeClose: Closing = flat
    ? { size: keys([0, 1], [0.32, 0.86], [0.76, 0]) }
    : { size: keys([0, 1], [0.42, 0.9], [0.84, 0]), alpha: keys([0, 1], [0.4, 0.88], [0.84, 0]) };
  const spriteClose: Closing = flat
    ? { size: keys([0, 1], [0.36, 0.84], [0.74, 0]) }
    : { size: keys([0, 1], [0.44, 0.88], [0.84, 0]), alpha: keys([0, 1], [0.44, 0.88], [0.84, 0]) };
  const wakeClose: Closing = {
    size: keys([0, 1], [0.16, 0.65], [0.34, 0]),
    alpha: keys([0, 1], [0.32, 1], [0.36, 0]),
  };

  // Evaluate a feather's swaying pendulum position, bank angle and phase at normalized cycle t in 0..1.
  const evalFeather = (tr: FeatherTrack, t: number): { pos: Vec2; rot: number; ph: number; onFloor: boolean } => {
    const ph = (t * tr.swayCycles + tr.salt) * TAU;
    const amp = swayAmpBase * tr.swayMul;
    const spanY = top * (1.58 + 0.24 * tr.salt) * Math.min(1.28, 0.72 + 0.28 * fallFactor);
    const yStart = top * (0.86 + 0.08 * tr.salt);
    const yFall = up * (yStart - t * spanY);
    const yLinear = lerp(tr.yHover, yFall, travel);
    const yDip = -up * amp * 0.26 * Math.cos(2 * ph);
    const rawY = yLinear + yDip + liftOffset * t;

    const padY = tr.baseSize * 0.42;
    const minY = Math.max(-top + padY, floorY + padY);
    const maxY = Math.max(minY, top - padY);
    const onFloor = floorY > -1e5 && rawY <= floorY + padY;
    const y = Math.max(minY, Math.min(maxY, rawY));

    const padX = tr.baseSize * 0.82;
    const maxReachX = Math.max(0.25, half - padX);
    const driftX = windDriftHalf * (2 * t - 1) * (0.4 + 0.6 * travel);
    const swayX = amp * Math.sin(ph) * (onFloor ? 0.3 : 1);
    // Keep the full pendulum arc inside the zone smoothly so feathers never flatten against a side wall.
    const safeLane = Math.max(-maxReachX + amp * 0.72, Math.min(maxReachX - amp * 0.72, tr.laneX));
    const x = Math.max(-maxReachX, Math.min(maxReachX, safeLane + driftX * 0.75 + swayX));

    const windTilt = -Math.atan2(windTotal, 3.0) * 0.34;
    const bank = (calm ? 0.16 : 0.46) * clamp01(0.28 + 0.72 * P.sway) * Math.cos(ph) * (onFloor ? 0.2 : 1);
    const rot = tr.baseTilt * (onFloor ? 0.3 : 1) + windTilt - bank;
    return { pos: [x, y], rot, ph, onFloor };
  };

  // Build deterministic tracks for distant and hero feathers; index 0 of hero is always the largest central feather.
  // Capped so total draw items (hero + far + 2 wake + 2 sprite layers) stay strictly inside the 16-item budget at max density.
  const farCount = Math.max(2, Math.min(3, Math.round((calm ? 2 : 3) * (0.45 + 0.55 * P.density) * k)));
  const heroCount = Math.max(3, Math.min(8, Math.round((calm ? 4 : 6) * (0.35 + 0.65 * P.density) * k)));

  const farOwn = fx.recoloured('farFeathers', true);
  const heroOwn = fx.recoloured('feathers', true);

  const farPalette: readonly (readonly [Role, Role, Role])[] = farOwn
    ? [['primary', 'secondary', 'accent']]
    : [
        ['secondary', 'primary', 'accent'],
        ['secondary', 'accent', 'core'],
        ['primary', 'secondary', 'accent'],
      ];

  const heroPalette: readonly (readonly [Role, Role, Role])[] = heroOwn
    ? [['primary', 'secondary', 'accent']]
    : [
        ['primary', 'secondary', 'accent'],
        ['primary', 'secondary', 'core'],
        ['secondary', 'primary', 'accent'],
        ['accent', 'secondary', 'core'],
      ];

  const makeTracks = (
    count: number,
    isHero: boolean,
    palette: readonly (readonly [Role, Role, Role])[],
  ): FeatherTrack[] => {
    const out: FeatherTrack[] = [];
    for (let i = 0; i < count; i += 1) {
      const r0 = fx.rand.next();
      const r1 = fx.rand.next();
      const r2 = fx.rand.next();
      const r3 = fx.rand.next();
      const isLead = isHero && i === 0;
      // Golden-ratio permutation decouples horizontal lane from vertical phase so feathers scatter naturally instead of forming a diagonal stripe.
      const laneOrder = (i * 0.61803398875 + (isHero ? 0.17 : 0.53)) % 1;
      const laneFrac = laneOrder - 0.5;
      const laneSpread = half * (isHero ? 1.28 : 1.42);
      const laneX = isLead ? 0.06 * half : (laneFrac + (r0 - 0.5) * (0.36 / count)) * laneSpread;
      const phase0 = isLead ? 0.34 : (i / count + r1 * 0.12) % 1;
      const baseSize = (isLead ? 0.94 : isHero ? lerp(0.68, 0.88, r2) : lerp(0.46, 0.64, r2)) * sizeScale;
      const swayCycles = (isHero ? 1.75 : 1.45) + r3 * 0.95 * Math.min(1.3, Math.sqrt(P.fallSpeed));
      out.push({
        phase0,
        laneX,
        yHover: (r2 - 0.5) * top * 1.35,
        baseSize,
        swayCycles,
        swayMul: (isHero ? 0.82 : 0.58) + 0.44 * r0,
        baseTilt: (r1 - 0.5) * 0.38,
        vaneW: lerp(0.24, 0.31, r3),
        curlSign: i % 2 === 0 ? 1 : -1,
        salt: r3,
        roles: palette[i % palette.length] ?? ['primary', 'secondary', 'accent'],
      });
    }
    return out;
  };

  const farTracks = makeTracks(farCount, false, farPalette);
  const heroTracks = makeTracks(heroCount, true, heroPalette);

  const emitFeathers = (partName: string, tracks: readonly FeatherTrack[], isHero: boolean): void => {
    const baseAlpha = flat ? 1 : isHero ? 0.98 : 0.74;
    const baseGlow = soft ? Math.min(1, (isHero ? 0.42 : 0.28) + sheen * 0.28) : 0.06;
    for (const tr of tracks) {
      fx.shape(fallingFeather, {
        name: partName,
        dur: PERIOD,
        size: (u) => {
          const t = (u + tr.phase0) % 1;
          return tr.baseSize * cycleEnv(t);
        },
        pos: (u) => evalFeather(tr, (u + tr.phase0) % 1).pos,
        rot: (u) => evalFeather(tr, (u + tr.phase0) % 1).rot,
        color: tr.roles[0],
        color2: tr.roles[1],
        color3: tr.roles[2],
        alpha: baseAlpha,
        glow: baseGlow,
        p: {
          curl: (u) => {
            const st = evalFeather(tr, (u + tr.phase0) % 1);
            return tr.curlSign * (0.13 + (calm ? 0.03 : 0.09) * Math.cos(st.ph));
          },
          vane: tr.vaneW,
          roll: (u) => {
            const st = evalFeather(tr, (u + tr.phase0) % 1);
            return calm ? 0.92 : 0.66 + 0.34 * Math.abs(Math.sin(st.ph));
          },
          notches,
          sheen,
          phase: (u) => (u + tr.phase0) % 1,
          salt: tr.salt,
        },
        close: shapeClose,
      });
    }
  };

  // ---- 1. Distant background feathers drifting softly for depth.
  emitFeathers('farFeathers', farTracks, false);

  // ---- 2. Delicate air-sway wake arcs tracing the recent pendulum curve behind the hero feathers.
  if (P.wake > 0) {
    const wakeCount = Math.min(heroTracks.length, calm ? 1 : 2);
    const wakeOwn = fx.recoloured('wake', true);
    const wakeColor: readonly Role[] = wakeOwn ? ['primary', 'accent'] : ['secondary', 'accent', 'core'];
    const lagSpan = (calm ? 0.095 : 0.165) * clamp01(0.45 + 0.55 * P.wake);
    for (let i = 0; i < wakeCount; i += 1) {
      const tr = heroTracks[i];
      if (tr) {
        const maxW = (0.095 + 0.032 * (i % 2)) * P.wake * P.featherSize * (flat ? 1.18 : 1.0);
        fx.ribbon({
          name: 'wake',
          dur: PERIOD,
          segments: 16,
          path: (s, u) => {
            const tHead = (u + tr.phase0) % 1;
            const tSample = Math.max(0.001, tHead - (1 - s) * lagSpan);
            return evalFeather(tr, tSample).pos;
          },
          width: (u) => {
            const t = (u + tr.phase0) % 1;
            // Fade the wake in after the feather has entered and close it cleanly before the feather begins fading out.
            const leadIn = ease.smooth(clamp01((t - lagSpan) / 0.11));
            const leadOut = ease.smooth(clamp01((0.86 - t) / 0.14));
            return maxW * leadIn * leadOut;
          },
          taper: (s) => Math.sin(Math.PI * s) ** 0.7 * (0.18 + 0.82 * s),
          color: wakeColor,
          alpha: flat ? 1 : 0.58,
          glow: soft ? 0.48 + 0.25 * Math.min(sheen, 1.5) : 0.04,
          close: wakeClose,
        });
      }
    }
  }

  // ---- 3. Hero foreground swaying contour feathers (lead feather first for picture swaps).
  emitFeathers('feathers', heroTracks, true);

  // Clip helper for sprite particles so nothing leaks past the zone boundaries or leaves flat-theme dithering.
  const sideBand = Math.min(0.85, half * 0.28);
  const clipSprite = (p: Particle): void => {
    const y = up * p.y;
    const topVis = ease.smooth(clamp01((top + 0.2 - y) / 0.7));
    const botVis = ease.smooth(clamp01((y + top - 0.15) / 0.75));
    const sideVis = ease.smooth(clamp01((half - 0.18 - Math.abs(p.x)) / sideBand));
    const vis = topVis * botVis * sideVis;
    if (flat) {
      if (vis < 0.12) p.alpha = 0;
      else p.size *= 0.3 + 0.7 * vis;
    } else {
      p.alpha *= vis;
    }
  };

  // Soft themes blur edges slightly, so loose down and catch-light marks keep crisp visual weight there.
  const softBoost = 1 + 0.18 * fx.look.edge;

  // ---- 4. Soft loose downy wisps drifting slowly alongside the feathers under real gravity and wind.
  if (P.down > 0) {
    const lowDown = Math.max(-top * 0.75, floorY + 0.2);
    const highDown = Math.max(lowDown + 0.2, top * 0.85);
    const downRate = (calm ? 2.2 : 3.8) * P.down * (0.45 + 0.55 * P.density) * k * Math.sqrt(area / 6.4);
    const downColor: readonly Role[] = fx.recoloured('down', true)
      ? ['primary', 'accent', 'secondary']
      : ['accent', 'core', 'primary'];
    fx.sprites({
      name: 'down',
      sprite: 'mote',
      rate: downRate,
      life: [1.5, 2],
      from: { shape: 'box', w: area * 0.86, h: highDown - lowDown, at: [-windDriftHalf * 0.35, (lowDown + highDown) * 0.5] },
      dir: 0,
      spread: TAU,
      speed: [0.04, 0.14],
      drag: DRAG,
      gravity: [P.wind * 0.7 * DRAG, -0.78 * P.fallSpeed * DRAG],
      size: [0.055 * P.featherSize * softBoost, 0.095 * P.featherSize * softBoost],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.76, 0.88], [1, 0]),
      color: downColor,
      alpha: flat ? 1 : 0.84,
      alphaOver: flat ? 1 : fade(0.18, 0.3),
      glow: soft ? 0.55 + 0.2 * Math.min(sheen, 1.5) : 0.08,
      wobble: { amp: (calm ? 0.12 : 0.32) * P.sway, freq: calm ? 0.55 : 0.95 },
      each: clipSprite,
      close: spriteClose,
    });
  }

  // ---- 5. Sunlit / iridescent catch-light flecks sparkling gently as the feathers sway.
  if (P.glints > 0) {
    const lowGlint = Math.max(-top * 0.72, floorY + 0.24);
    const highGlint = Math.max(lowGlint + 0.2, top * 0.78);
    const glintRate = (calm ? 1.4 : 3.2) * P.glints * (0.45 + 0.55 * P.density) * k * Math.sqrt(area / 6.4);
    const glintColor: readonly Role[] = fx.recoloured('glints', true)
      ? ['primary', 'accent']
      : ['core', 'accent', 'secondary'];
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glintRate,
      life: [0.5, 1],
      from: { shape: 'box', w: area * 0.82, h: highGlint - lowGlint, at: [0, (lowGlint + highGlint) * 0.5] },
      dir: 0,
      spread: TAU,
      speed: [0.03, 0.12],
      drag: DRAG,
      gravity: [P.wind * 0.45 * DRAG, -0.42 * P.fallSpeed * DRAG],
      size: [0.08 * P.featherSize * softBoost, 0.15 * P.featherSize * softBoost],
      sizeOver: flat ? keys([0, 0.3], [0.35, 1], [0.75, 0.6], [1, 0]) : bump(0.38),
      rot: [0, TAU],
      spin: calm ? 0 : [-1.2, 1.2],
      color: glintColor,
      alpha: flat ? 1 : 0.92,
      alphaOver: flat ? 1 : fade(0.18, 0.36),
      glow: soft ? Math.min(1, 0.72 + sheen * 0.2) : 0.15,
      wobble: { amp: calm ? 0.06 : 0.18, freq: 1.1 },
      each: clipSprite,
      close: spriteClose,
    });
  }

  // Gentle airy rustle looping while feathers drift; stops cleanly when the effect stops.
  fx.sound('rain', { loop: true, pitch: 1.55, volume: Math.min(0.4, 0.14 + 0.08 * P.density) });
}

export default defineEffect({
  id: 'ambient.falling-feathers',
  title: 'Falling feathers',
  category: 'ambient',
  use: 'Feathers sway lazily back and forth while drifting downward through the air: play it centred on the area and stop it when the scene changes.',
  find: {
    en: [
      'falling feathers',
      'brown feathers swaying while falling',
      'swaying feathers',
      'drifting feathers',
      'iridescent falling feathers',
      'bird feathers',
      'plumage',
      'floating feathers',
      'feather drift',
      'feathers falling',
    ],
    zh: ['飘落羽毛', '羽毛飘落', '摇曳羽毛', '棕色羽毛', '虹彩羽毛', '散落羽毛', '羽绒飘落'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 3.6,
  // At area 11.5 and featherSize 1.55, feathers stay cleanly inside +-6.2 units.
  extentMax: 6.4,
  kind: 'motes',
  objects: [],
  params: {
    density: { default: 1, min: 0.4, max: 2.2, about: 'How many feathers drift down at once: 0.4 is a sparse few, 1 a steady fall, 2.2 a thick flurry.' },
    featherSize: { default: 1, min: 0.6, max: 1.55, about: 'Overall size of each falling feather and its drifting down relative to the default.' },
    sway: { default: 1, min: 0.15, max: 2.0, about: 'Width and banking angle of each feather pendulum sway as it glides back and forth.' },
    wind: { default: 0.25, min: -1.4, max: 1.4, about: 'Sideways breeze drift in units per second; negative blows to the left.' },
    fallSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How briskly the feathers descend: 0.55 floats lazily, 1.75 falls fast.' },
    notches: { default: 1, min: 0, max: 1.6, about: 'Depth of the split V-notches in each feather vane; 0 leaves smooth unbroken plumes.' },
    sheen: { default: 0.45, min: 0, max: 2.0, about: 'Strength of the angle-shifting shimmer sweeping across the barbs; 0 is matte plumage, 2 is vivid iridescence.' },
    wake: { default: 0.85, min: 0, max: 2.0, about: 'Visibility of the delicate curved sway trails following the feathers; 0 for none.' },
    down: { default: 1, min: 0, max: 2.2, about: 'How many tiny loose downy wisps drift alongside the feathers; 0 for none.' },
    glints: { default: 0.7, min: 0, max: 2.2, about: 'How many bright catch-light flecks sparkle around the swaying feathers; 0 for none.' },
    area: { default: 6.4, min: 3.6, max: 11.5, about: 'Width and height of the falling zone in units, centred on the effect.' },
  },
  variants: {
    brown: {
      about: 'Warm chestnut and dark umber woodland feathers rocking lazily downward in a quiet breeze.',
      colors: ['#a86832', '#522f16', '#e0b878', '#f7e9cf'],
      glow: 0.3,
      params: { sheen: 0.18, glints: 0.35, sway: 1.35, featherSize: 1.12, notches: 1.25 },
    },
    iridescent: {
      about: 'Luminous peacock-teal, violet and golden feathers shimmering with bright catch-lights as they sway down.',
      colors: ['#18e0c2', '#6838f5', '#ffe14d', '#f2fffd'],
      glow: 1.35,
      params: { sheen: 1.9, glints: 2.0, featherSize: 1.15, sway: 1.25, wake: 1.35 },
    },
    owl: {
      about: 'Broad, soft, pale tawny-cream plumes drifting very slowly with abundant downy fluff and no sparkles.',
      colors: ['#c7a982', '#6b533b', '#ede0c8', '#fff8eb'],
      speed: 0.72,
      params: { density: 0.85, featherSize: 1.35, fallSpeed: 0.62, sway: 1.5, down: 2.0, glints: 0, wake: 0.45 },
      parts: { glints: { off: true } },
    },
    raven: {
      about: 'Sleek dark indigo-slate quills swept briskly sideways in a gust with deep notched vanes and bold air trails.',
      colors: ['#566596', '#252c4a', '#9eb4f0', '#dce6ff'],
      speed: 1.3,
      params: { wind: 1.25, fallSpeed: 1.45, featherSize: 0.9, notches: 1.55, sheen: 1.15, wake: 1.65, down: 0.4 },
    },
    ember: {
      about: 'Glowing golden-amber and crimson firebird plumes descending in a lively shower of warm sparks.',
      colors: ['#ff7d1a', '#b81d18', '#ffe359', '#fff7d4'],
      glow: 1.45,
      params: { density: 1.45, sheen: 1.5, glints: 2.1, down: 1.5, sway: 1.2, featherSize: 1.1 },
    },
    cinder: {
      about: 'Dark charred feathers that shed a steady trail of glowing orange embers and hot ash as they drift downward.',
      colors: ['#2a1512', '#5c1f10', '#ff5a12', '#ffb63a'],
      glow: 2.1,
      params: { density: 0.7, featherSize: 1.5, fallSpeed: 0.75, sway: 1.05, sheen: 0.4, wake: 0.45, down: 2.2, glints: 2.2 },
      parts: { glints: { colors: '#ffb63a' }, down: { colors: '#ff6a18' } },
    },
    lightning: {
      about: 'Blazing white-blue feathers lit by a lightning flash, with crackling sparks and bright charged trails.',
      colors: ['#eaf4ff', '#2f58c8', '#ffffff', '#8fb8ff'],
      glow: 2.0,
      intensity: 1.3,
      brightness: 1.2,
      saturation: 1.35,
      params: { sheen: 2.0, glints: 2.2, wake: 2.0, density: 1.2, sway: 1.35, down: 0.4, notches: 1.1, featherSize: 1.12, fallSpeed: 0.9 },
      parts: { glints: { colors: '#e6f3ff', size: 1.6 }, wake: { colors: '#bfe0ff', size: 1.6 } },
      sounds: { rain: 'thunder' },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
