// Shapes for tech.x-ray-belt-scanner: roller conveyor belt with X-ray scan beam, bouncing rubber duck in a tray, and squeak bursts.
import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };
type ExtrudeSolid = { readonly kind: 'extrude'; readonly outline: readonly (readonly [number, number])[]; readonly depth: number; readonly bevel?: number };

/** Adds an extruded box (with optional corner chamfer along X/Z) centered along away in [-halfD, +halfD]. */
function addDeck(positions: number[], indices: number[], cx: number, cz: number, hw: number, hh: number, ch: number, halfD: number): void {
  const ring: readonly (readonly [number, number])[] = [
    [cx - hw + ch, cz - hh], [cx + hw - ch, cz - hh],
    [cx + hw, cz - hh + ch], [cx + hw, cz + hh - ch],
    [cx + hw - ch, cz + hh], [cx - hw + ch, cz + hh],
    [cx - hw, cz + hh - ch], [cx - hw, cz - hh + ch],
  ];
  const n = ring.length;
  const front = positions.length / 3;
  for (let i = 0; i < n; i++) positions.push(ring[i]![0], -halfD, ring[i]![1]);
  const back = front + n;
  for (let i = 0; i < n; i++) positions.push(ring[i]![0], halfD, ring[i]![1]);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(front + i, back + k, front + k, front + i, back + i, back + k);
  }
  const fCenter = positions.length / 3;
  positions.push(cx, -halfD, cz);
  const bCenter = fCenter + 1;
  positions.push(cx, halfD, cz);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(fCenter, front + i, front + k);
    indices.push(bCenter, back + k, back + i);
  }
}

/** Adds a horizontal steel roller cylinder aligned along away in [-halfD, +halfD]. */
function addRoller(positions: number[], indices: number[], cx: number, cz: number, r: number, halfD: number, segments = 10): void {
  const front = positions.length / 3;
  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    positions.push(cx + Math.cos(a) * r, -halfD, cz + Math.sin(a) * r);
  }
  const back = front + segments;
  for (let i = 0; i < segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    positions.push(cx + Math.cos(a) * r, halfD, cz + Math.sin(a) * r);
  }
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    indices.push(front + i, back + k, front + k, front + i, back + i, back + k);
  }
  const fCenter = positions.length / 3;
  positions.push(cx, -halfD, cz);
  const bCenter = fCenter + 1;
  positions.push(cx, halfD, cz);
  for (let i = 0; i < segments; i++) {
    const k = (i + 1) % segments;
    indices.push(fCenter, front + i, front + k);
    indices.push(bCenter, back + k, back + i);
  }
}

/** Solid 3D conveyor belt deck and six steel rollers aligned with conveyorBelt shape coordinates. */
export const conveyorBeltSolid: CustomSolid = (() => {
  const positions: number[] = [];
  const indices: number[] = [];
  addDeck(positions, indices, 0, -0.22, 0.77, 0.095, 0.025, 0.32);
  for (let i = 0; i < 6; i++) {
    const rx = -0.6 + (1.2 * i) / 5;
    addRoller(positions, indices, rx, -0.37, 0.066, 0.3, 10);
  }
  return { kind: 'custom', positions, indices };
})();

/** Solid hollow U-shaped bevelled security bin tray aligned with rubberDuckTray. */
export const securityTraySolid: ExtrudeSolid = {
  kind: 'extrude',
  depth: 0.48,
  bevel: 0.012,
  outline: [
    [-0.47, -0.38], [0.47, -0.38], [0.56, -0.195], [0.56, -0.15],
    [0.46, -0.15], [0.41, -0.27], [-0.41, -0.27], [-0.46, -0.15],
    [-0.56, -0.15], [-0.56, -0.195],
  ],
};

/** Plush rounded 3D rubber duck toy profile aligned with rubberDuckTray. */
export const rubberDuckSolid: ExtrudeSolid = {
  kind: 'extrude',
  depth: 0.28,
  bevel: 0.028,
  outline: [
    [-0.22, -0.22], [0.16, -0.22], [0.27, -0.10], [0.28, 0.06],
    [0.31, 0.16], [0.46, 0.19], [0.46, 0.26], [0.32, 0.31],
    [0.25, 0.41], [0.14, 0.44], [0.02, 0.40], [-0.03, 0.29],
    [-0.08, 0.19], [-0.24, 0.17], [-0.37, 0.16], [-0.38, 0.06],
    [-0.33, -0.09],
  ],
};

