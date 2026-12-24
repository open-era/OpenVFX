import { defineShape } from '../core/define.ts';

// The snowbank's elevation profile and side silhouette, shared by the 3D drift mesh, its flat fallback,
// and the cast shadow. x runs along the bank in bank-height units, z is height above the snow.
export const BANK_HALF = 0.85;
export const BANK_DEPTH = 0.5;

export function bankProfile(x: number): number {
  const a = Math.min(1, Math.abs(x) / BANK_HALF);
  return Math.pow(Math.max(1 - a * a, 0), 0.78) * (0.8 + 0.2 * Math.cos(2.0 * x + 0.5));
}

const SDF = `
float sdBox2(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float ellSd(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
`;

const BANK = `
float bankProfile(float x) {
  float a = clamp(abs(x) / 0.85, 0.0, 1.0);
  float hump = pow(max(1.0 - a * a, 0.0), 0.78);
  return hump * (0.80 + 0.20 * cos(2.0 * x + 0.5));
}
float bankSide(vec2 p) {
  float top = p.y - bankProfile(p.x);
  float side = abs(p.x) - 0.85;
  return max(max(top, side), -p.y);
}
`;

// A woolly sheep in side view, facing +x. p.x runs tail to nose, p.y is height above the hooves (0..~0.96).
// pose lowers the head to graze. The same outline draws the standing sheep and its cast shadow.
const SHEEP = `
float sheepSide(vec2 p, float pose) {
  float d = ellSd(p - vec2(0.0, 0.60), vec2(0.46, 0.27));
  d = min(d, length(p - vec2(-0.34, 0.74)) - 0.155);
  d = min(d, length(p - vec2(-0.13, 0.85)) - 0.165);
  d = min(d, length(p - vec2(0.10, 0.86)) - 0.165);
  d = min(d, length(p - vec2(0.31, 0.76)) - 0.155);
  d = min(d, length(p - vec2(-0.40, 0.52)) - 0.150);
  d = min(d, length(p - vec2(0.37, 0.50)) - 0.145);
  d = min(d, length(p - vec2(-0.20, 0.43)) - 0.150);
  d = min(d, length(p - vec2(0.13, 0.42)) - 0.150);
  d = min(d, length(p - vec2(-0.55, 0.60)) - 0.095);
  vec2 hc = vec2(mix(0.58, 0.66, pose), mix(0.78, 0.42, pose));
  vec2 nc = vec2(mix(0.44, 0.55, pose), mix(0.70, 0.55, pose));
  d = min(d, ellSd(p - nc, vec2(0.17, 0.16)));
  d = min(d, ellSd(p - hc, vec2(0.145, 0.11)));
  vec2 e1 = rot2(-0.55) * (p - (hc + vec2(-0.03, 0.10)));
  d = min(d, ellSd(e1, vec2(0.085, 0.036)));
  vec2 e2 = rot2(0.60) * (p - (hc + vec2(0.10, 0.07)));
  d = min(d, ellSd(e2, vec2(0.085, 0.036)));
  d = min(d, sdBox2(p - vec2(-0.31, 0.21), vec2(0.034, 0.21)));
  d = min(d, sdBox2(p - vec2(-0.19, 0.19), vec2(0.032, 0.19)));
  d = min(d, sdBox2(p - vec2(0.16, 0.21), vec2(0.034, 0.21)));
  d = min(d, sdBox2(p - vec2(0.27, 0.19), vec2(0.032, 0.19)));
  return max(d, -p.y);
}
`;

