// Canvas counterpart of core/glsl-field.ts. The same index always names the same particle,
// even if a quality change or a different renderer takes a shorter prefix of the stream.
import { pathComponent } from '../../core/field-paths.ts';
import { clamp01, lerp } from '../../core/curve.ts';
import { Frame, Place } from '../../core/frame.ts';
import type { FieldItem } from '../../core/frame.ts';

export const CANVAS_FIELD_LIMIT = 1024;

function random(seed: number, lane: number): number {
  let h = seed + Math.imul(lane, 2654435761);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 8) / 16777216;
}

const scratchPlace = new Place();

/** Fill a renderer-owned scratch frame with ordinary marks, never modifying the player's frame. */
export function fieldMarks(item: FieldItem, frame: Frame): void {
  frame.begin();
  const v = item.data;
  const p = scratchPlace;
  p.ox = v[56]!; p.oy = v[57]!; p.oz = v[58]!; p.s = v[59]!;
  p.bxx = v[60]!; p.bxy = v[61]!; p.bxz = v[62]!;
  p.byx = v[64]!; p.byy = v[65]!; p.byz = v[66]!;
  p.bnx = v[68]!; p.bny = v[69]!; p.bnz = v[70]!;
  p.fxx = v[72]!; p.fxy = v[73]!; p.fxz = v[74]!;
  p.fyx = v[76]!; p.fyy = v[77]!; p.fyz = v[78]!;
  p.lying = false;
  p.floor = null;
  const period = v[2]!, turns = v[6]!, shape = v[12]!, drag = v[23]!;
  const rootSeed = v[4]! | (v[5]! << 16);
  const count = Math.min(CANVAS_FIELD_LIMIT, item.count);
  const path = item.path;
  for (let i = 0; i < count; i++) {
    let seed = rootSeed ^ Math.imul(i, 747796405);
    const phase = Math.fround(v[3]! * random(seed, 0));
    let cycle = 0;
    if (period > 0) {
      cycle = Math.floor((v[1]! - phase) / period);
      if (cycle < 0 && (!turns || v[81])) continue;
    } else if (phase > v[1]!) continue;
    const age = v[0]! - (phase + cycle * period);
    if (turns) cycle = ((cycle % turns) + turns) % turns;
    seed ^= Math.imul(cycle, 2891336453);
    const life = Math.min(period || Infinity, lerp(v[16]!, v[17]!, random(seed, 1)));
    if (age < 0 || age >= life) continue;
    const u = age / life;
    const u16 = u * 16;
    const cell = Math.min(15, Math.floor(u16));
    const cellFrac = u16 - cell;
    const cellBase = 92 + cell * 8;
    const a = random(seed, 2), b = random(seed, 3);
    let x0 = v[8]!, y0 = v[9]!, bearing = random(seed, 4) * 2 * Math.PI;
    if (shape >= 1 && shape <= 3) {
      bearing = lerp(v[13]!, v[14]!, a);
      const radius = v[10]! * (shape === 1 ? Math.sqrt(b) : 1);
      x0 += radius * Math.cos(bearing); y0 += radius * Math.sin(bearing);
    } else if (shape === 4) {
      x0 += (a - 0.5) * v[10]!; y0 += (b - 0.5) * v[11]!;
    } else if (shape === 5) {
      x0 += a * v[10]!; y0 += a * v[11]!;
    }
    const theta = v[20]! + bearing * v[22]! + (random(seed, 5) - 0.5) * v[21]!;
    const speed = lerp(v[18]!, v[19]!, random(seed, 6));
    let vx = speed * Math.cos(theta), vy = speed * Math.sin(theta), z = v[26]! * (random(seed, 12) - 0.5), vz = 0;
    let startZ = z;
    if (v[90]) {
      const tilt = v[84]!, ct = Math.cos(tilt), st = Math.sin(tilt);
      z += v[82]!; vx *= ct; vy *= ct; vz = speed * st;
      if (shape === 6) {
        const h = 2 * a - 1, r = Math.sqrt(Math.max(0, 1 - h * h)), radius = v[10]! * Math.cbrt(b);
        x0 += radius * r * Math.cos(bearing); y0 += radius * r * Math.sin(bearing); z += radius * h;
        if (v[22] && !v[89]) { vx = speed * r * Math.cos(theta); vy = speed * r * Math.sin(theta); vz = speed * h; }
      } else if (shape === 7) {
        const angle = v[22] ? Math.PI / 2 : v[20]!, c = Math.cos(angle), s = Math.sin(angle);
        const r = v[10]! * Math.sqrt(a), along = v[11]! * ct - st * Math.sin(bearing) * r;
        const rx = c * along - s * Math.cos(bearing) * r, ry = s * along + c * Math.cos(bearing) * r;
        const rz = st * v[11]! + ct * Math.sin(bearing) * r, q = Math.cbrt(b), length = Math.hypot(rx, ry, rz);
        x0 += q * rx; y0 += q * ry; z += q * rz;
        vx = speed * (length ? rx / length : c * ct); vy = speed * (length ? ry / length : s * ct);
        vz = speed * (length ? rz / length : st);
      } else if (shape === 8) {
        x0 += (a - 0.5) * v[10]!; y0 += (b - 0.5) * v[11]!; z += (random(seed, 14) - 0.5) * v[83]!;
      }
      startZ = z;
      const dragZ = v[86]!, dampZ = dragZ * age > 0.001, decayZ = dampZ ? Math.exp(-dragZ * age) : 1;
      const dz = dampZ ? (1 - decayZ) / dragZ : age, gz = dampZ ? (age - dz) / dragZ : age * age / 2;
      z += vz * dz + v[85]! * gz; vz = vz * decayZ + v[85]! * dz;
    }
    const lift = v[22] ? bearing : theta;
    const ax = v[24]! + v[15]! * Math.cos(lift), ay = v[25]! + v[15]! * Math.sin(lift);
    const damp = drag * age > 0.001;
    const decay = damp ? Math.exp(-drag * age) : 1;
    const d = damp ? (1 - decay) / drag : age, g = damp ? (age - d) / drag : age * age / 2;
    const dx = vx * d + ax * g, dy = vy * d + ay * g;
    let sx = vx * decay + ax * d, sy = vy * decay + ay * d;
    let driftX = 0, driftY = 0;
    if (v[28]) {
      for (let j = 0; j < 3; j++) {
        const q = (j + 0.5) / 3;
        const x = (x0 + dx * q + driftX) * v[29]!, y = (y0 + dy * q + driftY) * v[29]!;
        const t = (phase + cycle * period + q * age) * v[30]!;
        const l = 0.52 * Math.cos(x + 0.7 * y + t), m = 0.33 * Math.cos(1.6 * y - 0.4 * x - 1.3 * t);
        const n = 0.12 * Math.cos(2.3 * x - 1.8 * y + 0.6 * t);
        const fx = v[28] * (0.7 * l + 1.6 * m - 1.8 * n), fy = v[28] * (-l + 0.4 * m - 2.3 * n);
        driftX += fx * age / 3; driftY += fy * age / 3;
        if (j === 2) { sx += fx; sy += fy; }
      }
    }
    let x = x0 + dx + driftX, y = y0 + dy + driftY;
    if (path) {
      const { samples, particles, takes, bytes } = path;
      const root = rootSeed >>> 0, row = (root % takes) * particles + i % particles;
      const phi = 2 * Math.PI * random(root, 17) + Math.floor(i / particles) * 2.39996323;
      const c = Math.cos(phi), s = Math.sin(phi), sign = root & 256 ? -1 : 1;
      const offset = (random(seed, 15) - 0.5) * 0.16, f = (u + u * (1 - u) * offset) * (samples - 1);
      const col = Math.min(Math.floor(f), samples - 2), ix = (row * samples + col) * 4;
      const fc = f - col;
      const p0a = pathComponent(bytes, ix, 0), p0b = pathComponent(bytes, ix + 4, 0);
      const p1a = pathComponent(bytes, ix, 1), p1b = pathComponent(bytes, ix + 4, 1);
      const p2a = pathComponent(bytes, ix, 2), p2b = pathComponent(bytes, ix + 4, 2);
      const ps = v[88]!;
      const pt0 = lerp(p0a, p0b, fc) * ps, pt1 = lerp(p1a, p1b, fc) * ps, pt2 = lerp(p2a, p2b, fc) * ps;
      const tk = (samples - 1) / life * (1 + (1 - 2 * u) * offset) * ps;
      const tn0 = (p0b - p0a) * tk, tn1 = (p1b - p1a) * tk, tn2 = (p2b - p2a) * tk;
      const bias = v[75]! + (1 - v[79]!) * 4;
      x = x0 + c * sign * pt0 - s * pt2 + v[71]! * g + driftX;
      y = y0 + pt1 + bias * g + driftY;
      z = startZ + s * sign * pt0 + c * pt2;
      sx = c * sign * tn0 - s * tn2 + v[71]! * d; sy = tn1 + bias * d;
      vz = s * sign * tn0 + c * tn2;
    }
    if (v[87]) {
      const t = (phase + cycle * period + age * 0.5) * v[30]!;
      const lift = v[87] * Math.cos((0.9 * x - 1.2 * y) * v[29]! + t);
      z += age * lift; vz += lift;
    }
    const orbit = lerp(v[32]!, v[33]!, random(seed, 7));
    if (orbit) {
      const c = Math.cos(orbit * age), s = Math.sin(orbit * age);
      const nx = c * x - s * y, ny = s * x + c * y;
      const nsx = c * sx - s * sy - orbit * ny, nsy = s * sx + c * sy + orbit * nx;
      x = nx; y = ny; sx = nsx; sy = nsy;
    }
    const pullAmt = lerp(v[cellBase + 5]!, v[cellBase + 13]!, cellFrac);
    x = lerp(x, v[34]!, pullAmt); y = lerp(y, v[35]!, pullAmt);
    if (v[31] && y0 >= v[27]! && y < v[27]!) { y = v[27]!; sy = 0; }
    let radius = lerp(v[36]!, v[37]!, random(seed, 8));
    radius *= lerp(v[cellBase + 4]!, v[cellBase + 12]!, cellFrac) * v[53]! * (1 + (v[51]! - 1) * clamp01((0.8 - radius) * 2));
    const fade = lerp(v[cellBase + 3]!, v[cellBase + 11]!, cellFrac) * v[52]!;
    let alpha = fade * v[48]!;
    if (v[50]! > 0 && fade > 0.003 && fade < 1) {
      const weight = fade ** v[50]!;
      radius *= Math.sqrt(weight); alpha /= weight;
    }
    let radial = 0;
    if (v[90] && v[54]) {
      const a = v[54] === 1 ? sx : x, b = v[54] === 1 ? sy : y, c = v[54] === 1 ? vz : z;
      const dx = p.bxx * a + p.byx * b + p.bnx * c, dy = p.bxy * a + p.byy * b + p.bny * c, dz = p.bxz * a + p.byz * b + p.bnz * c;
      sx = dx * p.fxx + dy * p.fxy + dz * p.fxz; sy = dx * p.fyx + dy * p.fyy + dz * p.fyz;
      radial = Math.atan2(sy, sx);
    } else if (v[54] === 2) radial = Math.atan2(y, x);
    const rot = v[7] ? v[55]! : v[54] === 1 ? Math.atan2(sy, sx) : v[54] === 2 ? radial
      : lerp(v[40]!, v[41]!, random(seed, 10)) + age * lerp(v[42]!, v[43]!, random(seed, 11));
    frame.mark(p, x, y, z, radius, lerp(v[38]!, v[39]!, random(seed, 9)), rot, v[44]!,
      lerp(v[cellBase]!, v[cellBase + 8]!, cellFrac),
      lerp(v[cellBase + 1]!, v[cellBase + 9]!, cellFrac),
      lerp(v[cellBase + 2]!, v[cellBase + 10]!, cellFrac),
      alpha, v[45]!, v[46]!, v[49]!, v[47]!, random(seed, 13), u);
  }
}
