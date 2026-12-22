import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { nestShadow, stormPool } from '../../shapes/woven-nest.ts';

type Controls = 'shadowSize' | 'reach' | 'stretch' | 'twigs' | 'spikes' | 'jag' | 'twigWidth' | 'nestSize' | 'lift' | 'boltWidth' | 'sparks';
const duration = 1.4;
/** tan(15°): the away offset that keeps ground meshes standing at their true height in the flat 2D projection. */
const TAN15 = 0.2679491924311227;

// 3D-first: a woven twig nest sits on a short stump above the floor. Lightning strikes it from upper left and
// throws its sharp, jagged twig shadow across a pool of storm light on the ground, sliding and stretching with each
// stroke. The nest is a solid lathe bowl with twig ribbons coiled round it in depth; the bolt is a jagged spatial
// ribbon; sparks fly off the strike in a 3D spray. The 2D view is the projection of that same scene.
function run(fx: Fx<Controls>, calm: boolean) {
  const { shadowSize, reach, stretch, twigs, spikes, jag, twigWidth, nestSize, lift, boltWidth, sparks } =
    fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const ns = nestSize * k;
  const sh = shadowSize * k;
  const lf = lift * k;
  const tw = twigWidth * 2.4 * ns;
  // The calm build is already lit at t = 0 (no flash-in) and only settles away at the end.
  const powerCurve = calm
    ? keys([0, 0.95], [0.22, 1], [0.64, 0.95], [0.80, 0.78], [0.90, 0.3], [0.96, 0], [1, 0])
    : keys([0, 0], [0.03, 0.55], [0.10, 1], [0.18, 0.14], [0.21, 0.7], [0.29, 1], [0.37, 0.16],
      [0.41, 0.55], [0.47, 0.1], [0.55, 0.02], [0.62, 0], [1, 0]);
  const power = (u: number) => powerCurve(clamp01(u));
  const open = calm
    ? (u: number) => ease.in(clamp01((0.86 - u) / 0.30))
    : (u: number) => ease.out(clamp01(u / 0.10)) * ease.in(clamp01((0.88 - u) / 0.22));
  const flash = (u: number) => Math.max(0, (power(u) - 0.28) / 0.72);
  const swing = (u: number) => (calm ? 1 : 0.35 + 0.65 * power(u));

  // Nest base height, ground 'away' offset and the nest's centre in spatial view axes [right, height, depth].
  const bowl: readonly (readonly [number, number])[] = [
    [0.22, 0], [0.55, 0.05], [0.82, 0.16], [0.98, 0.36], [1.0, 0.5], [0.9, 0.62], [0.62, 0.7], [0.36, 0.72],
  ];
  const bowlRadiusAt = (z: number): number => {
    const zz = Math.min(0.71, Math.max(0.01, z));
    for (let i = 1; i < bowl.length; i += 1) {
      const p0 = bowl[i - 1] as readonly [number, number];
      const p1 = bowl[i] as readonly [number, number];
      if (zz <= p1[1]) return p0[0] + (p1[0] - p0[0]) * (zz - p0[1]) / Math.max(1e-4, p1[1] - p0[1]);
    }
    return 0.36;
  };
  const hb = lf - 0.36 * ns;
  const away = hb * TAN15;
  const nestC: Vec3 = [0, lf, -away];
  const shrink = (p: Vec3, u: number): Vec3 => {
    const o = open(u);
    return [nestC[0] + (p[0] - nestC[0]) * o, nestC[1] + (p[1] - nestC[1]) * o, nestC[2] + (p[2] - nestC[2]) * o];
  };

  // ---- The storm light on the ground and the sharp woven shadow it throws.
  const slide = (u: number) => reach * k * swing(u);
  const shadowPos = (u: number): [number, number] => [0.12 + slide(u) * 0.62, -0.28 - slide(u) * 0.30];
  const poolPos: [number, number] = [0.22 + reach * k * 0.22, -0.32 - reach * k * 0.10];
  const poolK = (calm ? 0.72 : 1) * (1.18 + 0.55 * (stretch - 1));
  fx.shape(stormPool, {
    name: 'lightPool', space: 'ground', pos: poolPos, size: (u) => sh * poolK * open(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45,
    p: { radius: 0.82, power: (u) => power(u) },
  });
  fx.shape(nestShadow, {
    name: 'shadow', space: 'ground', pos: shadowPos,
    size: [(u) => sh * open(u), (u) => sh * stretch * open(u)],
    rot: (u) => 0.08 + 0.10 * swing(u),
    color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary', glow: 0,
    p: {
      rim: 0.62, jag, hollow: 0.34,
      spikes: Math.round(spikes), cross: Math.round(twigs),
      twig: twigWidth, twist: 1,
      shear: (u) => 0.08 + 0.12 * swing(u),
      power: (u) => power(u),
    },
  });
  // ---- The nest: a turned bowl on a short stump, with twig ribbons coiled round it in depth.
  const bowlGeo = { kind: 'lathe' as const, segments: 14, profile: bowl };
  const stumpGeo = {
    kind: 'lathe' as const, segments: 12,
    profile: [[0.24, 0], [0.21, 0.22], [0.18, 0.5], [0.22, 0.74], [0.17, 0.9], [0.12, 1]] as const,
  };
  fx.mesh({
    name: 'perch', geometry: stumpGeo, size: (u) => hb * 0.98 * open(u), pos: [0, away, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.28, emissive: 0.012, fallback: 'none',
  });
  fx.mesh({
    name: 'nest', geometry: bowlGeo, size: (u) => ns * open(u), pos: [0, away, hb],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.24, emissive: 0.012, fallback: 'none',
  });
  const wob = ns * (0.04 + jag * 0.14);
  const hoop = (dy: number, ph: number, wy: number, sprig: number, out: number, outLift: number) =>
    (s: number, u: number): Vec3 => {
      const rimZ = (th: number) => Math.min(0.7, Math.max(0.02, dy + wy * Math.sin(2 * th + ph * 1.3) + 0.36));
      if (sprig > 0 && s < 0.14) {
        const t = s / 0.14;
        const th = ph;
        const rSurf = bowlRadiusAt(rimZ(th)) + 0.055;
        const rOut = rSurf + out * (1 - t);
        const yRel = rimZ(th) - 0.36 + (rOut - rSurf) * outLift;
        return shrink([nestC[0] + rOut * ns * Math.cos(th), nestC[1] + yRel * ns, nestC[2] + rOut * ns * Math.sin(th)], u);
      }
      const w = sprig > 0 ? (s - 0.14) / 0.86 : s;
      const th = ph + w * Math.PI * 2;
      const zLocal = rimZ(th);
      const rLocal = bowlRadiusAt(zLocal) + 0.055 + 0.02 * Math.sin(3 * th + ph);
      return shrink([nestC[0] + rLocal * ns * Math.cos(th), nestC[1] + (zLocal - 0.36) * ns, nestC[2] + rLocal * ns * Math.sin(th)], u);
    };
  const hoopDefs = [
    [0.24, 0.5, 0.07, 1, 0.5, 0.9],
    [0.04, 2.2, 0.08, 1, 0.42, -0.6],
    [-0.16, 4.1, 0.06, 0, 0, 0],
  ] as const;
  for (const [dy, ph, wy, sprig, out, outLift] of hoopDefs) {
    fx.ribbon({
      name: 'twigs', path: hoop(dy, ph, wy, sprig, out, outLift),
      width: (u) => tw * 1.6 * open(u), alpha: (u) => (open(u) > 0 ? 1 : 0),
      taper: (s) => (sprig > 0 && s < 0.14 ? 0.45 + 0.55 * (s / 0.14) : 1),
      color: ['secondary', 'primary', 'accent'], glow: 0.14, segments: 24,
    });
  }
  const arc = (tilt: number, phase: number) => (s: number, u: number): Vec3 => {
    const a = (s - 0.5) * 2.4;
    const sa = Math.sin(a);
    const xl = 0.95 * ns * sa;
    const yRel = ns * (0.40 - 0.40 * sa * sa) + wob * 0.35 * Math.sin(s * 12.566 + phase);
    return shrink([nestC[0] + xl * Math.cos(tilt), nestC[1] + yRel, nestC[2] + xl * Math.sin(tilt)], u);
  };
  for (const [tilt, phase] of [[0.55, 0.7], [1.25, 2.9]] as const) {
    fx.ribbon({
      name: 'twigs', path: arc(tilt, phase),
      width: (u) => tw * 1.4 * open(u), alpha: (u) => (open(u) > 0 ? 1 : 0),
      taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
      color: ['accent', 'primary', 'secondary'], glow: 0.16, segments: 16,
    });
  }
  // ---- The lightning bolt: a jagged spatial ribbon from upper left down to the nest rim.
  const strike: Vec3 = [-0.03, lf + 0.26 * ns, -away + 0.04];
  const apex: Vec3 = [-0.56 - 0.24 * fx.rand.next(), lf + 1.68, 0.26];
  const jagLine = (a: Vec3, b: Vec3, steps: number, amp: number): Vec3[] => {
    const pts: Vec3[] = [a];
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const side = i % 2 === 0 ? 1 : -1;
      const widen = 0.45 + 0.55 * Math.sin(Math.PI * t);
      const offX = side * (0.09 + 0.17 * fx.rand.next()) * amp * widen;
      const offZ = (fx.rand.next() - 0.5) * 0.22;
      pts.push([a[0] + (b[0] - a[0]) * t + offX, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + offZ]);
    }
    pts.push(b);
    return pts;
  };
  const along = (pts: Vec3[], s: number): Vec3 => {
    const f = clamp01(s) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const t = f - i;
    const p0 = pts[i] as Vec3;
    const p1 = pts[i + 1] as Vec3;
    return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t];
  };
  const mainPts = jagLine(apex, strike, 6, 1);
  const forkStart = along(mainPts, 0.34);
  const forkTip: Vec3 = [forkStart[0] + 0.5, forkStart[1] - 0.55, forkStart[2] + 0.12];
  const forkPts = jagLine(forkStart, forkTip, 3, 0.6);
  const head = calm ? keys([0, 1], [1, 1]) : keys([0, 0], [0.03, 1], [1, 1]);
  const boltAlpha = (u: number) => (open(u) > 0 && flash(u) > 0 ? 1 : 0);
  const boltPath = (pts: Vec3[]) => (s: number, u: number): Vec3 => shrink(along(pts, s), u);
  fx.ribbon({
    name: 'bolt', path: boltPath(mainPts), head, alpha: boltAlpha,
    width: (u) => boltWidth * k * 1.15 * flash(u) * open(u), taper: (s) => 0.5 + 0.5 * s,
    color: ['primary', 'accent', 'core'], glow: 1, segments: 20,
  });
  fx.ribbon({
    name: 'bolt', path: boltPath(forkPts), head, alpha: boltAlpha,
    width: (u) => boltWidth * k * 0.75 * flash(u) * open(u), taper: (s) => 0.45 + 0.55 * s,
    color: ['primary', 'accent', 'core'], glow: 1, segments: 10,
  });
  fx.shape(disc, {
    name: 'bolt', pos: [strike[0], strike[1], strike[2] + 0.06],
    size: (u) => 0.26 * k * flash(u) * (0.7 + 0.3 * power(u)) * open(u),
    rot: 0, color: 'core', color2: 'accent', glow: 1, p: { radius: 0.6, hole: -0.25, bloom: 0.45 },
  });
  // ---- Sparks and the point light of the strike.
  fx.sprites({
    name: 'sparks', sprite: 'spark', count: Math.round(sparks * fx.intensity), at: 0.03, emit: calm ? 0.09 : 0.24,
    life: [0.22, 0.52],
    from: { shape: 'disc', r: 0.12, at: [strike[0], strike[1]] },
    flight: { from3d: { shape: 'sphere', at: [strike[0], strike[1], strike[2] + 0.05], r: 0.16 }, dragZ: 1.4 },
    speed: [1.6, 4.2], drag: 2.2, gravity: 7, size: [0.034, 0.075], aspect: [2, 3.4],
    rot: 'velocity', velocityStretch: 0.35,
    color: ['core', 'accent', 'primary'], alphaOver: fall(0.3), glow: 1,
  });
  fx.light({
    name: 'lightPool', color: 'core', radius: 4.0 * k,
    intensity: (u) => (0.03 + 0.55 * power(u)) * open(u) * (0.75 + 0.25 * k),
    pos: [0, lf + 0.5, 0.2],
  });
  fx.feel({ at: 0.04, shake: calm ? 0.04 : 0.16, zoom: calm ? 0 : 0.03 });
  fx.sound('zap', { at: 0.02, pitch: fx.rand.range(0.9, 1.12), volume: calm ? 0.28 : 0.4 });
  fx.sound('thunder', { at: 0.42, pitch: fx.rand.range(0.85, 1.08), volume: calm ? 0.4 : 0.52 });
}