export const sunsetSun = defineShape({
  name: 'snowbank-sunset-sun',
  about: 'A low setting sun with a hot core, a reddened lower limb, thin haze bands and a soft halo.',
  params: { sink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 1.04);
  float r = length(q);
  float d = r - 0.74;
  float hot = 1.0 - smoothstep(0.0, 0.62, r);
  vec3 body = mix(c0, c1, hot);
  body = mix(body, c0 * 0.72, smoothstep(0.10, 0.92, -uv.y));
  body = mix(body, c2, 0.22 * smoothstep(0.30, 0.95, uv.y + 0.15 * uv.x));
  float b1 = abs(uv.y + 0.22 - 0.05 * uv.x);
  float b2 = abs(uv.y + 0.40 + 0.04 * uv.x);
  float haze = (1.0 - smoothstep(0.025, 0.075, b1)) + 0.6 * (1.0 - smoothstep(0.018, 0.055, b2));
  body = mix(body, c1, 0.45 * clamp(haze, 0.0, 1.0));
  float a = fillw(d, 0.45);
  if (EDGE > 0.2) a = max(a, (0.40 - 0.10 * clamp(p_sink, 0.0, 1.0)) * EDGE * halo(max(d, 0.0), 0.15));
  return vec4(inked(body, d * 1.5), a);
}`,
});

export const snowField = defineShape({
  name: 'snowbank-field',
  about: 'A broad wind-rippled snowfield lit warm from the low sun on one side and cooling to blue shade on the other.',
  params: { dusk: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float s = p_seed;
  float n1 = vnoise(uv * vec2(2.2, 2.6) + vec2(s * 9.0, s * 4.0) + PLAY * 3.0);
  float n2 = vnoise(uv * vec2(5.8, 6.4) - vec2(s * 5.0, 0.0));
  float edge = length(uv * vec2(0.94, 1.0)) - 0.84 + 0.08 * (n1 - 0.5) + 0.04 * (n2 - 0.5);
  float lit = clamp(0.66 - 0.42 * uv.x - 0.06 * uv.y + 0.28 * (n1 - 0.5) + 0.12 * (n2 - 0.5), 0.0, 1.0);
  vec3 snow = mix(c1, c0, smoothstep(0.10, 0.68, lit));
  float rip = vnoise(vec2(uv.x * 2.6 + 0.5 * sin(uv.y * 3.6 + s * 6.0), uv.y * 7.5 + s * 4.0));
  float ridge = smoothstep(0.42, 0.78, rip);
  float trough = 1.0 - smoothstep(0.18, 0.46, rip);
  snow *= 0.90 + 0.15 * ridge - 0.07 * trough;
  float warm = smoothstep(0.34, 0.94, lit) * (0.76 + 0.24 * (1.0 - p_dusk));
  snow = mix(snow, c2, 0.55 * warm);
  float cool = smoothstep(0.46, 0.94, -lit + 0.40 + 0.22 * p_dusk + 0.22 * (n2 - 0.5));
  snow = mix(snow, c1, 0.36 * cool);
  float drift = vnoise(P * vec2(2.2, 4.6) + vec2(s * 6.0, PLAY * 5.0));
  snow *= 0.95 + 0.10 * drift;
  vec2 cell = P * vec2(4.2, 6.2) + vec2(s * 17.0, s * 9.0);
  vec2 ci = floor(cell);
  vec2 cf = fract(cell) - 0.5;
  float pick = hash21(ci);
  float tw = 0.55 + 0.45 * sin(T * 2.4 + pick * 6.2831);
  float spark = (1.0 - smoothstep(0.03, 0.11, length(cf))) * step(0.86, pick) * tw;
  snow = mix(snow, mix(c0, c2, 0.5), 0.75 * spark);
  return vec4(snow, fillw(edge, 1.5));
}`,
});

export const snowbankSide = defineShape({
  name: 'snowbank-side',
  about: 'The windblown snowbank in side view: a sculpted drift with warm sunset light on its sunward slope and a cool blue foot.',
  params: { dusk: 0, seed: 0 },
  glsl: `${BANK}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 1.02, (uv.y + 1.0) * 0.56 - 0.03);
  float d = bankSide(p);
  float duv = d * 1.38;
  float x = p.x;
  float z = p.y;
  float h = bankProfile(x);
  float lit = clamp(0.62 - 0.40 * (x / 0.85) + 0.40 * (z - 0.30), 0.0, 1.0);
  vec3 snow = mix(c1, c0, smoothstep(0.18, 0.80, lit));
  float strata = 0.5 + 0.5 * sin(z * 8.5 + 1.2 * sin(x * 2.6 + p_seed * 5.0));
  snow *= 0.90 + 0.17 * strata;
  float crest = smoothstep(-0.20, -0.01, z - h);
  float warm = smoothstep(0.36, 0.94, lit) * (0.84 + 0.16 * (1.0 - p_dusk));
  snow = mix(snow, c2, 0.62 * warm);
  snow = mix(snow, c2, 0.55 * crest * (0.35 + 0.65 * lit));
  snow = mix(snow, c1, 0.40 * (1.0 - smoothstep(0.0, 0.16, z)));
  return vec4(inked(snow, duv), fill(duv));
}`,
});

