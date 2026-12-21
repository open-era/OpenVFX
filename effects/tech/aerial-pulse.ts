import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { aerialRod } from '../../shapes/tech-aerial-pulse.ts';

type Param = 'span' | 'tilt' | 'gauge' | 'slots' | 'depth' | 'travel' | 'tail' | 'bead' | 'radius' | 'count';
const duration = 1.55;

function aerialProfile(halfSpan: number, gauge: number, slotCount: number, depth: number): Vec2[] {
  // Sample the stepped telescopic rod, milled grooves and two raised joint collars bottom to top.
  const smooth = (a: number, b: number, x: number): number => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const radiusAt = (along: number): number => {
    const cell = Math.abs(((along * slotCount) % 1) - 0.5);
    const taper = 1 - 0.14 * Math.floor(Math.min(along, 0.999) * 3);
    const slot = 1 - smooth(0.08, 0.19, cell);
    let r = gauge * taper * (1 - depth * slot);
    const collar = Math.abs(((along * 3 + 0.5) % 1) - 0.5) * halfSpan * (2 / 3);
    if (collar <= gauge * 0.36 && along > 0.04 && along < 0.96) r = Math.max(r, 1.18 * gauge * taper);
    return Math.max(0.008, r);
  };
  const n = Math.min(54, Math.max(32, slotCount * 4 + 10));
  const out: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const along = i / n;
    const z = halfSpan * (along * 2 - 1);
    out.push([radiusAt(along), z]);
  }
  return out;
}

