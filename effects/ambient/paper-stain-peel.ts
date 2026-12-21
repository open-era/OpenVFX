import { defineEffect, keys } from '../../core/index.ts';
import { paperStainPeelDepth } from '../../shapes/ambient-paper-stain-peel-depth.ts';

export default defineEffect({
  id: 'ambient.paper-stain-peel',
  title: 'Paper stain peeling away',
  category: 'ambient',
  use: 'Place over a journal entry as a dry blot curls back to reveal clean paper.',
  find: {
    en: ['flat paper stain peeling', 'ink stain peeling off paper', 'remove a dried ink blot', 'peel back paint', 'clean notebook page'],
    zh: ['纸面污渍剥落', '墨渍卷起', '揭去干墨斑', '清除纸上污迹', '笔记纸清洁'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.6,
  extent: 1.75,
  extentMax: 2.25,
  kind: 'peel',
  objects: ['paper'],
  params: {
    size: { default: 1.65, min: 1.15, max: 2.1, about: 'Half-size of the sheet and the mark on it.' },
    radius: { default: 0.54, min: 0.38, max: 0.62, about: 'Spread of dry ink across the paper.' },
    curl: { default: 0.21, min: 0.11, max: 0.35, about: 'Width of the rolled strip turned back on the stain.' },
    tilt: { default: 0.38, min: -0.55, max: 0.82, about: 'Slope of the crease as the ink comes loose.' },
    tooth: { default: 0.14, min: 0.05, max: 0.23, about: 'How jagged the dried tide line looks.' },
    grain: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the ruling and texture of the paper.' },
    pause: { default: 0.18, min: 0.08, max: 0.36, about: 'Share of the play that holds the whole mark before peeling.' },
  },
  variants: {
    tea: {
      about: 'A broad ochre tea stain curls slowly off a warm cream slip.',
      colors: ['#ce8542', '#834019', '#e7ad60', '#fff3d6'], speed: 0.77,
      params: { radius: 0.61, tooth: 0.065, tilt: -0.43, curl: 0.28 },
    },
    carbon: {
      about: 'A small blue-black carbon smudge pulls away in a tight quick roll.',
      colors: ['#32446b', '#151735', '#7784b2', '#e5edfb'], speed: 1.38,
      params: { radius: 0.41, curl: 0.12, grain: 0.45, pause: 0.09 },
    },
    barePaint: {
      about: 'Peel a ragged sheet of red paint directly off existing scenery.',
      colors: ['#ef473c', '#801945', '#ff9671', '#fff2b7'], parts: { paper: { off: true } },
      params: { tooth: 0.22, tilt: 0.74, curl: 0.32 },
    },
  },
  build(fx) {
    const { size, radius, curl, tilt, tooth, grain, pause } = fx.p as Record<
      'size' | 'radius' | 'curl' | 'tilt' | 'tooth' | 'grain' | 'pause', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const reach = size * k;
    const envelope = keys([0, 0.8], [0.08, 1], [0.75, 1], [0.81, 0.93], [0.9, 0.28], [0.96, 0]);
    const front = keys([0, 1.55], [pause, 1.19], [pause + 0.09, 0.8], [0.65, -0.57], [0.78, -1.65]);
    const half = (u: number) => reach * envelope(u);
    // The slip rests on the receiving surface (a journal page lying on the desk or floor), so the page, the dried
    // blot and the rolled film all lie in ground space: in 3D the host sees them in perspective on the world floor
    // while the carrier turns, and in a top-down 2D view (squash 1) the projection is exactly the drawn sheet.
    const rot = -0.105;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const common = { dur: 1.6, size: half, rot, glow: 0, space: 'ground' as const };
    // How high the rolled strip stands off the page as it peels: it rises as the crease starts to move and stays
    // raised while the film rolls back, deepening its cast shadow on the page and the stain it still covers.
    const raise = keys([0, 0], [pause, 0.04], [pause + 0.12, 0.9], [0.62, 1], [0.78, 1]);
    const p = { radius, curl, tilt, tooth, grain, front: (u: number) => radius * front(u), lift: raise };
    fx.shape(paperStainPeelDepth, {
      ...common, name: 'paper', color: 'core', color2: 'secondary', color3: 'accent', p: { ...p, face: 0 },
    });
    fx.shape(paperStainPeelDepth, {
      ...common, name: 'stain', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, face: 1 },
    });
    fx.shape(paperStainPeelDepth, {
      ...common, name: 'fold', color: 'core', color2: 'secondary', color3: 'accent', p: { ...p, face: 2 },
    });

    // The sheet's drawn uv maps to the floor plane through the same slight turn, so lifted matter is born over the
    // exact part of the page it peels from, and stays mostly inside the declared reach.
    const onSheet = (u: number, ux: number, uy: number): [number, number] => {
      const h = half(u);
      const lx = ux * h, ly = uy * h;
      return [lx * cs - ly * sn, lx * sn + ly * cs];
    };
    // The peel front sweeps from right to left; bisect for the layer time its crease reaches a point of the sheet.
    const frontTime = (target: number): number => {
      let lo = 0, hi = 0.78;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (radius * front(mid) > target) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    };
    // Height of the dried blot along its crease, in the sheet's uv units (its blot radius is 0.86 of p_radius).
    const ySpan = 0.62 * radius;
    const boxAt = (u: number, lift: number, pad: number): { at: [number, number, number]; w: number; h: number } => {
      const ux = radius * front(u);
      const [x1, y1] = onSheet(u, ux - ySpan * tilt, ySpan);
      const [x2, y2] = onSheet(u, ux + ySpan * tilt, -ySpan);
      return {
        at: [(x1 + x2) / 2, (y1 + y2) / 2, lift],
        w: Math.abs(x2 - x1) + pad,
        h: Math.abs(y2 - y1) + pad,
      };
    };
    const span = fx.duration;
    const live = calm ? 0.55 : 1;
    const thin = calm ? 0.45 : 1;
    // Everything shed must have faded out by the end of the play, so late emissions get a shorter life.
    const lifeIn = (start: number, emit: number, lo: number, hi: number): [number, number] => {
      const room = Math.max(0.16, span * 0.985 - start - emit);
      const top = Math.min(hi, room);
      return [Math.min(lo, top * 0.7), top];
    };

    // Dried ink crumbs flicked off the advancing crease as the blot rolls up: shallow ground-space boxes along the
    // crease launch them up out of the page with a real fall along the ground normal, so they arc through the volume
    // above the sheet, drift with the scene wind and settle back down onto the paper.
    for (const f of [0.95, 0.42, -0.06, -0.46]) {
      const u0 = frontTime(f * radius);
      const box = boxAt(u0, 0.05 * k, 0.16 * k);
      const at = Math.max(0, u0 * span - 0.015 + fx.rand.range(-0.012, 0.012));
      const emit = 0.085;
      fx.field({
        name: 'stain', space: 'ground', sprite: 'shard',
        at, emit,
        count: Math.max(2, Math.round(14 * fx.intensity * thin)),
        life: lifeIn(at, emit, 0.4, 0.78),
        from3d: { shape: 'box', at: box.at, w: box.w, h: box.h, d: 0.07 * k },
        dir: Math.PI * 0.85, spread: 1.8, tilt: 0.98,
        speed: [0.55 * k * live, 1.85 * k * live], drag: 1.05, dragZ: 0.78, gravityZ: -2.0 * k,
        size: [0.05 * k, 0.105 * k], aspect: [1.3, 2.2],
        rot: [0, Math.PI * 2], spin: [-6, 6],
        sizeOver: keys([0, 0.3], [0.15, 1], [0.72, 0.84], [1, 0]),
        alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.8], [1, 0]),
        color: ['primary', 'secondary', 'accent'], glow: 0.25,
        flow: { strength: 0.07 * k, scale: 0.5, scroll: 1.1, z: 0.06 * k },
      });
    }
    // Curled flakes of the peeled film turned up off the rolling strip, lifted and carried by the same breeze above
    // the page. They take the fold's own colour order.
    for (const f of [0.72, 0.18, -0.34]) {
      const u0 = frontTime(f * radius);
      const box = boxAt(u0, 0.055 * k, 0.12 * k);
      const at = Math.max(0, u0 * span - 0.02 + fx.rand.range(-0.014, 0.014));
      const emit = 0.1;
      fx.field({
        name: 'fold', space: 'ground', sprite: 'shard',
        at, emit,
        count: Math.max(2, Math.round(9 * fx.intensity * thin)),
        life: lifeIn(at, emit, 0.4, 0.78),
        from3d: { shape: 'box', at: box.at, w: box.w, h: box.h, d: 0.06 * k },
        dir: Math.PI * 0.85, spread: 1.6, tilt: 1.05,
        speed: [0.65 * k * live, 2.0 * k * live], drag: 1.0, dragZ: 0.8, gravityZ: -2.2 * k,
        size: [0.06 * k, 0.12 * k], aspect: [1.8, 2.8],
        rot: [0, Math.PI * 2], spin: [-7.5, 7.5],
        sizeOver: keys([0, 0.4], [0.16, 1], [0.72, 0.86], [1, 0]),
        alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.82], [1, 0]),
        color: ['core', 'secondary', 'accent'], glow: 0.38,
        flow: { strength: 0.07 * k, scale: 0.5, scroll: 1.2, z: 0.06 * k },
      });
    }
    // A few solid crumbs of dried ink break off the roll and tumble in real 3D, catching the scene lights and
    // settling back onto the surface under scene gravity and wind.
    const meshU = frontTime(0.45 * radius);
    const meshT = meshU * span;
    const meshBox = boxAt(meshU, 0, 0);
    fx.mesh({
      name: 'stain', geometry: 'shards',
      count: Math.max(2, Math.round(6 * fx.intensity * thin)),
      at: meshT, dur: Math.max(0.25, span - meshT),
      pos: [meshBox.at[0], meshBox.at[1], 0.08 * k],
      size: keys([0, 0.105 * k], [0.7, 0.105 * k], [1, 0]),
      speed: 0.55 * k, lift: 1.9 * k, gravity: 5.2 * k, drag: 1.1, spin: 8.5, variation: 0.5,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.1,
      fallback: 'none',
    });
    fx.sound('whoosh', { at: pause * 1.6 });
  },
});
