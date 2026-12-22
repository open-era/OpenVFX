import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { hatchDoor, hatchFrost } from '../../shapes/vehicle-hatch.ts';

// Seconds in all. The hatch is shut, slides open, breathes out, holds, and slides shut again.
const DURATION = 3.4;
const OPEN_AT = 0.35;
const OPEN_FOR = 0.45;
const CLOSE_FOR = 0.5;
const SHOWN_FROM = 0.2;

type Pt = [number, number];

/** Append points along a circular arc, skipping its first point so it joins the previous outline point. */
function arc(pts: Pt[], cx: number, cy: number, r: number, a0: number, a1: number, steps: number): void {
  for (let i = 1; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
}

/**
 * One side (1 right, -1 left) of the rounded-arch hatch outline, inset by `edge`, running from the bottom centre
 * up around the side and top arch to the top centre, in door-centred coordinates (q.y up, door half height `high`).
 */
function doorSide(wide: number, high: number, rTop: number, rBot: number, edge: number, side: 1 | -1): Pt[] {
  const W = Math.max(0.02, wide - edge);
  const H = Math.max(0.02, high - edge);
  const rt = Math.max(0.001, Math.min(rTop - edge, W, H));
  const rb = Math.max(0.001, Math.min(rBot - edge, W, H));
  const pts: Pt[] = [[0, -H], [W - rb, -H]];
  arc(pts, W - rb, -H + rb, rb, -Math.PI / 2, 0, 3);
  pts.push([W, H - rt]);
  arc(pts, W - rt, H - rt, rt, 0, Math.PI / 2, 8);
  pts.push([0, H]);
  return side === 1 ? pts : pts.map(([x, y]): Pt => [-x, y]);
}

/** A closed rounded-arch outline, inset by `edge`, in local right/up coordinates standing on the floor. */
function doorLoop(wide: number, high: number, rTop: number, rBot: number, edge: number): Pt[] {
  const right = doorSide(wide, high, rTop, rBot, edge, 1);
  const left = doorSide(wide, high, rTop, rBot, edge, -1);
  return [...right, ...left.slice(0, -1).reverse()].map(([x, y]): Pt => [x, y + high]);
}

/** One half of the solid hatch frame: the rim band between the outer door outline and the inner opening. */
function frameHalf(wide: number, high: number, rTop: number, rBot: number, outerEdge: number, innerEdge: number, side: 1 | -1): Pt[] {
  const outer = doorSide(wide, high, rTop, rBot, outerEdge, side);
  const inner = doorSide(wide, high, rTop, rBot, innerEdge, side);
  return [...outer, ...inner.slice(0, -1).reverse()].map(([x, y]): Pt => [x, y + high]);
}

/**
 * One sliding door leaf: half of the inner opening, hinged at its outer edge (local x = 0) and reaching the centre
 * at local x = -side * Wi.
 */
function leafHalf(wide: number, high: number, rTop: number, rBot: number, edge: number, side: 1 | -1): Pt[] {
  const Wi = Math.max(0.02, wide - edge);
  return doorSide(wide, high, rTop, rBot, edge, side).map(([x, y]): Pt => [x - side * Wi, y + high]);
}

/**
 * Append one extruded slab (an outline in right/up, depth along away) into a combined custom mesh's buffers.
 * `ox` and `oy` shift the slab's right and away coordinates; the outline is wound counterclockwise from outside.
 */
function extrudeInto(positions: number[], indices: number[], outline: Pt[], depth: number, ox: number, oy: number): void {
  const clean: Pt[] = [];
  for (const pt of outline) {
    const last = clean[clean.length - 1];
    if (!last || last[0] !== pt[0] || last[1] !== pt[1]) clean.push(pt);
  }
  if (clean.length > 1) {
    const first = clean[0]!, last = clean[clean.length - 1]!;
    if (first[0] === last[0] && first[1] === last[1]) clean.pop();
  }
  let area = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const a = clean[i]!, b = clean[(i + 1) % clean.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const p = area < 0 ? clean.slice().reverse() : clean;
  const n = p.length;
  const h = depth / 2;
  const base = positions.length / 3;
  for (const [x, z] of p) {
    positions.push(x + ox, oy - h, z);
    positions.push(x + ox, oy + h, z);
  }
  const front = (i: number): number => base + i * 2;
  const back = (i: number): number => base + i * 2 + 1;
  for (let i = 1; i < n - 1; i += 1) {
    indices.push(front(0), front(i), front(i + 1));
    indices.push(back(0), back(i + 1), back(i));
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(front(i), back(i), back(j));
    indices.push(front(i), back(j), front(j));
  }
}

export default defineEffect({
  id: 'vehicle.colonies',
  title: 'Hatch breath',
  category: 'vehicle',
  use: 'An airlock or dome hatch cycles: it slides open, breathes out a cloud of mist across the ground, frosts at the seal and closes. Play it standing on the ground at the hatch.',
  find: {
    en: ['airlock', 'hatch', 'dome door', 'colony hatch', 'outpost', 'mist', 'steam vent', 'door opening', 'sci-fi door', 'frost', 'habitat', 'pressure door'],
    zh: ['气闸', '舱门', '穹顶舱口', '殖民地', '前哨', '雾气', '蒸汽', '霜'],
  },
  events: ['level.start', 'checkpoint', 'spawn'],
  timing: 'once',
  duration: DURATION,
  kind: 'vapour',
  objects: ['hatch'],
  extent: 3.6,
  center: [1.3, 1.1],
  // At pressure 1.5 the mist rolls about 4.6 units; at the tallest hatch the door and its frost rise to about 3.3.
  extentMax: 4.8,
  params: {
    hatchWidth: { default: 1, min: 0.6, max: 1.6, about: 'Width of the hatch; 1 is a door about one character wide.' },
    hatchHeight: { default: 1.5, min: 1, max: 2.2, about: 'Height of the hatch in units, standing on the ground.' },
    ventPressure: { default: 1, min: 0.6, max: 1.3, about: 'How hard the air rushes out: speed of the first jet and of the mist behind it, so it rolls further.' },
    mist: { default: 22, min: 4, max: 40, about: 'How many puffs of mist roll out of the hatch.' },
    mistSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each puff of mist.' },
    spread: { default: 0.35, min: 0.1, max: 1.2, about: 'Width of the mist cone in radians: narrow keeps it a low stream, wide lets it billow up.' },
    frost: { default: 0.8, min: 0, max: 1, about: 'How thickly frost forms on the seal ring; 0 for none.' },
    hold: { default: 0.9, min: 0.4, max: 1.4, about: 'Seconds the hatch stays open before it closes.' },
  },
  variants: {
    cryo: {
      about: 'A cold cryo lock: heavy blue frost all round the seal and a thick low fog that hugs the ground.',
      colors: ['#7fd7ff', '#2f78d6', '#e6fbff'], params: { frost: 1, mist: 34, spread: 0.15, mistSize: 1.4, ventPressure: 0.7 },
    },
    steam: {
      about: 'A hot steam vent: a fierce jet of pale mist and no frost.',
      colors: ['#f2f2f2', '#b9c6d0', '#ffffff'], params: { ventPressure: 1.3, mist: 36, spread: 0.7, frost: 0, hold: 0.6 },
    },
    toxic: {
      about: 'A toxic breach: sickly green gas billows out of a wider hatch that stays open longer.',
      colors: ['#9dff3a', '#3d8f1f', '#e8ffb0'], params: { hatchWidth: 1.3, spread: 1, mistSize: 1.5, frost: 0, hold: 1.3 },
    },
    mini: {
      about: 'A small supply hatch: a short door and a soft little sigh of mist.',
      scale: 0.7, params: { hatchWidth: 0.8, hatchHeight: 1, mist: 10, ventPressure: 0.7, hold: 0.6 },
    },
  },
  build(fx) {
    const wide = 0.6 * fx.p.hatchWidth;
    const high = fx.p.hatchHeight / 2;
    const rim = 0.07;
    const pressure = fx.p.ventPressure;
    const hold = fx.p.hold;
    const closeAt = OPEN_AT + OPEN_FOR + hold;
    const flat = fx.look.solid > 0;
    const chunk = Math.sqrt(fx.look.chunk);
    const pix = fx.look.theme.pixel > 0;
    const rimW = Math.max(rim * chunk, pix ? 0.12 : 0);
    const door = { w: wide, h: high, r: Math.min(wide, 0.9 * high) * 0.85, rim: rimW };
    const quad: readonly [number, number] = [wide + 0.5, high + 0.4];
    const rTop = Math.min(wide, 0.9 * high) * 0.85;
    const rBot = Math.min(0.05, wide, high);

    // How open the hatch is over time.
    const open = (u: number): number => {
      const t = u * DURATION;
      if (t < closeAt) return ease.smooth(Math.max(0, Math.min(1, (t - OPEN_AT) / OPEN_FOR)));
      return 1 - ease.smooth(Math.min(1, (t - closeAt) / CLOSE_FOR));
    };
    // The inside lights as it opens and dims as it closes.
    const lit = (u: number): number => 0.25 + 0.75 * open(u);
    const shown = keys([0, 0], [SHOWN_FROM / DURATION, 1], [(closeAt + CLOSE_FOR + 0.2) / DURATION, 1], [(DURATION - 0.1) / DURATION, 0]);

    // ---- 3D-first: the hatch is a solid airlock door standing on the floor in space. One combined solid holds a
    // thick extruded arch frame, two recessed door leaves and the room wall deeper behind, so the doorway turns as
    // real geometry in the scene. The painted arch stands upright on the frame's face as its front, carrying the
    // animated leaf slide, with the frost just in front of it and the inner light glow proud of both. The solid takes
    // the backdrop's own role on its shaded faces so the glowing painted face composites over it as it did over the
    // backdrop in flat hosts, and its 30-degree flat silhouette stays tucked inside the painted arch.
    const onLight = fx.look.backdrop === 'light';
    const plain: Role = onLight ? 'light' : 'ink';
    const recolour = fx.recoloured('hatch');
    const solidColor: Role = recolour ? 'secondary' : plain;
    const solidColor2: Role = recolour ? 'primary' : plain;
    const solidRim: Role = recolour ? 'accent' : 'primary';
    const Z_FRONT = -0.02;
    const frameDepth = 0.5;
    const leafDepth = 0.1;
    const backDepth = 0.08;
    const frameIn = rimW;
    const leafIn = rimW;
    const backIn = Math.max(0.01, rimW - 0.01);
    const positions: number[] = [];
    const indices: number[] = [];
    // Back wall of the lit room, deepest, filling the inner opening behind the leaves.
    extrudeInto(positions, indices, doorLoop(wide, high, rTop, rBot, backIn), backDepth, 0, backDepth / 2 + 0.4);
    // Thick arch frame: two extruded halves of the rim band around the opening, front face flush behind the face.
    for (const side of [1, -1] as const) {
      extrudeInto(positions, indices, frameHalf(wide, high, rTop, rBot, 0.02, frameIn, side), frameDepth, 0, frameDepth / 2 - Z_FRONT);
    }
    // Recessed door leaves: the solid door body sitting just behind the frame's front face.
    for (const side of [1, -1] as const) {
      extrudeInto(positions, indices, leafHalf(wide, high, rTop, rBot, leafIn, side), leafDepth, side * (wide - leafIn), leafDepth / 2 - (Z_FRONT - 0.09));
    }
    fx.mesh({
      name: 'hatch', geometry: { kind: 'custom', positions, indices },
      size: 1, variation: 0, alpha: flat ? 0 : shown, rim: 0.9, emissive: 0, fallback: 'none',
      color: solidColor, color2: solidColor2, color3: solidRim,
    });

    fx.shape(hatchDoor, {
      name: 'hatch', pos: [0, high, 0], facing: 'upright', size: quad, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.7, alpha: shown,
      p: { ...door, open, lit },
    });

    // The hiss: a quick jet of fine droplets thrown out along the ground as the leaves part.
    fx.sprites({
      name: 'vent', sprite: 'mote', at: OPEN_AT + 0.12, count: 12 * fx.intensity, emit: 0.3, life: [0.35, 0.6],
      from: { shape: 'box', w: 0.2, h: 0.5 * high, at: [0.2, 0.5 * high] }, dir: 0, spread: 0.6, speed: [2.5 * pressure, 5 * pressure], drag: 3.5,
      size: [0.05, 0.1], sizeOver: fall(0.3), alphaOver: fall(0.4), color: ['core', 'accent', 'core'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.7 + p.u * 0.35,
    });

    // The breath: soft puffs that roll out over the ground, swell as they go and thin away.
    fx.sprites({
      name: 'breath', sprite: 'puff', at: OPEN_AT + 0.1, count: fx.p.mist * fx.intensity, emit: 0.7, life: [1.2, 2],
      from: { shape: 'box', w: 0.4, h: 0.4, at: [0.3, 0.25] }, dir: 0, spread: fx.p.spread, speed: [1.6 * pressure, 3.4 * pressure], drag: 1.1,
      gravity: 0.15, size: [0.25 * fx.p.mistSize, 0.45 * fx.p.mistSize], sizeOver: ramp(0.55, 1.5, ease.out), rot: [0, 6.28], spin: [-0.4, 0.4],
      color: ['core', 'core', 'primary', 'secondary'], alpha: 1, alphaOver: flat ? undefined : keys([0, 0], [0.15, 1], [0.55, 0.7], [1, 0]),
      glow: 0.6,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * (0.3 + 0.7 * p.u) + p.u * 0.5,
    });

    // Frost: forms along the seal as the cold air pours out, then thaws away once the hatch is shut. It stands just
    // in front of the painted face, and keeps its place after the mist layers so the seeded trajectories stay put.
    if (fx.p.frost > 0) {
      const amount = (u: number): number => {
        const t = u * DURATION;
        const grow = ease.out(Math.max(0, Math.min(1, (t - (OPEN_AT + 0.2)) / (hold + 0.5))));
        const melt = 1 - Math.max(0, Math.min(1, (t - (closeAt + 0.1)) / 0.7));
        return fx.p.frost * grow * melt;
      };
      fx.shape(hatchFrost, {
        name: 'frost', pos: [0, high, 0.03], facing: 'upright', size: quad, color: 'accent', color2: 'core', glow: 0.6, alpha: shown,
        p: { ...door, amount },
      });
    }

    // The light from inside, spilling out of the open door.
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'light', pos: [0.4, 0.5 * high, 0.09], facing: 'upright', size: [1.2 * fx.p.hatchWidth + 0.8, 0.8 * high + 0.4], color: 'core', color2: 'primary', glow: 1,
        alpha: (u) => 0.3 * open(u), p: { power: 1.8 },
      });
    }
    fx.light({ name: 'light', at: OPEN_AT, dur: closeAt + CLOSE_FOR - OPEN_AT, pos: [0.6, 0.5 * high], color: 'core', radius: 3.5, intensity: bump(0.4) });

    fx.sound('whoosh', { at: OPEN_AT + 0.1, volume: 0.6 });
    fx.sound('shield', { at: closeAt + 0.2, volume: 0.35 });
  },
});