function transmit(fx: Fx<Param>, calm: boolean) {
  const { span, tilt, gauge, slots, depth, travel, tail, bead, radius, count } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.solid === 0;
  const dx = Math.sin(tilt), dy = Math.cos(tilt);
  const lift = Math.max(0.28, span * 0.5 * Math.abs(Math.cos(tilt)) + 0.28) * k;
  // Align the 3D lathe pivot with the upright shape in the flat projection, which tilts down 30 degrees.
  const away = (2 - Math.sqrt(3)) * lift;
  const planeZ = -away;
  const point = (s: number, side = 0): Vec2 => {
    const along = span * (s - 0.5);
    return [k * (dx * along + dy * side), lift + k * (dy * along - dx * side)];
  };
  const point3 = (s: number, side = 0, zOff = 0): [number, number, number] => {
    const along = span * (s - 0.5);
    return [k * (dx * along + dy * side), lift + k * (dy * along - dx * side), planeZ + k * zOff];
  };
  const launch = 0.1;
  const arrival = launch + travel;
  const life = arrival + 0.48;
  const hold = keys([0, 0.45], [0.08, 1], [0.72, 1], [0.86, 0.84], [1, 0]);
  const box = span * 0.5 + 0.36;
  const slotCount = Math.round(slots);
  fx.mesh({
    name: 'aerial', dur: life, pos: [0, away, lift], tilt, variation: 0,
    size: u => k * hold(u),
    geometry: { kind: 'lathe', profile: aerialProfile(span * 0.5, gauge, slotCount, depth), segments: slotCount > 7 ? 8 : 12 },
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.72, emissive: soft ? 0.3 : 0.12, fallback: 'none',
  });
  fx.shape(aerialRod, {
    name: 'aerial', facing: 'upright', pos: [0, lift, planeZ], size: box * k, dur: life,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: soft ? hold : 1,
    p: { tilt, halfSpan: span * 0.5 / box, gauge: gauge / box, slots: slotCount, depth, live: hold },
  });
  // The swivel socket and the smaller terminal share the exact endpoints with the transmission.
  const collarPath = (sEnd: number, r: number) => (s: number, u: number): [number, number, number] => {
    const th = s * TAU + u * TAU;
    return point3(sEnd, Math.cos(th) * r, Math.sin(th) * r);
  };
  for (const end of [0, 1]) {
    const cap = (end ? 0.09 : 0.19) + gauge * 0.75;
    fx.shape(disc, {
      name: 'terminals', facing: 'camera', pos: point3(end), dur: life, size: u => k * cap * hold(u),
      color: 'secondary', color2: 'accent', p: { radius: 0.94, hole: -0.1, bloom: 0 },
    });
    fx.ribbon({
      name: 'terminals', dur: life, segments: 16, taper: () => 1,
      path: collarPath(end, cap * 0.92), width: u => k * cap * 0.24 * hold(u),
      color: ['secondary', 'accent', 'secondary'], glow: soft ? 0.45 : 0.12,
      alpha: u => (hold(u) > 0.01 ? 1 : 0),
    });
    if (!end) {
      fx.shape(disc, {
        name: 'terminals', facing: 'camera', pos: point3(0), dur: life, size: u => k * cap * 0.62 * hold(u),
        color: 'primary', color2: 'secondary', p: { radius: 0.9, hole: 0.45, bloom: 0 },
      });
    }
  }

  const packetLife = arrival + 0.28;
  const front = (u: number) => {
    const t = clamp01((u * packetLife - launch) / travel);
    return calm ? 0.84 + 0.16 * ease.smooth(t) : 0.65 * t + 0.35 * ease.smooth(t);
  };
  const atTip = arrival / packetLife;
  const energy = keys([0, 0.12], [0.12, 1], [atTip - 0.11, 0.84], [atTip, 1.25], [atTip + 0.09, 0.7], [1, 0]);
  const pos3 = (u: number) => point3(front(u));
  const phase = fx.rand.range(0, Math.PI * 2);
  for (const sign of [-1, 1]) {
    fx.ribbon({
      name: 'wake', dur: packetLife, segments: 24, color: ['secondary', 'accent', 'primary'],
      width: u => k * bead * 0.33 * energy(u), taper: s => s ** 0.55, glow: 0.65,
      path(s, u) {
        const offset = (1 - s) * Math.min(front(u), tail);
        const lobe = Math.sin(Math.PI * s) * (0.84 + 0.16 * Math.sin(phase + 8 * s));
        const rad = (gauge * 1.18 + bead * 0.36) * lobe * energy(u);
        const th = sign * (s * Math.PI * 2.5) + phase + (sign > 0 ? 0 : Math.PI);
        return point3(front(u) - offset, Math.cos(th) * rad, Math.sin(th) * rad);
      },
    });
  }
  const size = (u: number) => k * bead * energy(u);
  if (soft) {
    fx.shape(glow, {
      name: 'pulse', facing: 'camera', dur: packetLife, pos: pos3, size: u => 2.1 * size(u), color: 'accent', color2: 'primary',
      glow: 1, alpha: u => 0.72 * energy(u),
    });
  }
  fx.shape(disc, {
    name: 'pulse', facing: 'camera', dur: packetLife, pos: pos3, size, color: 'primary', color2: 'core', glow: 0.65,
    p: { radius: 0.77, hole: -0.1, bloom: 0.9 },
  });
  fx.ribbon({
    name: 'pulse', dur: packetLife, segments: 18, color: ['accent', 'core', 'accent'],
    path: (s, u) => {
      const r = 1.2 * bead * energy(u);
      const th = s * TAU + phase;
      return point3(front(u), Math.cos(th) * r, Math.sin(th) * r);
    },
    width: u => 0.42 * size(u), taper: () => 1, glow: 0.8,
  });

  // Mirrored open wavefronts radiate in 3D from the terminal, never from the socket.
  const waveCount = Math.round(count);
  for (let i = 0; i < waveCount; i++) {
    const reach = radius * (1 - 0.14 * i);
    const envelope = keys([0, 0], [0.18, 1], [0.56, 0.72], [0.84, 0.42], [0.94, 0]);
    const arc = keys([0, 0.64], [0.24, 1], [0.65, 1], [0.94, 0]);
    const depthTilt = i === 0 ? 0 : i % 2 ? 0.62 : -0.62;
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'waves', at: arrival + i * 0.075, dur: 0.45 - 0.025 * i, segments: 22,
        color: i % 2 ? ['primary', 'accent', 'primary'] : ['accent', 'primary', 'accent'],
        width: u => k * (0.105 + bead * 0.32) * envelope(u), taper: s => 0.48 + 0.52 * Math.sin(Math.PI * s),
        alpha: keys([0, 1], [0.939, 1], [0.94, 0]),
        glow: 0.45,
        path(s, u) {
          const r = reach * (calm ? 0.68 + 0.1 * u : 0.14 + 0.86 * ease.out(u));
          const angle = (s - 0.5) * 1.82 * arc(u);
          const trans = side * r * Math.cos(angle);
          return point3(1 + r * Math.sin(angle) / span, trans, trans * depthTilt);
        },
      });
    }
  }
  fx.sound('sweep', { at: launch, pitch: 1.35, volume: 0.28 });
  fx.sound('pop', { at: arrival, pitch: 1.85, volume: 0.36 });
}

