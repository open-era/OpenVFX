import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { membraneScan, membraneSheet, membraneTag } from '../../shapes/membrane-layer-scan.ts';

type Params = 'layers' | 'spread' | 'band' | 'sweep' | 'pores' | 'motes' | 'labelSize';

const D = 2.4;
const U0 = 0.1;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Both the full and the reduced-motion versions share this builder; `calm` eases the fan and thins the dust. */
function scan(fx: Fx<Params>, calm: boolean): void {
  const { layers, spread, band, sweep, pores, motes, labelSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(layers));
  const W = 1.06 * k;
  const H = 0.86 * k;
  const aspect = W / H;
  const salt = fx.rand.range(0.4, 8.6);
  const saltStep = fx.rand.range(0.7, 3.1);
  const relaxed = calm ? 0.86 : 1;
  const spreadK = spread * k * relaxed;
  const dxL = 0.62;
  const dyL = 0.78;
  const restDx = 0.075 * k;
  const restDy = 0.095 * k;
  const unitOf = (i: number): number => i - (n - 1) / 2;
  const scaleOf = (i: number): number => 1 - 0.04 * i;
  const jx: number[] = [];
  const jy: number[] = [];
  for (let i = 0; i < n; i++) {
    jx.push(fx.rand.range(-0.026, 0.026) * k);
    jy.push(fx.rand.range(-0.02, 0.02) * k);
  }
  const hwW = (i: number): number => W * scaleOf(i);
  const hhW = (i: number): number => H * scaleOf(i);

  // Final fan positions and the reach they span.
  const finalX = (i: number): number => unitOf(i) * (restDx + spreadK * dxL) + jx[i]!;
  const finalY = (i: number): number => unitOf(i) * (restDy + spreadK * dyL) + jy[i]!;
  let stackLeft = 1e3;
  let stackRight = -1e3;
  let stackTop = -1e3;
  for (let i = 0; i < n; i++) {
    stackLeft = Math.min(stackLeft, finalX(i) - 0.87 * hwW(i));
    stackRight = Math.max(stackRight, finalX(i) + 0.87 * hwW(i));
    stackTop = Math.max(stackTop, finalY(i) + 0.83 * hhW(i));
  }

  // The scanning light blade crosses the stack left to right over `sweep` of the play.
  const u1 = Math.min(0.8, U0 + sweep);
  const scanL = stackLeft - 0.18 * k;
  const scanR = stackRight + 0.26 * k;
  const scanDur = Math.max(0.05, u1 - U0);
  const scanAt = (u: number): number => scanL + (scanR - scanL) * smooth((u - U0) / scanDur);
  const uOfX = (x: number): number => {
    const p = clamp01((x - scanL) / (scanR - scanL));
    let lo = 0;
    let hi = 1;
    for (let j = 0; j < 24; j++) {
      const mid = (lo + hi) / 2;
      if (mid * mid * (3 - 2 * mid) < p) lo = mid;
      else hi = mid;
    }
    return U0 + scanDur * (lo + hi) / 2;
  };
  const restX = (i: number): number => unitOf(i) * restDx + jx[i]!;
  const liftAt = (u: number, i: number): number => smooth((scanAt(u) - restX(i) + 0.85 * k) / (1.7 * k));
  const cx = (u: number, i: number): number => restX(i) + unitOf(i) * spreadK * dxL * liftAt(u, i);
  const cy = (u: number, i: number): number =>
    unitOf(i) * restDy + jy[i]! + unitOf(i) * spreadK * dyL * liftAt(u, i);
  const grow = (u: number): number => 0.18 + 0.82 * smooth((u - 0.008) / 0.16);
  const sheetOn = (u: number, i: number): number =>
    (u < 0.008 + 0.012 * i ? 0 : smooth((0.987 - u) / 0.11));

  // 1. Membranes: back sheets first, each a translucent layer that fluoresces behind the scan line and fans apart.
  for (let i = n - 1; i >= 0; i--) {
    const even = i % 2 === 0;
    const cA: Role = even ? 'primary' : 'secondary';
    const cB: Role = even ? 'secondary' : 'primary';
    const sheetSalt = salt + i * saltStep;
    fx.shape(membraneSheet, {
      name: 'membranes',
      dur: D,
      pos: (u): [number, number] => [cx(u, i), cy(u, i)],
      size: [u => hwW(i) * grow(u), u => hhW(i) * grow(u)],
      color: cA,
      color2: cB,
      color3: 'accent',
      glow: 0.14,
      alpha: u => sheetOn(u, i),
      p: {
        aspect,
        reveal: u => (scanAt(u) - cx(u, i)) / (hhW(i) * grow(u)),
        band: u => (band * k) / (hhW(i) * grow(u)),
        pore: pores,
        salt: sheetSalt,
      },
    });
  }

  // 2. Motes: dust suspended in the stack volume, born in a 3D box as the blade moves through and drifting down.
  const motesN = Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.7 : 1)));
  const spanW = (stackRight - stackLeft) * 0.82;
  const spanH = stackTop * 0.86;
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: U0 * D + 0.02,
    count: motesN,
    emit: 0.7 * scanDur * D,
    life: [0.5, 0.78],
    from: { shape: 'box', w: spanW, h: spanH * 2, at: [0, 0] },
    from3d: { shape: 'box', w: spanW, h: spanH * 2, d: 1.15 * k, at: [0, 0, 0] },
    dir: Math.PI / 2,
    spread: 2.4,
    tilt: 0.55,
    speed: [0.05, 0.24],
    gravity: 0.45,
    drag: 1.5,
    gravityZ: 0.12,
    dragZ: 1.5,
    flow: { strength: 0.12, scale: 0.55, scroll: 0.8, z: 0.09 },
    size: [0.034, 0.072],
    sizeOver: keys([0, 0.22], [0.2, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.82,
    spin: [-1.1, 1.1],
  });

  // 3. Scan blade: a thin ray-marched slab of light haze in 3D (its fallback draws the same blade in 2D hosts).
  const hwScan = (band * k) / 0.42;
  const scanHalfH = stackTop + 0.24 * k;
  fx.volume({
    name: 'scanLight',
    material: 'holy',
    fallback: membraneScan,
    dur: D,
    pos: (u): [number, number] => [scanAt(u), 0],
    size: [hwScan, scanHalfH],
    thickness: (1.05 * k) / hwScan,
    density: 1,
    turbulence: 0.4,
    flow: 0.55,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: calm ? 0.6 : 0.85,
    alpha: keys([0, 0], [U0, 0], [U0 + 0.025, 1], [u1, 1], [u1 + 0.1, 0], [1, 0]),
    p: { width: 0.42, strength: calm ? 0.9 : 1, salt: salt * 0.73 },
  });

  // 4. Labels: each layer gets a tag on a leader tick and its code ("M1", "M2"...), popping out as it opens.
  const xT = stackRight + 0.3 * k;
  const plateHalfW = 1.38 * labelSize;
  const plateHalfH = 1.0 * labelSize;
  const tagGap = 2.45 * labelSize;
  const tagY = (i: number): number => unitOf(i) * tagGap;
  const textRole: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
  const lightPlate = fx.look.backdrop === 'light' ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const target = finalX(i) + 0.4 * hwW(i);
    const uR = Math.min(u1, Math.max(U0 + 0.08, uOfX(target)));
    const showAt = (u: number): number => {
      if (u <= uR) return 0;
      const d = clamp01((u - uR) / 0.085);
      const pop = (0.3 + 0.7 * d * d * (3 - 2 * d)) * (1 + 0.14 * Math.sin(Math.PI * d));
      return pop * smooth((0.975 - u) / 0.105);
    };
    const tagSpec = (u: number) => {
      const pop = showAt(u);
      const ex = cx(u, i) + 0.86 * hwW(i) - 0.07 * hhW(i);
      const ey = cy(u, i) + 0.15 * hhW(i);
      const xR = xT + plateHalfW * pop + 0.025 * k * pop;
      const xL = ex - 0.025 * k * pop;
      const cxQ = (xL + xR) / 2;
      const qw = pop > 0 ? Math.max(0.04 * k, (xR - xL) / 2) : 0;
      const yT = tagY(i);
      const lead = ey - yT;
      const phW = plateHalfH * pop;
      const qh = pop > 0 ? Math.max(phW + 0.02 * k, Math.abs(lead) / 0.78) + 0.02 * k : 0;
      return { cxQ, yT, qw, qh, pw: plateHalfW * pop, ph: phW, px: xT - cxQ, lead };
    };
    fx.shape(membraneTag, {
      name: 'labels',
      dur: D,
      pos: (u): [number, number] => {
        const t = tagSpec(u);
        return [t.cxQ, t.yT];
      },
      size: [u => tagSpec(u).qw, u => tagSpec(u).qh],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.12,
      p: {
        qw: u => tagSpec(u).qw,
        qh: u => tagSpec(u).qh,
        px: u => tagSpec(u).px,
        pw: u => tagSpec(u).pw,
        ph: u => tagSpec(u).ph,
        lead: u => tagSpec(u).lead,
        light: lightPlate,
        salt: salt + i,
      },
    });
    fx.text({
      name: 'labels',
      dur: D,
      text: `M${i + 1}`,
      pos: [xT, tagY(i)],
      color: textRole,
      size: (u) => {
        const d = clamp01((u - (uR + 0.028)) / 0.11);
        const growT = 1 - Math.pow(1 - d, 3);
        const over = 1 + 0.14 * Math.sin(Math.PI * d);
        const out = smooth((0.975 - u) / 0.105);
        return labelSize * growT * over * out;
      },
    });
  }

  // Sounds: the sweep of the blade, a low hum, and the chime as the last layer tags in.
  fx.sound('sweep', { at: U0 * D, volume: 0.42, pitch: 1.06 });
  fx.sound('hum', { at: (U0 + 0.05) * D, volume: 0.16, pitch: 1.25 });
  fx.sound('chime', { at: u1 * D, volume: 0.3, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.membrane-layer-scan',
  title: 'Labeled membrane layers',
  category: 'light',
  use: 'Play at the centre of a specimen display when a scanning light should part translucent membrane sheets and tag each layer as it is revealed.',
  find: {
    en: ['light reveals labeled membrane layers', 'scanning light through membrane sheets', 'labeled tissue layer scan', 'membrane cross-section tags', 'clinical sheet layer scan'],
    zh: ['光照出带标签的膜层', '扫描光揭示薄膜层', '带标注的薄膜分层', '膜层扫描标签', '透光膜片分层'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once',
  duration: D,
  extent: 2.4,
  extentMax: 2.9,
  kind: 'sweep',
  objects: ['membranes'],
  needs: ['text'],
  params: {
    layers: { default: 4, min: 3, max: 4, about: 'Number of translucent membrane sheets in the stack.' },
    spread: { default: 0.32, min: 0.22, max: 0.45, about: 'How far the sheets fan apart once the light has passed them.' },
    band: { default: 0.17, min: 0.11, max: 0.26, about: 'Half-width of the scanning light band in world units.' },
    sweep: { default: 0.55, min: 0.4, max: 0.68, about: 'Share of the play the scanning light takes to cross the stack.' },
    pores: { default: 0.62, min: 0.25, max: 1, about: 'Visibility of the membrane pores and veins under the light.' },
    motes: { default: 14, min: 4, max: 24, about: 'Dust specks drifting through the scanning light.' },
    labelSize: { default: 0.17, min: 0.13, max: 0.22, about: 'Cap height of the layer labels and their tags.' },
  },
  variants: {
    rapid: {
      about: 'A quick narrow sweep snaps a short stack of three sheets open.',
      speed: 1.15,
      params: { layers: 3, spread: 0.28, band: 0.12, sweep: 0.4 },
    },
    dense: {
      about: 'Four tightly packed sheets with fine pores fan apart under a slim band.',
      params: { layers: 4, spread: 0.23, band: 0.13, pores: 0.96, labelSize: 0.13, motes: 20 },
    },
    bold: {
      about: 'A broad band reveals three large sheets with oversized tags.',
      params: { layers: 3, spread: 0.4, band: 0.25, pores: 0.75, labelSize: 0.21, motes: 8 },
    },
    violet: {
      about: 'A violet specimen glows with warm gold veins and labels.',
      colors: ['#c77dff', '#472a99', '#fff0a8'],
      params: { spread: 0.37, pores: 0.86, labelSize: 0.18, motes: 18 },
    },
  },
  build(fx) {
    scan(fx, false);
  },
  reduced(fx) {
    scan(fx, true);
  },
});
