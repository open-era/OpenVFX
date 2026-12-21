import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Fx, Role } from '../../core/index.ts';
import { tarmacScuffs, tarmacSlab } from '../../shapes/confetti-skid.ts';

type Knob = 'count' | 'slab' | 'reach' | 'size' | 'friction' | 'scatter' | 'spin' | 'scuffs' | 'dust' | 'hops';
const duration = 2.2;
const TAU = Math.PI * 2;
const PAINTS: readonly (readonly [Role, number])[] = [
  ['primary', 0.25], ['accent', 0.31], ['secondary', 0.22], ['core', 0.22],
];

function skid(fx: Fx<Knob>, quiet: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const W = Math.max(0.4, p.slab * k);
  const H = W * 0.58;
  const reach = p.reach * k * (quiet ? 0.62 : 1);
  const friction = p.friction * (quiet ? 1.3 : 1);
  const scatter = p.scatter * k;
  const size = p.size * k;
  // Flat themes enlarge marks under 0.8 units; shrink them here so the piece size stays honest everywhere.
  const chip = size / Math.max(1, fx.look.chunk);
  const scat = Math.min(scatter, H * 0.92 - chip * 1.16);
  const spin = p.spin * (quiet ? 0.3 : 1);
  const count = Math.max(6, Math.round(p.count * fx.intensity * (quiet ? 0.6 : 1)));
  // Start band on the left of the patch, short enough that the longest skid still ends on the tarmac.
  const band = Math.min(reach * 0.72, Math.max(0.18, 1.72 * W - reach));
  const left = -0.84 * W;
  const midX = left + band * 0.5;
  const seed = fx.rand.range(0.5, 7.5);
  const box: readonly [Curve, Curve] = [W, H];
  const ground = { name: 'tarmac', space: 'ground', size: box, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.02 } as const;

  // The tarmac band: the thing the pieces skid over. Fades in quickly and clears before the end.
  fx.shape(tarmacSlab, { ...ground, alpha: keys([0, 0], [0.05, 1], [0.74, 1], [0.9, 0]), p: { grit: 1 } });

  // Chalky scrape scuffs dragged over the grit under the sliding pieces.
  if (p.scuffs > 0) {
    fx.shape(tarmacScuffs, {
      name: 'scuffs', space: 'ground', size: box, color: 'primary', color2: 'accent', color3: 'core', glow: 0.04,
      alpha: keys([0, 0], [0.09, 1], [0.56, 1], [0.84, 0]),
      p: { lanes: Math.max(2, Math.round(6 * p.scuffs)), front: keys([0, 0], [0.07, 0.05], [0.55, 0.92], [0.78, 1]), seed },
    });
  }

  // Loose paper pieces lying on the floor, scattered through the depth of the patch and braking on the grit.
  for (const [role, share] of PAINTS) {
    fx.field({
      name: 'confetti', space: 'ground', flat: true, sprite: 'shard',
      count: Math.max(3, Math.round(count * share)), emit: 0.08,
      from3d: { shape: 'box', at: [midX, 0, 0.026], w: band, h: 2 * scat, d: 0.028 },
      dir: 0, spread: 0.5,
      speed: [0.16 * reach * friction, reach * friction], drag: friction,
      life: [1.5, 1.95],
      size: [chip * 0.62, chip * 1.16], aspect: [1.0, 2.25],
      rot: [0, TAU], spin: [-1.55 * spin, 1.55 * spin],
      sizeOver: u => ease.out(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - 0.85) / 0.15))),
      alphaOver: u => 1 - ease.smooth(clamp01((u - 0.8) / 0.2)),
      color: role, glow: 0.07,
    });
  }

  // Paper dust and grit flicked up off the tarmac in the wake of the skid.
  if (p.dust > 0) {
    const grit = Math.max(0.02, chip * 0.85);
    fx.field({
      name: 'dust', sprite: 'puff', count: Math.max(3, Math.round(30 * p.dust * fx.intensity * (quiet ? 0.6 : 1))),
      emit: 0.16,
      from3d: { shape: 'box', at: [midX, 0.06, 0], w: band, h: 0.08, d: 2 * scat },
      dir: 0.3, spread: 0.7,
      speed: [0.4 * reach, 0.95 * reach], drag: 2.4, gravity: 2.4,
      life: [0.45, 0.82],
      size: [grit * 0.8, grit * 1.55],
      sizeOver: u => ease.out(clamp01(u / 0.16)) * (1 - ease.smooth(clamp01((u - 0.28) / 0.72))),
      alphaOver: u => 0.7 * ease.out(clamp01(u / 0.08)) * (1 - ease.smooth(clamp01((u - 0.24) / 0.76))),
      color: ['primary', 'accent', 'core'], glow: 0.06,
    });
  }

  // A few pieces flipped up into the air; they arc, tumble and come back down under gravity.
  if (p.hops > 0) {
    const hopDrag = Math.max(0.6, friction * 0.42);
    const hopCount = Math.max(2, Math.round(count * 0.26 * p.hops * (quiet ? 0.5 : 1)));
    const lift = quiet ? 0.6 : 1;
    for (const [role, share] of [['accent', 0.5], ['primary', 0.5]] as const) {
      fx.field({
        name: 'flips', sprite: 'shard',
        count: Math.max(1, Math.round(hopCount * share)), emit: 0.16,
        from3d: { shape: 'box', at: [midX, 0.14, 0], w: band, h: 0.16, d: 2 * scat },
        dir: 0.52, spread: 0.55,
        speed: [0.5 * reach * hopDrag * lift, reach * hopDrag * lift], drag: hopDrag, gravity: 5.6,
        life: [0.55, 0.95],
        size: [chip * 0.62, chip * 1.12], aspect: [1.0, 2.2], rot: [0, TAU], spin: [-7 * lift, 7 * lift],
        sizeOver: u => ease.out(clamp01(u / 0.07)) * (1 - ease.smooth(clamp01((u - 0.72) / 0.28))),
        alphaOver: u => 1 - ease.smooth(clamp01((u - 0.66) / 0.34)),
        color: role, glow: 0.08,
      });
    }
  }

  fx.sound('sweep', { at: 0.03, volume: 0.26, pitch: 1.16 });
  fx.sound('wind', { at: 0.02, volume: 0.15, pitch: 1.32 });
}