export default defineEffect({
  id: 'tech.aerial-pulse', title: 'Radio pulse along an aerial', category: 'tech',
  use: 'Centre on a radio aerial when a transmission climbs the rod and broadcasts from its tip.',
  find: {
    en: ['radio pulse travels along aerial', 'antenna signal climbing mast', 'transmit radio waves', 'wireless uplink pulse'],
    zh: ['无线电脉冲沿天线传输', '天线发射信号', '无线电波扩散'],
  },
  events: ['ui.confirm', 'ui.ready'], timing: 'once', duration, center: [0, 2.15], extent: 2.55, extentMax: 3.25,
  kind: 'pathpulse', objects: ['aerial', 'terminals'],
  params: {
    span: { default: 3.1, min: 2.2, max: 3.7, about: 'Distance from swivel socket to transmitter tip.' },
    tilt: { default: 0.42, min: -0.65, max: 1.571, about: 'Clockwise angle of the aerial from upright in radians.' },
    gauge: { default: 0.14, min: 0.085, max: 0.23, about: 'Half-width of the lowest section of the conductor.' },
    slots: { default: 5, min: 3, max: 11, about: 'Number of machined grooves along the aerial.' },
    depth: { default: 0.34, min: 0.14, max: 0.72, about: 'Fraction of the radius cut away at each notch.' },
    travel: { default: 0.69, min: 0.45, max: 0.83, about: 'Time in seconds for the signal to reach the tip.' },
    tail: { default: 0.32, min: 0.15, max: 0.62, about: 'Fraction of the rod spanned by the twin trails.' },
    bead: { default: 0.29, min: 0.19, max: 0.43, about: 'Radius of the travelling light and scale of its cross flare.' },
    radius: { default: 1.08, min: 0.65, max: 1.4, about: 'Reach of the first radio wave from the terminal.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of paired radio waves sent out by the tip.' },
  },
  variants: {
    notchPulse: {
      about: 'A bright amber pulse runs across a horizontal notched rail without a broadcast.',
      colors: ['#ffa430', '#522d60', '#ffed70'], parts: { waves: { off: true }, terminals: { off: true } },
      params: { tilt: 1.571, slots: 8, depth: 0.56, gauge: 0.23, bead: 0.38, span: 3.7, tail: 0.19 },
    },
    distress: {
      about: 'A tall upright aerial sends four wide red waves for an emergency call.',
      colors: ['#ff4456', '#9f275e', '#ffb139'], params: { tilt: 0, radius: 1.38, count: 4, bead: 0.38, tail: 0.57 },
    },
    shortRange: {
      about: 'A compact left-leaning green antenna sends one quick local ping.',
      colors: ['#49f59b', '#1d6592', '#caff5a'], speed: 1.25,
      params: { span: 2.3, tilt: -0.56, count: 1, travel: 0.47, radius: 0.78, slots: 3 },
    },
  },
  build(fx) { transmit(fx, false); },
  reduced(fx) { transmit(fx, true); },
});