export const snowbankShadow = defineShape({
  name: 'snowbank-cast',
  about: 'The cast shadow of the snowbank, sheared and stretched across the snow as the sun sinks, with a soft penumbra.',
  params: { size: 1, bx: 0, by: 0, stretch: 1, sy: 0.62, slant: 0.12, soft: 0.03, dusk: 0, shade: 0.9 },
  glsl: `${BANK}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 q = P / max(p_size, 1e-4) + vec2(p_bx, p_by);
  float c = cos(p_slant), s = sin(p_slant);
  float a = q.x * c + q.y * s;
  float b = -q.x * s + q.y * c;
  float z = -b / max(p_sy, 1e-4);
  float x = a - p_stretch * z;
  float dl = bankSide(vec2(x, z));
  dl += (vnoise(vec2(x * 3.2, z * 5.5) + PLAY * 7.0) - 0.5) * 0.022;
  float tall = clamp(z, 0.0, 1.0);
  float blur = p_soft * (0.40 + 0.65 * tall + 0.45 * p_dusk);
  float cover = smoothstep(blur, -blur, dl);
  vec3 tone = mix(c0, c1, 0.06 + 0.16 * tall) * mix(0.58, 0.44, p_dusk);
  tone = mix(tone, c2, 0.10 * cover * (1.0 - 0.35 * p_dusk) * (1.0 - 0.5 * tall));
  tone *= mix(0.84, 1.0, p_shade);
  float duv = dl * p_size * 0.5 * (1.0 / max(SIZE.x, 1e-4) + 1.0 / max(SIZE.y, 1e-4));
  float alpha = EDGE > 0.2 ? cover : fillw(duv, 0.22);
  return vec4(tone, alpha);
}`,
});

export const sheepFigure = defineShape({
  name: 'snowbank-sheep',
  about: 'A woolly sheep in side view, lit warm along its back from the low sun, standing or grazing with its head lowered.',
  params: { pose: 0, seed: 0 },
  glsl: `${SDF}${SHEEP}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 0.96, (uv.y + 1.0) * 0.56 - 0.03);
  float d = sheepSide(p, p_pose);
  float duv = d * 1.41;
  float lit = clamp(0.62 - 0.46 * (p.x + 0.02) + 0.40 * (p.y - 0.52), 0.0, 1.0);
  vec3 fleece = mix(c1, c0, smoothstep(0.20, 0.80, lit));
  float curl = vnoise(p * vec2(9.5, 11.5) + p_seed * 7.0);
  fleece *= 0.84 + 0.28 * curl;
  float rim = smoothstep(0.58, 0.96, lit);
  fleece = mix(fleece, c2, 0.52 * rim);
  float leg = 1.0 - smoothstep(0.30, 0.38, p.y);
  float face = smoothstep(0.46, 0.54, p.x) * smoothstep(0.60, 0.68, p.y);
  fleece = mix(fleece, mix(c1, c0, 0.10) * 0.55, 0.88 * max(leg, face));
  float hcY = mix(0.80, 0.50, p_pose);
  float eye = length((p - vec2(0.64, hcY)) * vec2(1.0, 1.2)) - 0.022;
  fleece = mix(fleece, c1 * 0.45, fillw(eye, 0.05));
  return vec4(inked(fleece, duv), fill(duv));
}`,
});

export const sheepShadow = defineShape({
  name: 'snowbank-sheep-cast',
  about: 'A woolly sheep cast shadow, its rounded body, ears and long legs stretched into a long dark silhouette across the snow.',
  params: { size: 1, bx: 0, by: 0, stretch: 1, sy: 0.5, slant: 0.12, soft: 0.036, dusk: 0, shade: 0.9, pose: 0 },
  glsl: `${SDF}${SHEEP}
vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  vec2 q = P / max(p_size, 1e-4) + vec2(p_bx, p_by);
  float c = cos(p_slant), s = sin(p_slant);
  float a = q.x * c + q.y * s;
  float b = -q.x * s + q.y * c;
  float z = -b / max(p_sy, 1e-4);
  float x = a - p_stretch * z;
  float dl = sheepSide(vec2(x, z), p_pose);
  dl += (vnoise(vec2(x * 5.0, z * 6.5) + PLAY * 5.0) - 0.5) * 0.016;
  float tall = clamp(z, 0.0, 1.0);
  float blur = p_soft * (0.45 + 0.60 * tall + 0.30 * p_dusk);
  float cover = smoothstep(blur, -blur, dl);
  vec3 tone = mix(c0, c1, 0.10 + 0.22 * tall) * mix(0.62, 0.48, p_dusk);
  tone = mix(tone, c2, 0.12 * cover * (1.0 - 0.35 * p_dusk) * (1.0 - 0.5 * tall));
  tone *= mix(0.84, 1.0, p_shade);
  float duv = dl * p_size * 0.5 * (1.0 / max(SIZE.x, 1e-4) + 1.0 / max(SIZE.y, 1e-4));
  float alpha = EDGE > 0.2 ? cover : fillw(duv, 0.22);
  return vec4(tone, alpha);
}`,
});

