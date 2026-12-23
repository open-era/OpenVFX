import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { featherZip } from '../../shapes/nature-birds.ts';

// Timeline, in seconds. The feather shivers ruffled, the zip runs from ZIP_AT for ZIP_BASE / zipSpeed seconds, the
// shut feather holds and gleams, then it leaves.
const DURATION = 2;
const ZIP_AT = 0.32;
const ZIP_BASE = 0.9;
// How much of the quad's half-size the feather's axis covers, and where its roots start (the shape's own numbers).
const X0 = -0.8;
const X1 = 0.8;
const QUAD = 1.5;

/** The same vane outline the shape draws, so the seam and the glints sit on the barbs. */
function envelope(x: number, fat: number): number {
  const t = Math.min(1, Math.max(0, (x + 0.8) / 1.76));
  return fat * Math.pow(4 * t * (1 - t) + 1e-3, 0.6) * (1 - 0.2 * t);
}

export default defineEffect({
  id: 'nature.birds',
  title: 'Feather zip',
  category: 'nature',
  kind: 'pathpulse',
  objects: ['feather'],
  use: 'A feather, wing or bird-themed item restores itself, equips or becomes ready: play it where the feather sits and the hooks of its vane catch shut from base to tip.',
  find: {
    en: ['feather', 'preen', 'zipper', 'feather zip', 'bird', 'wing repair', 'hooks', 'barbs', 'plume', 'restore'],
    zh: ['羽毛', '梳羽', '拉链', '鸟', '翅膀修复', '羽枝', '整理羽毛'],
  },
  events: ['pickup.item', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.7,
  source: 'birds/zipper-preen',
  params: {
    hooks: { default: 16, min: 8, max: 24, about: 'How many barbs hook shut along the shaft; each one catches with a glint.' },
    zipSpeed: { default: 1, min: 0.6, max: 2.5, about: 'How fast the seam climbs from base to tip; 2 is twice as fast and leaves a longer hold.' },
    ruffle: { default: 0.8, min: 0.3, max: 1, about: 'How messy the barbs are before they hook: 1 flings them every way.' },
    featherSize: { default: 1, min: 0.7, max: 1.4, about: 'Overall size of the feather; 1.4 is about 40% longer.' },
    fatness: { default: 1, min: 0.6, max: 1.4, about: 'Width of the vane; 1.4 is a broad plume, 0.6 a slim quill.' },
    sweep: { default: 48, min: 30, max: 70, about: 'Angle the shut barbs make with the shaft, in degrees: low is long and swept, high is stubby.' },
    tilt: { default: 55, min: 15, max: 100, about: 'Angle of the shaft above horizontal, in degrees.' },
    glints: { default: 1, min: 0, max: 2, about: 'Size and number of the bright flecks where hooks catch; 0 for none.' },
    fluff: { default: 8, min: 0, max: 18, about: 'How many loose downy bits drift off before the feather settles; 0 for none.' },
  },
  variants: {
    morningDew: {
      about: 'Pale blue beads sparkle along a broad teal feather like dew in the morning light.',
      colors: ['#146568', '#11244a', '#6bd8ee'],
      params: { hooks: 22, fatness: 1.3, tilt: 32, ruffle: 0.3, zipSpeed: 1.4, glints: 1.25, fluff: 18 },
      parts: {
        seam: { off: true },
        hooks: { colors: ['#edffff', '#8deaff'], size: 1, delay: 0.4, blend: 'add' },
        fluff: { colors: ['#b0f5ff', '#ffffff', '#85d3ff'], size: 2.2, delay: 0.25, blend: 'add' },
        flare: { size: 0.5 },
      },
    },
    owl: {
      about: 'A broad, soft, slow-settling brown feather with many fine barbs, for night birds and quiet magic.',
      colors: ['#c4a574', '#6a5033', '#f1dcae'],
      params: { fatness: 1.3, hooks: 22, zipSpeed: 0.7, ruffle: 1, fluff: 14, glints: 0.6 },
    },
    hummingbird: {
      about: 'A small, quick, jewel-bright feather that snaps shut in a blink, for fast pickups.',
      colors: ['#17e6a6', '#2a6bff', '#ffe14a'],
      params: { featherSize: 0.75, zipSpeed: 2.3, hooks: 10, glints: 1.7, fluff: 3 },
    },
    peacock: {
      about: 'A huge ornate plume with a wide vane and a slow, grand zip, for a rare or boss-tier reward.',
      colors: ['#13c9b8', '#2447d8', '#ffd24a'],
      params: { featherSize: 1.35, fatness: 1.35, hooks: 24, zipSpeed: 0.8, tilt: 70, glints: 1.6 },
      scale: 1.1,
    },
    ember: {
      about: 'A burning feather that sheds a lot of glowing down as it zips, for fire birds and rebirth.',
      colors: ['#ff8a1c', '#c4161c', '#ffd75e'],
      params: { fluff: 18, ruffle: 1, sweep: 40, glints: 1.3 },
      parts: { fluff: { blend: 'add' } },
    },
    quill: {
      about: 'A slim, stiff dark quill with few barbs and no loose down, for scribes and sharp tools.',
      colors: ['#3c4260', '#171b30', '#9aa8ff'],
      params: { fatness: 0.65, hooks: 9, sweep: 34, fluff: 0, ruffle: 0.5, tilt: 40 },
    },
    wetSheen: {
      about: 'A sleek deep teal feather whose barbs smooth shut under a bright wet gloss, with no loose down.',
      colors: ['#0d5668', '#051725', '#d8ffff'],
      params: { hooks: 24, zipSpeed: 1.25, ruffle: 0.3, featherSize: 1.08, fatness: 1.22, sweep: 38, tilt: 48, glints: 1.8, fluff: 0 },
      parts: {
        seam: { colors: ['#d8ffff', '#ffffff', '#93e9ff'], size: 0.8 },
        hooks: { colors: ['#ffffff', '#b8f8ff'], size: 1, blend: 'add' },
        flare: { colors: ['#ffffff', '#c2f7ff'], size: 1.2, blend: 'add' },
      },
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    const size = QUAD * fx.p.featherSize;
    const tilt = (fx.p.tilt * Math.PI) / 180;
    const sweep = (fx.p.sweep * Math.PI) / 180;
    const fat = 0.3 * fx.p.fatness;
    // Art pixels are too coarse for many fine barbs: a flat blocky style gets fewer, wider ones.
    const hooks = Math.round(pixel ? Math.min(fx.p.hooks, 10) : fx.p.hooks);
    const zipLen = ZIP_BASE / fx.p.zipSpeed;
    const salt = fx.rand.next();
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    // Where a point of the feather's own frame (along the shaft x, across it y, both in quad units) lands.
    const place = (x: number, y: number): [number, number] => [(x * cosT - y * sinT) * size, (x * sinT + y * cosT) * size];

    // The zip front over the whole play: waits, then climbs from before the base to past the tip.
    const frontAt = (age: number): number => -0.12 + 1.38 * ease.smooth(Math.min(1, Math.max(0, (age - ZIP_AT) / zipLen)));
    const zipCurve = (u: number): number => frontAt(u * DURATION);
    // The feather itself: it eases in, and leaves by fading (soft styles) or shrinking (flat ones, which have no fades).
    const leave = DURATION - 0.3;
    const life = flat
      ? keys([0, 0.78], [0.06, 1.04], [0.12, 1], [leave / DURATION, 1], [(leave + 0.17) / DURATION, 0.35], [(leave + 0.18) / DURATION, 0])
      : keys([0, 0.9], [0.08, 1], [1, 1.04]);
    // Subtle 3D arch along the feather spine (zero effect in 2D projections).
    const spineZ = (x: number): number => 0.14 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x + 0.95) / 1.9)));
    fx.shape(featherZip, {
      name: 'feather', pos: [0, 0, 0], facing: 'upright', size: (u) => size * life(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.9,
      alpha: flat ? 1 : fade(0.05, 0.14),
      p: { hooks, zip: zipCurve, ruffle: fx.p.ruffle, fat, sweep, tilt, asym: 0.22, salt },
    });
    // Raised 3D rachis/shaft bowing gently out of the upright vane plane.
    fx.ribbon({
      name: 'feather', segments: 16,
      path: (s, u) => {
        const x = -0.96 + s * 1.88;
        const [px, py] = place(x * life(u), 0);
        return [px, py, spineZ(x) * size * life(u)];
      },
      width: (u) => 0.08 * size * life(u),
      taper: (s) => 1 - 0.65 * s,
      color: ['secondary', 'primary', 'accent'], glow: 0.75,
      alpha: flat ? 1 : fade(0.05, 0.14),
    });

    // The seam: a bright 3D chevron cradling the arched feather as hooks catch from base to tip.
    const apex = (u: number): number => frontAt(ZIP_AT + u * zipLen) - 0.07;
    fx.ribbon({
      name: 'seam', at: ZIP_AT, dur: zipLen, segments: 12,
      path: (s, u) => {
        const t = Math.min(1, Math.max(0, apex(u)));
        const xr = X0 + t * (X1 - X0);
        const l0 = envelope(xr, fat) / Math.sin(sweep);
        const len = envelope(xr + l0 * Math.cos(sweep), fat) / Math.sin(sweep);
        const k = (s - 0.5) * 2;
        const lx = xr + Math.abs(k) * len * Math.cos(sweep);
        const ly = k * len * Math.sin(sweep) * (k > 0 ? 1.22 : 0.78);
        const [px, py] = place(lx, ly);
        return [px, py, (spineZ(lx) + 0.06 - 0.12 * Math.abs(k)) * size];
      },
      width: keys([0, 0.02], [0.08, 0.15], [0.82, 0.13], [1, 0]),
      taper: (s) => 0.35 + 0.65 * (1 - Math.abs(s - 0.5) * 2),
      color: ['accent', 'core', 'accent'], glow: 1,
      alpha: soft ? keys([0, 0.9], [0.9, 0.9], [1, 0.3]) : 1,
    });

    // Hooks catching: a few bright flecks bursting in 3D from the shaft where the front passes.
    const groups = Math.max(3, Math.round(hooks / 3));
    const fleck = fx.p.glints;
    const flecks = 2.4 * fleck * fx.intensity * (pixel ? 0.7 : 1);
    for (let g = 0; g < groups; g++) {
      const t = (g + 0.6) / groups;
      const at = ZIP_AT + inverseSmooth(t + 0.08) * zipLen;
      const lx = X0 + t * (X1 - X0);
      const [px, py] = place(lx, 0);
      const lz = spineZ(lx) * size;
      const colour: Role[] = ['core', 'accent', 'core', 'primary'];
      fx.sprites({
        name: 'hooks', sprite: 'spark', at, count: flecks, life: [0.22, 0.4], from: { shape: 'disc', r: 0.1, at: [px, py] },
        depthOffset: (p) => lz + (p.r[3] - 0.5) * 0.65,
        speed: [0.8, 2.2], drag: 4, gravity: -0.4,
        size: [0.05 * Math.max(0.5, fleck), 0.1 * Math.max(0.5, fleck)],
        sizeOver: flat ? keys([0, 1], [0.7, 0.6], [0.71, 0]) : bump(0.2),
        color: colour, glow: 1, alphaOver: flat ? fade(0, 0) : fade(0.05, 0.5),
      });
    }

    // Loose down: tiny downy bits drifting off in a 3D volume around the ruffled barbs.
    const [bx, by] = place(X0, 0);
    const [tx, ty] = place(X1, 0);
    fx.sprites({
      name: 'fluff', sprite: 'mote', at: 0.02, emit: ZIP_AT + zipLen * 0.7, count: fx.p.fluff * fx.intensity * (pixel ? 0.7 : 1),
      life: [0.7, 1.25], from: { shape: 'line', from: [bx, by], to: [tx, ty] }, dir: tilt + Math.PI / 2, spread: 3.2,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * (0.4 + 0.6 * p.u),
      speed: [0.25, 0.9], drag: 1.5, gravity: 0.25, wobble: { amp: 0.25, freq: 3 },
      size: [0.04, 0.08], sizeOver: flat ? keys([0, 0.7], [0.3, 1], [0.7, 0.7], [0.701, 0]) : keys([0, 0.6], [0.3, 1], [1, 0.5]),
      color: ['primary', 'accent', 'secondary'], glow: 0.5, alphaOver: flat ? fade(0, 0) : fade(0.1, 0.5),
    });

    // The finish: a 3D flare at the tip when the last hook catches.
    const [tipX, tipY] = place(0.8, 0);
    const tipZ = spineZ(0.8) * size;
    const done = ZIP_AT + zipLen * 0.96;
    fx.sprites({
      name: 'flare', sprite: 'flare', at: done, count: 3 * fx.intensity, life: [0.35, 0.55], from: { shape: 'disc', r: 0.08, at: [tipX, tipY] },
      depthOffset: (p) => tipZ + (p.r[3] - 0.5) * 0.36,
      speed: [0.2, 0.9], drag: 3, size: [0.18, 0.3], sizeOver: flat ? keys([0, 0.6], [0.2, 1], [0.7, 0.5], [0.71, 0]) : bump(0.25),
      color: ['core', 'accent'], glow: 1, alphaOver: flat ? fade(0, 0) : fade(0.05, 0.6),
    });

    fx.sound('sweep', { at: ZIP_AT, volume: 0.45 });
    fx.sound('sparkle', { at: done, volume: 0.7 });
  },
});

/** The time (0 to 1 through the zip) at which the smooth ramp reaches a front position, so a fleck fires as the front arrives. */
function inverseSmooth(front: number): number {
  const v = Math.min(1, Math.max(0, (front + 0.12) / 1.38));
  // Solve smoothstep(x) = v by a few Newton steps from the linear guess.
  let x = v;
  for (let i = 0; i < 6; i++) {
    const f = x * x * (3 - 2 * x) - v;
    const d = Math.max(1e-3, 6 * x * (1 - x));
    x = Math.min(1, Math.max(0, x - f / d));
  }
  return x;
}