export default defineEffect({
  id: 'ambient.confetti-skid',
  title: 'Confetti skidding across tarmac',
  category: 'ambient',
  use: 'Place on a tarmac path or party floor when a gust drives fallen confetti skidding across the pavement.',
  find: {
    en: ['confetti skidding across tarmac', 'loose paper skidding on pavement', 'confetti sliding across the ground', 'blown confetti scraping tarmac', 'paper pieces drifting over asphalt'],
    zh: ['彩纸在柏油路上滑行', '彩带纸屑在地面打滑', '风吹彩纸刮过路面', '纸片擦过柏油路'],
  },
  events: ['victory', 'level.start'],
  timing: 'once',
  duration,
  extent: 2.2,
  extentMax: 2.8,
  kind: 'debris',
  objects: ['tarmac'],
  params: {
    count: { default: 56, min: 22, max: 96, about: 'Number of loose paper pieces picked up by the gust.' },
    slab: { default: 2.15, min: 1.8, max: 2.7, about: 'Half-width of the tarmac patch the pieces cross.' },
    reach: { default: 2.1, min: 1.3, max: 2.8, about: 'Farthest distance a piece skids before the grit stops it.' },
    size: { default: 0.16, min: 0.1, max: 0.22, about: 'Typical half-width of one confetti piece.' },
    friction: { default: 3.2, min: 1.8, max: 5.2, about: 'How quickly the rough tarmac brakes each sliding piece.' },
    scatter: { default: 0.72, min: 0.45, max: 0.86, about: 'Half-depth of the band of pieces across the tarmac.' },
    spin: { default: 1, min: 0, max: 2, about: 'How far the pieces turn as they skid; 0 slides them straight.' },
    scuffs: { default: 1, min: 0, max: 2, about: 'Scrape scuffs left on the tarmac; 0 for none.' },
    dust: { default: 1, min: 0, max: 2, about: 'Paper dust and grit kicked up by the skid; 0 for none.' },
    hops: { default: 1, min: 0, max: 2, about: 'Pieces flipped into the air to tumble back down; 0 for none.' },
  },
  variants: {
    gust: {
      about: 'A strong gust drives a dense flurry further across the tarmac with dust flying up.',
      params: { count: 80, reach: 2.6, friction: 2.2, scatter: 0.84, spin: 1.6, dust: 1.6, hops: 1.5 },
    },
    whisper: {
      about: 'A light breeze nudges a few pieces a short way over a small patch with little dust.',
      params: { count: 24, slab: 1.85, reach: 1.4, friction: 4.4, size: 0.12, spin: 0.4, dust: 0.35, hops: 0.4, scuffs: 0.6 },
      speed: 0.85,
    },
    partyFoil: {
      about: 'Broad shiny gold party pieces tumble and leave bold scrape lines across the tarmac.',
      colors: ['#ffd24a', '#b56a18', '#fff3b0', '#fffbe6'],
      params: { count: 40, size: 0.21, reach: 1.85, friction: 3.9, spin: 1.25, scatter: 0.6, scuffs: 1.5 },
      speed: 0.85,
    },
  },
  build(fx) { skid(fx, false); },
  reduced(fx) { skid(fx, true); },
});