// ------------------------------------------------------------------ the 3D snowbank drift solid

const RINGS = 5;
const AROUND = 28;

function buildBankGeometry(): { positions: number[]; normals: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const foot = (j: number, r: number): [number, number] => {
    const th = (j / AROUND) * Math.PI * 2;
    const mod = 1 + 0.045 * Math.cos(3 * th + 0.6) + 0.025 * Math.cos(5 * th - 0.4);
    return [Math.cos(th) * mod * BANK_HALF * r, Math.sin(th) * mod * BANK_DEPTH * r];
  };
  const heightAt = (x: number, y: number, boundary: boolean): number => {
    if (boundary) return 0;
    const denom = Math.max(1 - (x / BANK_HALF) ** 2, 1e-4);
    const dy = BANK_DEPTH * Math.sqrt(denom);
    const ny = Math.max(-1, Math.min(1, y / Math.max(dy, 1e-4)));
    return bankProfile(x) * Math.pow(Math.max(1 - ny * ny, 0), 0.55);
  };
  // Top centre vertex.
  positions.push(0, 0, bankProfile(0));
  const ring = (i: number, j: number): number => 1 + (i - 1) * AROUND + (((j % AROUND) + AROUND) % AROUND);
  for (let i = 1; i <= RINGS; i += 1) {
    const r = i / RINGS;
    for (let j = 0; j < AROUND; j += 1) {
      const [x, y] = foot(j, r);
      positions.push(x, y, heightAt(x, y, i === RINGS));
    }
  }
  // Bottom centre and duplicated ground boundary ring.
  const bCentre = positions.length / 3;
  positions.push(0, 0, 0);
  const bRing0 = positions.length / 3;
  for (let j = 0; j < AROUND; j += 1) {
    const [x, y] = foot(j, 1);
    positions.push(x, y, 0);
  }
  for (let j = 0; j < AROUND; j += 1) indices.push(0, ring(1, j), ring(1, j + 1));
  for (let i = 1; i < RINGS; i += 1) {
    for (let j = 0; j < AROUND; j += 1) {
      const i0 = ring(i, j), i1 = ring(i, j + 1), o0 = ring(i + 1, j), o1 = ring(i + 1, j + 1);
      indices.push(o0, o1, i1, o0, i1, i0);
    }
  }
  for (let j = 0; j < AROUND; j += 1) {
    indices.push(bCentre, bRing0 + ((j + 1) % AROUND), bRing0 + j);
  }
  // Smooth normals averaged from the incident faces.
  const count = positions.length / 3;
  const normals = new Array<number>(count * 3).fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] ?? 0, b = indices[t + 1] ?? 0, c = indices[t + 2] ?? 0;
    const ax = positions[a * 3] ?? 0, ay = positions[a * 3 + 1] ?? 0, az = positions[a * 3 + 2] ?? 0;
    const bx = positions[b * 3] ?? 0, by = positions[b * 3 + 1] ?? 0, bz = positions[b * 3 + 2] ?? 0;
    const cx = positions[c * 3] ?? 0, cy = positions[c * 3 + 1] ?? 0, cz = positions[c * 3 + 2] ?? 0;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      const k = v * 3;
      normals[k] = (normals[k] ?? 0) + nx;
      normals[k + 1] = (normals[k + 1] ?? 0) + ny;
      normals[k + 2] = (normals[k + 2] ?? 0) + nz;
    }
  }
  for (let v = 0; v < count; v += 1) {
    const nx = normals[v * 3] ?? 0, ny = normals[v * 3 + 1] ?? 0, nz = normals[v * 3 + 2] ?? 0;
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[v * 3] = nx / len; normals[v * 3 + 1] = ny / len; normals[v * 3 + 2] = nz / len;
  }
  return { positions, normals, indices };
}

const bankBuilt = buildBankGeometry();
export const snowbankGeometry = {
  kind: 'custom' as const,
  positions: bankBuilt.positions,
  normals: bankBuilt.normals,
  indices: bankBuilt.indices,
};