export default defineEffect({
  id: 'shadow.woven-nest-lightning',
  title: 'Woven nest lightning shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['nest', 'twigs', 'perch'],
  use: 'Place on a nest resting above open ground to show lightning flashing behind it and casting the sharp woven twig shadow across the floor.',
  find: {
    en: ['lightning casts sharp nest shadows', 'lightning nest shadow', 'woven twig nest shadow', 'sharp nest silhouette strike', 'storm flash nest shadow'],
    zh: ['闪电投下鸟巢剪影', '闪电照出编织鸟巢影子', '鸟巢尖影', '雷雨中的鸟巢阴影'],
  },
  events: ['weather.thunder', 'strike.lightning'],
  timing: 'once',
  duration,
  extent: 2.85,
  extentMax: 4.0,
  center: [0.44, 0.13],
  elemental: true,
  params: {
    shadowSize: { default: 1.8, min: 1.3, max: 2.25, about: 'Half-size of the woven shadow on the ground in units.' },
    reach: { default: 0.75, min: 0.2, max: 1.15, about: 'How far the light slides the shadow across the ground.' },
    stretch: { default: 1.12, min: 0.85, max: 1.42, about: 'Elongation of the shadow away from the nest.' },
    twigs: { default: 7, min: 4, max: 11, about: 'Radial twigs woven through the shadow ring.' },
    spikes: { default: 9, min: 5, max: 14, about: 'Jagged twig ends jutting from the shadow rim.' },
    jag: { default: 0.24, min: 0.08, max: 0.38, about: 'Jaggedness of the twig silhouette and the nest coil wobble.' },
    twigWidth: { default: 0.065, min: 0.045, max: 0.1, about: 'Thickness of the woven twigs in the shadow and nest.' },
    nestSize: { default: 0.62, min: 0.46, max: 0.78, about: 'Radius of the woven nest above the shadow.' },
    lift: { default: 1.15, min: 0.85, max: 1.5, about: 'Height of the nest and the strike above the ground.' },
    boltWidth: { default: 0.16, min: 0.09, max: 0.26, about: 'Width of the lightning bolt channel.' },
    sparks: { default: 16, min: 4, max: 34, about: 'Hot sparks thrown off the strike.' },
  },
  variants: {
    overhead: {
      about: 'An overhead strike tucks a tight, pale shadow almost directly under the nest.',
      colors: ['#eaf4ff', '#5d7fb5', '#b6dcff'],
      params: { reach: 0.2, stretch: 0.85, shadowSize: 1.5, nestSize: 0.5, lift: 1.35, sparks: 8, boltWidth: 0.1 },
    },
    raking: {
      about: 'A low amber strike throws a long, raking shadow far across the ground.',
      colors: ['#ffd28a', '#b85a2b', '#fff0c6'],
      params: { reach: 1.15, stretch: 1.42, shadowSize: 2.05, lift: 1.5, jag: 0.34, nestSize: 0.66, twigWidth: 0.085, sparks: 26 },
    },
    thicket: {
      about: 'A dense, big-twigged nest casts a rugged shadow full of jagged twig ends.',
      colors: ['#d6ffbc', '#2f6b3d', '#f0ffe2'],
      params: { twigs: 11, spikes: 14, jag: 0.38, twigWidth: 0.1, nestSize: 0.72, shadowSize: 2.1, sparks: 20 },
    },
    calm: {
      about: 'A single steady flash lights the nest in a slow, quiet glow with almost no sparks.',
      speed: 0.8,
      params: { sparks: 4, boltWidth: 0.09, reach: 0.45, shadowSize: 1.6, jag: 0.14 },
    },
    violetStorm: {
      about: 'A violet storm flash drives a thick bolt and a wide, ragged shadow across the floor.',
      colors: ['#c9a6ff', '#3e2f8c', '#ffd6f6'],
      params: { boltWidth: 0.21, shadowSize: 2.25, reach: 0.95, stretch: 1.3, jag: 0.32, twigs: 10, spikes: 12, sparks: 34 },
      glow: 1.25,
    },
  },
  build(fx) { run(fx, false); },
  reduced(fx) { run(fx, true); },
});
