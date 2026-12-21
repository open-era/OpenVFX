import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { ledge } from '../../shapes/energy-ledge.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'pulses' | 'ringSpeed' | 'reach' | 'ringWidth' | 'echoGap' | 'echoDecay' | 'ledges' | 'glints' | 'drips';

/** The most ledges on the wall. A game asks for fewer with `ledges`; the first ones are the best spread. */
const SLOTS = 4;
/** Seconds one whole loop takes. Pings fit it a whole number of times, so the loop closes. */
const LOOP = 2;
/** The golden angle, in radians: ledge n sits this far round from ledge n - 1, so any few are well spread. */
const GOLDEN = 2.399963;
/** The ring's quad is this much wider than the ring reaches, leaving room for its glow. */
const ROOM = 1.18;

const frac = (x: number): number => x - Math.floor(x);

/** Both versions share one builder; `calm` is the reduced-motion one: no echoes behind the ring and no drips. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // One ping every `P` seconds: 1, 2 or 3 pings fill the loop exactly (2 s, 1 s and 2/3 s are whole drawings in the
  // stepped themes).
  const pings = Math.max(1, Math.min(3, Math.round(fx.p.pulses)));
  const P = LOOP / pings;
  const R = fx.p.reach;
  // The ring crosses the wall in `reach / speed` seconds, never longer than most of one ping.
  const Lr = Math.min(0.9 * P, R / fx.p.ringSpeed);
  const S = R * ROOM;
  const decay = fx.p.echoDecay;
  const echo = calm ? 0 : 1;

  // The ring's radius in units after tt (0..1) of its crossing: fast at the mouth, slowing across the wall.
  const spread = (tt: number): number => R * ease.out(clamp01(tt));
  // When the ring has crossed `d` units, in seconds.
  const arrive = (d: number): number => Lr * (1 - Math.sqrt(Math.max(0, 1 - d / R)));
  // The ring's strength over its crossing: bright at the mouth, thinning as it travels, gone as it ends.
  const strength = (tt: number): number => (tt >= 1 ? 0 : tt < 0.7 ? 1 - 0.3 * (tt / 0.7) : 0.7 * (1 - ease.smooth((tt - 0.7) / 0.3)));
  const wide = 0.07 * fx.p.ringWidth;
  const thin = 0.022 * fx.p.ringWidth;

  // Depth lanes in space: the echoes trail the main wavefront back into the scene (z is toward the viewer at 0°),
  // turned a little either side of the upright main hoop so the three wavefronts stand in intersecting planes.
  const ECHO_Z = -1.2;
  const ECHO_YAW = 0.4;

  // A ring leaving the mouth `delay` seconds after the call, at `level` of its strength and `body` of its width.
  const ping = (name: string, delay: number, level: number, body: number, colors: readonly [Role, Role], depth: number, facing: 'upright' | Vec3): void => {
    const tt = (u: number): number => (u * P) / Lr;
    const radius = (u: number): number => spread(tt(u)) / S;
    // A ring opens from nothing over its first 0.05 s, so the loop has no seam where a new ping starts.
    const open = (u: number): number => clamp01((u * P) / 0.05);
    // A flat ring is painted all in its first colour: its two halves would be a pixel each in pixel art.
    // The wavefront stands upright in the world, fixed in the scene, on its own depth lane.
    const common = { name, at: delay, dur: P, size: S, pos: [0, 0, depth] as Vec3, facing,
      color: colors[0], color2: flat && delay > 0 ? colors[0] : colors[1] };
    if (flat) {
      // Flat themes have no see-through paint: the ring thins away to nothing instead of fading.
      // Wide enough that a pixel theme still draws it (a line under about two art pixels is dropped), then it closes
      // up to nothing over the last fifth of its crossing.
      // Fainter echoes close up sooner, as a fainter one fades sooner in a soft theme.
      const shut = 0.4 + 0.4 * level;
      const width = (u: number): number => {
        const t = tt(u);
        return t >= 1 ? 0 : Math.max(0.09, fx.p.ringWidth * body * (0.11 - 0.03 * t)) * open(u) * (t < shut ? 1 : 1 - ease.smooth((t - shut) / (1 - shut)));
      };
      fx.shape(solidRing, { ...common, glow: 0, p: { radius, width } });
    } else {
      const width = (u: number): number => thin + (wide - thin) * (1 - ease.outCubic(clamp01(tt(u)))) * body;
      fx.shape(ring, { ...common, glow: 1, alpha: (u) => Math.min(1, strength(tt(u)) * level * 1.25 * open(u)), p: { radius, width, bloom: 1.1 } });
    }
  };

  // ---- The call: the bat's mouth glows faintly all the time, and at every ping it flares and settles back to that.
  // The glow is never out between pings, so the loop has no seam where it starts again.
  const rest = 0.2;
  const call = (u: number): number => {
    const t = u * P;
    if (t < 0.03) return rest + (1 - rest) * ease.out(t / 0.03);
    const f = 1 - (t - 0.03) / 0.2;
    return f > 0 ? rest + (1 - rest) * f * f : rest;
  };
  // Flat themes have no see-through paint: there the call is a solid dot that swells and settles, not a fading glow.
  fx.shape(flat ? disc : glow, {
    name: 'call', dur: P, pos: [0, 0, 0.25] as Vec3, size: (u) => (flat ? 0.2 + 0.5 * call(u) : 0.3 + 0.4 * call(u)) * (0.7 + 0.3 * fx.p.ringWidth),
    color: 'accent', color2: 'core', glow: 1, alpha: flat ? 1 : call, p: flat ? { radius: 0.9, bloom: 0 } : { power: 1.2 },
  });

  // ---- The ring itself, and the fainter rings that trail it as the wall sends the sound back.
  ping('ring', 0, 1, 1, ['primary', 'core'], 0, 'upright');
  if (echo > 0) {
    ping('echo', fx.p.echoGap, decay, 0.9, ['secondary', 'primary'], ECHO_Z, [ECHO_YAW, 0, 1]);
    ping('echo', fx.p.echoGap * 2, decay * decay, 0.75, ['secondary', 'primary'], ECHO_Z * 2, [-ECHO_YAW, 0, 1]);
  }

  // ---- The ledges: each flares where the ring reaches it, then fades over the echo's life.
  const life = Math.min(0.9 * P, 0.25 + 0.9 * decay);
  const flare = (u: number): number => {
    const t = u * P;
    if (t < 0.05) return ease.out(t / 0.05);
    const r = 1 - (t - 0.05) / (life - 0.05);
    return r > 0 ? r * r : 0;
  };
  const phase = fx.rand.next();
  const count = Math.max(1, Math.min(SLOTS, Math.round(fx.p.ledges)));
  for (let i = 0; i < count; i += 1) {
    const angle = phase * TAU + i * GOLDEN;
    const d = R * (0.45 + 0.5 * frac(i * 0.618034 + phase));
    const x = Math.cos(angle) * d;
    const y = Math.sin(angle) * d;
    // The damp ledge sits on a shell behind the caller: inner ledges lie deeper, outer ones nearer the wavefront plane.
    const z = -0.55 * Math.sqrt(Math.max(0, R * R - d * d));
    const half = (0.32 + 0.22 * frac(i * 0.37 + phase * 3)) * Math.max(0.6, Math.min(1.3, R / 3.2));
    const at = arrive(d);
    // The damp ledge itself: a short bar that lights up and blooms as the ring arrives.
    fx.shape(ledge, {
      name: 'ledges', at, dur: P, pos: [x, y, z] as Vec3, facing: 'upright' as const, size: half * 3, color: 'accent', color2: 'core', glow: 1,
      alpha: flare, p: { len: 0.3, thick: (u) => (flat ? 0.26 : 0.07) * (0.5 + 0.5 * flare(u)) * (0.6 + 0.4 * fx.p.ringWidth) },
    });
    // Glints thrown up from the ledge in space: born in a small 3D cluster at the ledge and fanned out in depth.
    fx.sprites({
      name: 'glints', at, sprite: 'mote', count: fx.p.glints * k, life: [0.2, Math.min(0.5, life)],
      from: { shape: 'box', w: half * 2, h: 0.06, at: [x, y] }, dir: Math.PI / 2, spread: 1.3, speed: [0.3, 1.1], drag: 2.5,
      flight: { from3d: { shape: 'sphere', at: [x, y, z] as Vec3, r: Math.max(0.06, half * 0.5) }, tilt: 0.25 },
      size: [0.05, 0.1], sizeOver: (u) => 1 - u, color: ['accent', 'core', 'accent'], glow: 1,
    });
    // Water drips off the damp ledge and falls under the game's gravity.
    if (!calm && fx.p.drips > 0) {
      fx.sprites({
        name: 'drips', at: at + 0.1, sprite: 'mote', count: fx.p.drips * k, life: [0.3, 0.5],
        from: { shape: 'box', w: half * 1.6, h: 0.04, at: [x, y - 0.05] }, dir: -Math.PI / 2, spread: 0.5, speed: [0.05, 0.4],
        flight: { from3d: { shape: 'sphere', at: [x, y - 0.05, z] as Vec3, r: Math.max(0.04, half * 0.35) }, tilt: 0.12 },
        gravity: 7, size: [0.04, 0.075], color: ['secondary', 'primary'], alpha: 0.9, glow: 0.7,
      });
    }
  }

  fx.sound('sparkle', { volume: 0.4 });
}

export default defineEffect({
  id: 'energy.other-senses',
  title: 'Echo ping',
  category: 'energy',
  kind: 'rings',
  objects: ['ledges'],
  use: 'A bat, a probe or a character senses its surroundings by sound: play it on the one who calls; rings spread across the scene and ledges flare where they strike.',
  find: {
    en: ['echolocation', 'sonar', 'ping', 'echo ping', 'bat sense', 'sound ring', 'radar pulse', 'cave echo', 'scan pulse', 'echo'],
    zh: ['回声定位', '声呐', '蝙蝠', '回声', '声波环', '雷达脉冲', '洞穴'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: LOOP,
  release: 0.6,
  extent: 3.8,
  // At reach 4.5 the ring and the far ledges grow with it.
  extentMax: 5.4,
  params: {
    pulses: { default: 1, min: 1, max: 3, about: 'Calls in every 2 s: 1 is a slow ping, 3 a quick one. Rounded to a whole number.' },
    ringSpeed: { default: 4, min: 2, max: 10, about: 'How fast the ring crosses the wall, in units a second: 2 is a slow crawl, 10 a snap. A quick call cuts it short.' },
    reach: { default: 3.2, min: 1.5, max: 4.5, about: 'How far the ring spreads before it ends, in units.' },
    ringWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the ring and of the ledges it lights: 0.5 is a hairline, 2 a bold band.' },
    echoGap: { default: 0.3, min: 0.15, max: 0.5, about: 'Seconds between the ring and the two fainter echo rings behind it.' },
    echoDecay: { default: 0.55, min: 0.2, max: 1, about: 'How slowly the echoes die away: the echo rings keep this much of the ring, and the ledges glow longer.' },
    ledges: { default: 3, min: 1, max: 4, about: 'Damp ledges on the wall that flare when the ring reaches them. Rounded to a whole number.' },
    glints: { default: 5, min: 2, max: 12, about: 'Glints thrown up from each ledge as the ring strikes it.' },
    drips: { default: 3, min: 0, max: 10, about: 'Drops that fall from each ledge after it flares; 0 for none.' },
  },
  variants: {
    sonar: {
      about: 'A slow green sonar sweep with long fading echoes, for a submarine or a scanner.',
      colors: ['#58ff9a', '#1f9b62', '#d6ffe6'], params: { ringSpeed: 2.6, echoDecay: 0.9, reach: 4, glints: 3, drips: 0, ringWidth: 0.7 },
    },
    frantic: {
      about: 'Three quick calls in a row with short echoes, for a bat in a panic or a fast scan.',
      params: { pulses: 3, ringSpeed: 8, echoDecay: 0.25, reach: 2.6, glints: 3, drips: 1 }, speed: 1.1,
    },
    deepCave: {
      about: 'A wide, cold, dripping cave: a big ring, many ledges and heavy drops.',
      colors: ['#8fd0ff', '#3b5a9a', '#f0fbff'], params: { reach: 4.4, ledges: 4, drips: 8, echoDecay: 0.8, ringWidth: 1.4 },
    },
    echoStreaks: {
      about: 'A sound pulse spreads in thin blue waves as bright horizontal streaks flash and fade in its wake.',
      colors: ['#55caff', '#5776dd', '#a4faff'],
      params: { pulses: 2, reach: 2.8, ringSpeed: 3.2, ringWidth: 0.9, echoGap: 0.18, echoDecay: 0.78, ledges: 4, drips: 0 },
      parts: {
        glints: { off: true }, call: { off: true }, ledges: { size: 1.6, stretch: [1.1, 0.34] },
        ring: { stretch: [1, 0.45] }, echo: { stretch: [1, 0.45] },
      },
    },
    whisper: {
      about: 'A tiny close ping with one ledge and no drips, for a quiet sense at arm\'s length.',
      params: { reach: 1.8, ledges: 1, drips: 0, glints: 2, ringWidth: 0.6 }, volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
