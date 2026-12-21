import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crystalBooks, crystalFlash, crystalScan } from '../../shapes/crystal-book-scan.ts';

type Param = 'count' | 'rowWidth' | 'bookHeight' | 'scanWidth' | 'scanTime' | 'flashSize' | 'glints' | 'glintSpeed' | 'afterglow';

const DUR = 2.2;
const SCAN_DELAY = 0.06;

interface Book {
  x: number;
  pass: number;
}

function draw(fx: Fx<Param>, calm: boolean) {
  const { count, rowWidth, bookHeight, scanWidth, scanTime, flashSize, glints, glintSpeed, afterglow } = fx.p as Record<Param, number>;
  const n = Math.max(1, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const slot = (2 * rowWidth) / n;
  const margin = scanWidth * 2;
  const span = 2 * (rowWidth + margin);
  const scanStart = -span / 2;
  const scanDur = scanTime * DUR;
  const speed = span / scanDur;
  const rowUv = rowWidth * 1.06;

  const books: Book[] = [];
  for (let i = 0; i < n; i++) {
    const x = -rowWidth + slot * (i + 0.5);
    const pass = SCAN_DELAY + scanDur * clamp01((x - scanStart) / span);
    books.push({ x, pass });
  }

  // Where the scan beam is at time t (it keeps moving right once it leaves the row, cooling the wake).
  const scanAt = (t: number): number => scanStart + speed * (t - SCAN_DELAY);
  const lastPassed = (t: number): number => {
    let x = scanStart;
    for (const b of books) if (t >= b.pass) x = b.x;
    return x;
  };
  const beamUv = Math.max(0.02, (scanWidth * 1.4) / rowUv);
  const wakeUv = Math.max(0.03, (speed * afterglow) / rowUv);

  // The books themselves: one object part, lit by the passing beam.
  fx.shape(crystalBooks, {
    name: 'books',
    dur: DUR,
    size: [rowUv * k, bookHeight * 0.61 * k],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 0.3], [0.05, 1], [0.8, 1], [0.97, 0], [1, 0]),
    glow: 0.35,
    p: {
      count: n,
      scan: (u) => (calm ? lastPassed(u * DUR) : scanAt(u * DUR)) / rowUv,
      beam: calm ? 0.06 : beamUv,
      wake: calm ? wakeUv * 0.8 : wakeUv,
    },
  });

  // The moving scan bar, left out in the calm version where the books light up in place.
  if (!calm) {
    fx.shape(crystalScan, {
      name: 'scan',
      at: SCAN_DELAY,
      dur: scanDur,
      pos: (u) => [scanStart + u * span, 0],
      size: [scanWidth * 1.2 * k, bookHeight * 0.78 * k],
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: fade(0.08, 0.1),
      glow: 0.9,
      p: { lead: 0.54 },
    });
  }

  // Each book flashes and throws crystal glints as the scan crosses it.
  for (let i = 0; i < n; i++) {
    const b = books[i]!;
    const start = Math.max(0, b.pass - 0.02);
    const flashDur = Math.min(0.36 + 0.32 * afterglow, Math.max(0.2, DUR - 0.14 - start));
    const angle = fx.rand.angle();
    const fy = bookHeight * 0.09;
    fx.shape(crystalFlash, {
      name: 'flashes',
      at: start,
      dur: flashDur,
      pos: [b.x, fy],
      size: (u) => flashSize * k * keys([0, 0], [0.16, 0.9], [0.32, 1], [0.62, 0.52], [1, 0])(u),
      rot: (u) => angle + (calm ? 0 : 0.35) * u,
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: soft ? keys([0, 0], [0.1, 1], [0.5, 0.9], [1, 0]) : 1,
      glow: 0.95,
      p: { sharp: 0.85 },
    });
    fx.light({
      name: 'flashes',
      at: start,
      dur: flashDur,
      pos: [b.x, fy],
      color: 'accent',
      radius: bookHeight * 1.1 * k,
      intensity: keys([0, 0], [0.24, 0.9 * flashSize], [1, 0]),
    });
    fx.sprites({
      name: 'glints',
      at: Math.max(0, b.pass - 0.03),
      emit: 0.14,
      count: Math.max(1, Math.round(glints * fx.intensity)),
      life: [0.3, 0.6],
      from: { shape: 'box', w: slot * 0.8, h: bookHeight * 0.92, at: [b.x, 0] },
      sprite: 'flare',
      speed: [0.25, glintSpeed * (calm ? 0.6 : 1)],
      drag: 2.3,
      gravity: -0.85,
      size: [0.05 * k, 0.1 * k],
      sizeOver: keys([0, 0], [0.14, 1], [0.55, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fade(0.1, 0.42),
      rot: [0, TAU],
      spin: [-2.5, 2.5],
      glow: 0.9,
    });
    fx.sound('sparkle', { at: b.pass, volume: 0.16, pitch: 0.92 + 0.06 * i });
  }

  fx.sound('sweep', { at: 0.04, volume: 0.36, pitch: 0.9 });
}

export default defineEffect({
  id: 'arcane.crystal-book-scan',
  title: 'Crystal book scan',
  category: 'arcane',
  use: 'Place across a shelf of crystal books when a scanning beam sweeps over them and each volume flashes as it is read.',
  find: {
    en: ['crystal books flash when scanned', 'scanning crystal books', 'crystal book scan', 'glowing crystal tomes scanned', 'magic library scanner sweep'],
    zh: ['扫描水晶书时闪光', '水晶书扫描', '扫描魔法书', '水晶书脊闪光', '魔法图书馆扫描'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.4,
  extentMax: 4.1,
  kind: 'sweep',
  objects: ['books'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of crystal books standing in the row.' },
    rowWidth: { default: 1.65, min: 1.1, max: 2.4, about: 'Half-width of the row of books in units.' },
    bookHeight: { default: 1.8, min: 1.2, max: 2.2, about: 'Height of the tallest book in units.' },
    scanWidth: { default: 0.18, min: 0.1, max: 0.3, about: 'Thickness of the moving scan band in units.' },
    scanTime: { default: 0.55, min: 0.38, max: 0.68, about: 'Share of the play the scan takes to cross the row.' },
    flashSize: { default: 0.72, min: 0.5, max: 1.05, about: 'Size of each book\'s crystal flash glint.' },
    glints: { default: 14, min: 4, max: 24, about: 'Crystal sparkles thrown off each scanned book.' },
    glintSpeed: { default: 2.2, min: 1.2, max: 4.5, about: 'Outward speed of the sparkles in units per second.' },
    afterglow: { default: 0.42, min: 0.18, max: 0.7, about: 'Seconds a book keeps glowing after the scan passes.' },
  },
  variants: {
    amberVault: {
      about: 'Warm amber light sweeps slowly across a heavy row of tomes and leaves a long golden afterglow.',
      colors: ['#ffb347', '#7a3b12', '#ffd27a', '#fff4d6'],
      params: { scanTime: 0.62, afterglow: 0.58, flashSize: 0.85, glints: 16 },
      speed: 0.85,
    },
    quickRead: {
      about: 'A thin icy cyan beam snaps across the shelf with small brief flashes and a few sparks.',
      colors: ['#57e6ff', '#165b9c', '#a8fff2', '#f2ffff'],
      params: { scanTime: 0.38, scanWidth: 0.12, flashSize: 0.55, glints: 6, afterglow: 0.2, glintSpeed: 3.6 },
      speed: 1.35, glow: 0.75,
    },
    tallArchive: {
      about: 'Three tall violet crystal volumes catch a broad beam that lingers on each gem.',
      colors: ['#b07cff', '#3d2278', '#e7b8ff', '#fbf2ff'],
      params: { count: 3, bookHeight: 2.05, rowWidth: 1.5, scanWidth: 0.3, flashSize: 0.9, glints: 16, afterglow: 0.55 },
      speed: 0.9,
    },
    glintStorm: {
      about: 'Six crystal books flood the shelf with dense, fast, bright sparkles and larger flashes.',
      colors: ['#ff7ad9', '#5a1670', '#ffe089', '#fffbe8'],
      params: { count: 6, glints: 24, glintSpeed: 4.3, flashSize: 1.05, scanWidth: 0.16, afterglow: 0.5 },
      glow: 1,
    },
    bareScan: {
      about: 'The scan beam, glints and flashes alone, for a game that already draws its own shelf of books.',
      parts: { books: { off: true } },
      params: { glints: 16, flashSize: 0.82 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