/**
 * A horizontal security conveyor belt with moving tread slats, turning steel rollers underneath, and a glowing
 * vertical X-ray scan beam cast downward from a compact sliding emitter head seamlessly over U in 0..1.
 * c0 is the belt deck, rollers and emitter head (secondary), c1 the X-ray scan beam and moving roller seams (accent),
 * c2 the bright scan filament and roller bearing glints (core).
 */
export const conveyorBelt = defineShape({
  name: 'conveyor-belt',
  about: 'A horizontal roller conveyor belt with moving rubber seams, steel rollers and a sweeping X-ray scan beam.',
  params: { open: 1, speed: 2, beam: 1 },
  thin: '',
  glsl: `float boxD(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  vec2 p = uv;
  float px = max(PIXEL, 0.004);
  float spd = max(floor(p_speed + 0.5), 1.0);

  // Horizontal conveyor deck sitting across y = -0.30..-0.12, safely inside [-0.78, +0.78].
  float dDeck = boxD(p - vec2(0.0, -0.22), vec2(0.76, 0.085)) - 0.025;

  // Six steel rollers neatly aligned beneath the conveyor deck.
  float dRollers = 10.0;
  float dHubs = 10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float rx = mix(-0.6, 0.6, fi / 5.0);
    vec2 rp = p - vec2(rx, -0.37);
    float dr = length(rp) - max(0.068, 1.5 * px);
    dRollers = min(dRollers, dr);
    float ang = -U * 6.2831853 * spd + fi * 1.1;
    vec2 gp = rp - vec2(cos(ang), sin(ang)) * 0.028;
    dHubs = min(dHubs, length(gp) - max(0.022, 0.9 * px));
  }

  // Sweeping vertical X-ray scan beam cast downward from a small sliding scanner emitter cap.
  float scanX = 0.5 * sin(U * 6.2831853);
  float beamW = max(0.046 * clamp(p_beam, 0.3, 1.8), 1.4 * px);
  float dHead = boxD(p - vec2(scanX, 0.64), vec2(max(beamW * 2.1, 0.1), 0.042)) - 0.015;
  float dBed = min(min(dDeck, dRollers), dHead);

  // Moving tread seam ribs scrolling seamlessly left-to-right across the belt deck.
  float treadX = fract((p.x + 0.76) * 3.2 - U * spd);
  float seamLine = (1.0 - smoothstep(0.03, 0.18, abs(treadX - 0.5))) * step(abs(p.x), 0.72) * step(abs(p.y + 0.22), 0.075);

  float dBeam = boxD(p - vec2(scanX, 0.18), vec2(beamW, 0.44)) - 0.015;
  float dScanCore = boxD(p - vec2(scanX, 0.18), vec2(max(beamW * 0.34, 0.85 * px), 0.42));

  float edgeFade = 1.0 - smoothstep(0.78, 0.95, max(abs(uv.x), abs(uv.y)));
  float covBed = fillw(dBed, 0.1) * edgeFade;
  float covHub = fillw(dHubs, 0.09) * edgeFade;
  float covBeam = fillw(dBeam, max(beamW * 2.2, 0.1)) * edgeFade * mix(0.88, 0.52, EDGE);
  float covCore = fillw(dScanCore, 0.09) * edgeFade;
  float solidCov = max(max(covBed, covHub), max(covBeam, covCore));

  float beamBloom = EDGE * (0.58 + 0.2 * p_beam) * halo(max(dBeam, 0.0), beamW * 2.5 + 0.05) * edgeFade;
  float alpha = max(solidCov, beamBloom);

  // Bed & emitter head in c0 (secondary), moving tread seams & X-ray beam in c1 (accent), scan filament & hubs in c2 (core).
  vec3 bedRgb = mix(c0, c1, clamp(seamLine * 0.85, 0.0, 0.85));
  bedRgb = mix(bedRgb, c2, clamp(covHub * 0.85, 0.0, 0.85));
  vec3 beamRgb = mix(c1, c2, clamp(covCore * 0.78, 0.0, 0.78));

  vec3 rgb = mix(beamRgb, bedRgb, clamp(covBed, 0.0, 1.0));
  rgb = mix(rgb, beamRgb, clamp(max(covBeam * 0.62, covCore * 0.82) * (1.0 - covBed * 0.6), 0.0, 0.9));

  vec3 inkedRgb = inked(rgb, dBed * 1.25);
  vec3 solidRgb = mix(inkedRgb, beamRgb, clamp(max(covBeam * 0.45, covCore * 0.8) * (1.0 - covBed * 0.65), 0.0, 0.9));
  vec3 outRgb = mix(c1, solidRgb, clamp(solidCov / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * A cheerful rubber duck sitting in a bevelled security bin tray, with crisp squash-and-stretch and a warm
 * squeak light flash on every roller-seam bounce.
 * c0 is the bright rubber duck (primary), c1 the security bin tray and beak trim (secondary), c2 the squeak burst & highlight (core).
 */
export const rubberDuckTray = defineShape({
  name: 'rubber-duck-tray',
  about: 'A rubber duck riding in a bevelled security bin tray with squash-and-stretch and a squeak glow.',
  params: { open: 1, squash: 0, squeak: 0 },
  thin: '',
  glsl: `float boxD(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  // Crisp cartoon squash-and-stretch anchored near tray bottom (y = -0.34).
  float sq = clamp(p_squash, -0.22, 0.22);
  vec2 p = vec2(uv.x / (1.0 - sq * 0.55), (uv.y + 0.34) / (1.0 + sq * 0.65) - 0.34);
  float px = max(PIXEL, 0.004);

  // Bevelled security bin tray resting at y = -0.38..-0.18.
  float trayW = mix(0.46, 0.54, clamp((p.y + 0.36) / 0.18, 0.0, 1.0));
  float dTray = boxD(p - vec2(0.0, -0.28), vec2(trayW, 0.095)) - 0.024;
  float dTrayLip = boxD(p - vec2(0.0, -0.18), vec2(0.57, 0.028)) - 0.012;
  float dBin = min(dTray, dTrayLip);

  // Plump rubber duck body, cute upturned tail, round head and protruding bill facing +x.
  vec2 bodyP = (p - vec2(-0.04, -0.02)) * vec2(0.76, 1.08);
  float dBody = length(bodyP) - 0.255;
  vec2 tailP = p - vec2(-0.32, 0.11);
  float dTail = length(tailP * vec2(1.15, 1.35)) - 0.095;
  float dHead = length(p - vec2(0.14, 0.26)) - 0.19;
  float dDuckBody = smin(smin(dBody, dHead, 0.075), dTail, 0.055);

  // Protruding duck bill facing +x.
  float dBill = boxD((p - vec2(0.36, 0.23)) * vec2(1.0, 1.25), vec2(0.095, 0.055)) - 0.032;
  // Subtle wing contour arc on the side of the duck.
  float dWing = abs(length((p - vec2(-0.07, -0.01)) * vec2(0.85, 1.25)) - 0.13) - max(0.02, 0.9 * px);
  float dWingMask = max(dWing, p.y - 0.03);
  // Bright cheerful eye dot on the head.
  float dEye = length(p - vec2(0.21, 0.31)) - max(0.038, 1.15 * px);

  float dDuck = min(dDuckBody, dBill);
  float dAll = min(dBin, dDuck);

  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));
  float covBin = fillw(dBin, 0.1) * edgeFade;
  float covDuck = fillw(dDuckBody, 0.22) * edgeFade;
  float covBill = fillw(dBill, 0.1) * edgeFade;
  float covWing = fillw(dWingMask, 0.09) * edgeFade * covDuck;
  float covEye = fillw(dEye, 0.09) * edgeFade;
  float solidCov = max(max(covBin, covDuck), covBill);

  // Crisp squeak light halo that enhances rather than washes out the duck silhouette.
  float sqGlow = clamp(p_squeak, 0.0, 1.0);
  float bloom = EDGE * (0.38 + 0.42 * sqGlow) * halo(max(dDuck, 0.0), 0.14 + 0.09 * sqGlow) * edgeFade;
  float alpha = max(solidCov, bloom);

  // Duck body in c0 (primary), tray & bill in c1 (secondary), squeak glint & eye in c2 (core).
  float bellyLight = (1.0 - smoothstep(0.0, 0.34, length(p - vec2(0.08, 0.12))));
  vec3 duckRgb = mix(c0, c2, clamp((0.1 + 0.28 * sqGlow) * bellyLight, 0.0, 0.45));
  duckRgb = mix(duckRgb, mix(c0, c1, 0.45), clamp(covWing * 0.72, 0.0, 0.72));
  vec3 billRgb = mix(c1, c0, 0.25);
  vec3 binRgb = mix(c1, c2, 0.12 * smoothstep(-0.34, -0.16, p.y));

  vec3 rgb = binRgb;
  rgb = mix(rgb, billRgb, clamp(covBill, 0.0, 1.0));
  rgb = mix(rgb, duckRgb, clamp(covDuck, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(covEye * 0.92, 0.0, 0.92));

  vec3 inkedRgb = inked(rgb, dAll * 1.18);
  vec3 solidRgb = mix(inkedRgb, c2, covEye * 0.65);
  vec3 outRgb = mix(mix(c0, c2, 0.45), solidRgb, clamp(solidCov / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Expanding bounce ring and comic squeak-burst rays popping off the duck and tray edge seamlessly on every bounce.
 * c0 is the vibrant squeak ring and rays (accent), c1 the inner bounce flash (primary), c2 the crisp highlight (core).
 */
export const squeakWave = defineShape({
  name: 'squeak-wave',
  about: 'Expanding squeak-burst rings and radial comic ticks synced seamlessly to each roller bounce.',
  params: { open: 1, squeaks: 3 },
  thin: '',
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  vec2 p = uv;
  float px = max(PIXEL, 0.004);
  float nSq = clamp(floor(p_squeaks + 0.5), 2.0, 5.0);
  float ph = fract(U * nSq);
  float env = 1.0 - smoothstep(0.62, 0.9, ph);
  if (env <= 0.02) return vec4(0.0);

  // Expanding tray-edge bounce ring (bold in flat themes so even the squashed top/bottom stays solid in pixel).
  float rGrow = mix(0.28, 0.76, smoothstep(0.0, 0.74, ph));
  float rw = 0.13 * env;
  float minW = EDGE < 0.2 ? max(0.044, 2.2 * px) : 0.004;
  vec2 rp = (p - vec2(0.0, -0.26)) * vec2(0.86, 1.48);
  float dRing = rw > minW ? abs(length(rp) - rGrow) - rw * 0.5 : 10.0;

  // Three cheerful radial squeak-burst ticks popping out near the duck's beak (+x, +y).
  vec2 sp = p - vec2(0.38, 0.34);
  float dTicks = 10.0;
  float tickA = sin(clamp(ph / 0.72, 0.0, 1.0) * 3.14159265);
  float tW = max(0.04 * tickA, 1.25 * px);
  if (tickA > 0.14) {
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float a = mix(-0.42, 0.82, fi / 2.0);
      vec2 dir = vec2(cos(a), sin(a));
      float r0 = 0.09 + 0.14 * ph;
      float r1 = r0 + 0.2 * tickA;
      dTicks = min(dTicks, segD(sp, dir * r0, dir * r1) - tW);
    }
  }

  float edgeFade = 1.0 - smoothstep(0.78, 0.96, max(abs(uv.x), abs(uv.y)));
  float covRing = rw > minW ? fillw(dRing, max(rw * 1.8, 0.1)) * edgeFade : 0.0;
  float covTicks = tickA > 0.14 ? fillw(dTicks, 0.11) * edgeFade : 0.0;
  float solidCov = max(covRing, covTicks);

  float bloom = EDGE * 0.72 * env * halo(max(min(dRing, dTicks), 0.0), 0.14) * edgeFade;
  float alpha = max(solidCov, bloom);

  vec3 rgb = mix(c0, c1, clamp(covTicks * 0.35, 0.0, 0.35));
  rgb = mix(rgb, c2, clamp(solidCov * (0.18 + 0.35 * EDGE) * env, 0.0, 0.52));
  float inkD = min(dRing, dTicks) * max(1.0, 0.14 / max(max(rw, tW), 0.001));
  vec3 inkedRgb = inked(rgb, inkD);
  vec3 outRgb = mix(c0, inkedRgb, clamp(solidCov / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
