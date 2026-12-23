// Custom WGSL-portable shapes for tech.jet-bridge-accordion:
// - terminalWall: glass-and-mullion airport terminal facade with illuminated curtain panes and rotunda gate collar.
// - nestedTubes: 2..5 stepped telescoping boarding bridge sections with cabin windows, pleated accordion nose bellows, and lock flashes.
// - apronShadow: stretching cast shadow band beneath the extending tunnel with rolling dual-wheel drive bogie legs and tarmac guide line.
import { defineShape } from '../core/define.ts';

/** Glass airport terminal curtain wall with sunlit diagonal panes, steel mullions, and bridge rotunda collar. */
export const terminalWall = defineShape({
  name: 'jet-terminal-wall',
  about: 'A vertical glass airport terminal facade with steel mullions and rotunda collar: c0 glass facade, c1 diagonal sun gleam, c2 steel mullions & roof.',
  params: {
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 termOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float termBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Terminal building bay inset cleanly inside quad (x in [-0.62, 0.44], y in [-0.74, 0.74]).
  float dBuilding = termBox(uv - vec2(-0.10, 0.0), vec2(0.54, 0.74), 0.06);
  // Sloped terminal roof overhang jutting slightly right toward the tarmac.
  float dRoof = termBox(uv - vec2(-0.02, 0.68), vec2(0.66, 0.10), 0.04);
  // Cylindrical bridge rotunda connector collar mounted on the right face.
  float dCollar = termBox(uv - vec2(0.50, 0.08), vec2(0.18, 0.34), 0.06);
  float dAll = min(min(dBuilding, dRoof), dCollar);

  float haloA = (1.0 - S) * EDGE * 0.32 * halo(max(dAll, 0.0), 0.14);
  vec4 col = vec4(mix(c0, c1, 0.4), haloA);

  // Draw rotunda collar behind main wall lip.
  float colA = fillw(dCollar, 0.4);
  vec3 colC = mix(c2, c0, 0.32 * smoothstep(-0.24, 0.38, uv.y));
  col = termOver(vec4(inked(colC, dCollar), colA), col);

  // Main glazed curtain-wall building body.
  float bldA = fill(dBuilding);
  // Subtle gradient across glass panes + bright diagonal daylight reflection bars.
  float glassGrad = smoothstep(-0.7, 0.7, uv.y);
  vec3 glassC = mix(mix(c0, c2, 0.24), c0, 0.45 + 0.55 * glassGrad);
  float diag = (uv.x + 0.15) - uv.y * 0.52;
  float sheen1 = 1.0 - smoothstep(0.05, 0.14, abs(diag + 0.12));
  float sheen2 = 1.0 - smoothstep(0.02, 0.06, abs(diag - 0.18));
  glassC = mix(glassC, c1, clamp((sheen1 * 0.48 + sheen2 * 0.32) * mix(1.0, 0.85, S), 0.0, 0.88));

  // Crisp steel window mullion grid (2 horizontal transoms + 1 vertical mullion).
  float mW = max(0.036, 1.3 * px);
  float dMulH = min(abs(uv.y - 0.22), abs(uv.y + 0.24)) - mW;
  float dMulV = abs(uv.x + 0.10) - mW;
  float dFrame = max(-dBuilding - 0.08, dBuilding);
  float mulMask = max(fillw(min(dMulH, dMulV), 0.25), fillw(dFrame, 0.25));
  glassC = mix(glassC, c2, mulMask * 0.88);
  // Concrete base apron plinth along bottom of terminal wall.
  float plinth = step(uv.y, -0.52);
  glassC = mix(glassC, c2, plinth * 0.92);

  col = termOver(vec4(inked(glassC, dBuilding), bldA), col);

  // Sleek cantilevered roof fascia with bright edge gleam.
  float roofA = fillw(dRoof, 0.4);
  vec3 roofC = mix(c2, c1, 0.35 * smoothstep(0.62, 0.76, uv.y));
  col = termOver(vec4(inked(roofC, dRoof), roofA), col);

  return col;
}`,
});

/** 2..5 nested telescoping jet-bridge tube sections sliding out in sequence with accordion bellows nose and lock flashes. */
export const nestedTubes = defineShape({
  name: 'jet-nested-tubes',
  about: 'Stepped telescoping jet bridge tube sections sliding out along +x: c0 brushed tube shell, c1 cabin windows & lock flash, c2 bellows & floor rail.',
  params: {
    /** Number of nested sections (2..5, rounded). */
    sections: 3,
    /** Overall staggered extension progress from 0 (stowed) to 1 (fully locked open). */
    extend: 1,
    /** Active lock-clunk flash intensity right when sections snap home, 0..1. */
    clunk: 0,
    /** 1 for flat/pixel themes. */
    solid: 0,
  },
  glsl: `
vec4 tubeOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float tubeBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float nSec = clamp(floor(p_sections + 0.5), 2.0, 5.0);
  float ext = clamp(p_extend, 0.0, 1.0);
  float clk = clamp(p_clunk, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Tubes extend from x = -0.80 (terminal collar) out to x = +0.76 (leaving clean halo margin inside [-1, 1]).
  float xRoot = -0.80;
  float totalReach = 1.54;
  float segSpan = totalReach / nSec;

  vec4 col = vec4(0.0);
  // Draw from innermost leading section backward OR outermost first?
  // Draw outer sections first, then nested inner sections sliding OUT of them so stepped overlap & collars read cleanly!
  // Actually: drawing innermost (rightmost) first and outer sections ON TOP makes the outer sleeve visually swallow the inner tube!
  float prevEnd = xRoot;
  float starts[5];
  float ends[5];
  float flashes[5];
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float s0 = fi / nSec;
    float s1 = (fi + 1.0) / nSec;
    float localE = clamp((ext - s0) / max(s1 - s0, 1e-4), 0.0, 1.0);
    // Smooth ease-out slide for each individual nested section!
    float eased = 1.0 - (1.0 - localE) * (1.0 - localE) * (1.0 - localE);
    // Lock clunk flash fires right as localE hits 1.0!
    float fHit = exp(-pow(abs((ext - s1) * 14.0), 2.0)) * step(0.05, ext);
    float segLen = segSpan * (0.28 + 0.72 * eased);
    float xL = prevEnd - (i > 0 ? 0.06 : 0.0);
    float xR = xL + segLen;
    starts[i] = xL;
    ends[i] = xR;
    flashes[i] = fHit;
    if (fi < nSec) {
      prevEnd = xR;
    }
  }

  // Render from last (innermost nose) back to 0 (outermost root sleeve) so each outer section visibly sleeves over the next!
  for (int stepIdx = 0; stepIdx < 5; stepIdx++) {
    int rev = 4 - stepIdx;
    float fi = float(rev);
    float segOn = step(fi, nSec - 0.5);
    float xL = starts[rev];
    float xR = ends[rev];
    float cx = 0.5 * (xL + xR);
    float hw = max(0.5 * (xR - xL), 0.02);
    // Progressive stepped telescoping heights: outermost tallest (0.56), inner sections step down cleanly!
    float hh = 0.56 - fi * (0.22 / max(nSec, 2.0));
    float cy = 0.04;

    float dSec = tubeBox(uv - vec2(cx, cy), vec2(hw, hh), 0.055);
    float secA = fillw(dSec, 0.45) * segOn;

    // Subtle soft warm glow around the telescoping section in soft themes.
    float hA = (1.0 - S) * EDGE * 0.24 * halo(max(dSec, 0.0), 0.11) * segOn;
    col = tubeOver(vec4(mix(c0, c1, 0.35), hA), col);

    // Brushed metallic aluminum tube shading: top sunlit roof highlight, mid siding, lower structural floor beam.
    float yn = clamp((uv.y - (cy - hh)) / max(2.0 * hh, 0.1), 0.0, 1.0);
    vec3 shellC = mix(c0, c2, 0.28 * (1.0 - yn));
    // Subtle vertical corrugated aluminum panel seams along the tube body.
    float panelRib = 0.5 + 0.5 * sin((uv.x - xL) * 46.0);
    shellC = mix(shellC, mix(c0, c1, 0.35), 0.10 * panelRib * (1.0 - S));
    // Lower dark structural steel floor chassis rail.
    float floorRail = step(yn, 0.22);
    shellC = mix(shellC, c2, floorRail * 0.85);
    // Top white-lit roof bevel.
    float roofBevel = step(0.86, yn);
    shellC = mix(shellC, mix(c0, c1, 0.55), roofBevel * 0.72);

    // Illuminated horizontal passenger cabin window strip running along each tube section!
    float dWin = tubeBox(uv - vec2(cx, cy + hh * 0.14), vec2(max(hw - 0.055, 0.01), hh * 0.24), 0.025);
    float winA = fillw(dWin, 0.25);
    // Window mullion dividers inside the glowing cabin window band.
    float wMullion = step(0.86, fract((uv.x - xL) * 5.5));
    vec3 winC = mix(c1, mix(c0, c2, 0.5), wMullion * 0.72);
    shellC = mix(shellC, winC, winA * 0.92);

    // Pleated rubber accordion canvas bellows canopy on the leading nose tip of the final section!
    float isLead = step(nSec - 1.5, fi);
    float bellowsMask = smoothstep(xR - 0.16, xR - 0.12, uv.x) * isLead;
    float pleats = 0.5 + 0.5 * sin((uv.x - xR) * 76.0);
    vec3 bellowsC = mix(c2, c0, 0.18 + 0.24 * pleats);
    shellC = mix(shellC, bellowsC, bellowsMask * 0.95);

    // Thick rubber gasket collar ring at the right lip of each outer sleeve where the next tube slides out!
    float dCollar = abs(uv.x - (xR - 0.025)) - max(0.025, 1.1 * px);
    float collarMask = fillw(dCollar, 0.22) * step(dSec + 0.01, 0.0);
    float fl = max(flashes[rev], clk * 0.45);
    vec3 collarC = mix(c2, c1, clamp(0.25 + 0.75 * fl, 0.0, 1.0));
    shellC = mix(shellC, collarC, collarMask * 0.92);

    col = tubeOver(vec4(inked(shellC, dSec), secA), col);

    // Crisp bright vertical lock-clunk flash gleam right on the seam collar when this section snaps home!
    float dFlash = tubeBox(uv - vec2(xR - 0.02, cy), vec2(0.032 + 0.025 * fl, hh * 1.14), 0.025);
    float flashA = max(fillw(dFlash, 0.25), (1.0 - S) * EDGE * 0.75 * halo(max(dFlash, 0.0), 0.12)) * step(0.12, fl) * fl * segOn;
    col = tubeOver(vec4(c1, clamp(flashA, 0.0, 1.0)), col);
  }

  return col;
}`,
});

/** Stretching cast shadow beneath the telescoping bridge, rolling drive bogie column/wheels, and painted apron line. */
export const apronShadow = defineShape({
  name: 'jet-apron-shadow',
  about: 'The cast shadow stretching across the airport apron beneath the extending bridge plus rolling drive bogie: c0 cast shadow, c1 tarmac guide stripe, c2 bogie & highlight.',
  params: {
    /** Horizontal shadow extension from left (-0.80) to right (+0.76), matching the bridge nose, 0..1. */
    reach: 1,
    /** Shadow thickness & boldness multiplier, 0.35..1.75. */
    depth: 1,
    /** 1 for flat/pixel themes. */
    solid: 0,
    /** 0 draws shadow, guide stripe and bogie; 1 draws ground shadow and guide stripe only. */
    mode: 0,
  },
  glsl: `
vec4 shdOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float shdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rch = clamp(p_reach, 0.08, 1.0);
  float dp = clamp(p_depth, 0.3, 1.9);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Stretching shadow runs from x = -0.80 out to current bridge nose xEnd!
  float xL = -0.80;
  float xEnd = mix(-0.46, 0.76, rch);
  float cx = 0.5 * (xL + xEnd);
  float hw = max(0.5 * (xEnd - xL), 0.08);
  float hh = clamp(0.21 * (0.62 + 0.38 * dp), 0.11, 0.30);

  // Painted airport apron lead-in guide stripe running along the tarmac ahead of the bridge!
  float dGuide = shdBox(uv - vec2(-0.02, -0.44), vec2(0.76, max(0.038, 1.3 * px)), 0.015);
  float guideA = fillw(dGuide, 0.25);
  vec4 col = vec4(c1, guideA * mix(0.75, 0.94, S));

  // Prominent cast shadow pool stretching smoothly beneath the extending tunnel sections.
  float dShadow = shdBox(uv - vec2(cx, -0.44), vec2(hw, hh), hh * 0.65);
  float shadowA = max(fillw(dShadow, 0.55) * mix(0.84, 0.96, S), (1.0 - S) * EDGE * 0.42 * halo(max(dShadow, 0.0), 0.14));
  vec3 shdC = mix(c0, c2, 0.16 * smoothstep(-0.68, -0.20, uv.y));
  col = shdOver(vec4(mix(shdC, inked(shdC, dShadow), S * 0.6), clamp(shadowA, 0.0, 1.0)), col);

  // Rolling vertical telescopic drive-bogie support column & twin rubber wheels riding near the leading section!
  if (p_mode < 0.5) {
    float bogieX = xEnd - 0.16;
    float dLeg = shdBox(uv - vec2(bogieX, 0.14), vec2(0.055, 0.48), 0.02);
    float dAxle = shdBox(uv - vec2(bogieX, -0.34), vec2(0.13, 0.055), 0.025);
    float dWheelL = length(uv - vec2(bogieX - 0.09, -0.38)) - 0.095;
    float dWheelR = length(uv - vec2(bogieX + 0.09, -0.38)) - 0.095;
    float dBogie = min(min(dLeg, dAxle), min(dWheelL, dWheelR));
    float bogieA = fillw(dBogie, 0.35);

    vec3 bogieC = mix(c0, c2, 0.42 * step(-0.24, uv.y));
    // Bright hubcap dots on the twin drive wheels.
    float dHubs = min(length(uv - vec2(bogieX - 0.09, -0.38)), length(uv - vec2(bogieX + 0.09, -0.38))) - max(0.036, 1.1 * px);
    bogieC = mix(bogieC, c1, fillw(dHubs, 0.2) * 0.9);
    col = shdOver(vec4(inked(bogieC, dBogie), bogieA), col);
  }

  return col;
}`,
});

export interface CustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

function addBox(pos: number[], idx: number[], cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void {
  const x0 = cx - hx, x1 = cx + hx;
  const y0 = cy - hy, y1 = cy + hy;
  const z0 = cz - hz, z1 = cz + hz;
  const faces: readonly [number, number, number, number, number, number, number, number, number, number, number, number][] = [
    [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1], // front (-y)
    [x1, y1, z0, x0, y1, z0, x0, y1, z1, x1, y1, z1], // back (+y)
    [x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1], // right (+x)
    [x0, y1, z0, x0, y0, z0, x0, y0, z1, x0, y1, z1], // left (-x)
    [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], // top (+z)
    [x0, y1, z0, x1, y1, z0, x1, y0, z0, x0, y0, z0], // bottom (-z)
  ];
  for (const f of faces) {
    const base = pos.length / 3;
    pos.push(...f);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** Solid 3D airport terminal bay, cantilevered roof fascia and rotunda collar. */
export function buildTerminalSolid(wallW: number, wallH: number, depth: number): CustomSolid {
  const pos: number[] = [];
  const idx: number[] = [];
  const hd = depth * 0.5;
  // Main building bay matching uv [-0.10, 0], half [0.54, 0.74]
  addBox(pos, idx, -0.10 * wallW, 0, 0, 0.52 * wallW, hd, 0.71 * wallH);
  // Concrete plinth base
  addBox(pos, idx, -0.10 * wallW, 0, -0.63 * wallH, 0.55 * wallW, hd * 1.04, 0.11 * wallH);
  // Overhanging cantilevered roof fascia
  addBox(pos, idx, -0.02 * wallW, 0, 0.68 * wallH, 0.64 * wallW, hd * 1.12, 0.095 * wallH);
  // Rotunda bridge collar on the right wall
  addBox(pos, idx, 0.49 * wallW, 0, 0.08 * wallH, 0.16 * wallW, hd * 0.86, 0.32 * wallH);
  return { kind: 'custom', positions: pos, indices: idx };
}

/** One solid 3D telescoping boarding-bridge sleeve with floor beam, roof shell, end frames and recessed window channel. */
export function buildTubeSectionSolid(len: number, halfH: number, halfD: number, isLead: boolean): CustomSolid {
  const pos: number[] = [];
  const idx: number[] = [];
  const hx = len * 0.5;
  const floorH = halfH * 0.24;
  const roofH = halfH * 0.18;
  // Lower structural floor chassis slab
  addBox(pos, idx, 0, 0, -halfH + floorH, hx, halfD, floorH);
  // Upper overhanging roof canopy
  addBox(pos, idx, 0, 0, halfH - roofH, hx, halfD * 1.03, roofH);
  // Inner core spine recessed in depth so window bay glows cleanly from both sides
  addBox(pos, idx, 0, 0, 0, hx * 0.96, halfD * 0.22, halfH * 0.62);
  // End structural corner mullions framing the recessed passenger window channel
  const postW = Math.min(0.055, hx * 0.16);
  const postD = halfD * 0.24;
  const winH = halfH * 0.62;
  addBox(pos, idx, -hx + postW, -halfD + postD, 0, postW, postD, winH);
  addBox(pos, idx, -hx + postW, halfD - postD, 0, postW, postD, winH);
  addBox(pos, idx, hx - postW, -halfD + postD, 0, postW, postD, winH);
  addBox(pos, idx, hx - postW, halfD - postD, 0, postW, postD, winH);
  // Gasket collar frame at leading nose lip, or pleated accordion canopy on the final docking section
  if (isLead) {
    const pleatX = hx + 0.015;
    addBox(pos, idx, pleatX, 0, 0, 0.045, halfD * 1.08, halfH * 1.06);
  } else {
    addBox(pos, idx, hx - 0.018, 0, halfH - roofH * 0.6, 0.025, halfD * 1.08, roofH * 0.9);
    addBox(pos, idx, hx - 0.018, 0, -halfH + floorH * 0.6, 0.025, halfD * 1.08, floorH * 0.9);
  }
  return { kind: 'custom', positions: pos, indices: idx };
}

/** Rolling telescopic drive-bogie support leg, cross-axle and twin wheel assemblies under the leading bridge section. */
export function buildBogieSolid(legH: number, halfD: number): CustomSolid {
  const pos: number[] = [];
  const idx: number[] = [];
  const colH = legH * 0.5;
  // Vertical support column (origin at bottom wheel contact z = 0)
  addBox(pos, idx, 0, 0, colH + 0.08, 0.042, 0.055, colH);
  // Horizontal wheel carriage beam across bridge depth
  addBox(pos, idx, 0, 0, 0.095, 0.075, halfD * 0.85, 0.042);
  // Four rubber wheels (twin left/right pairs across the bridge depth)
  const wheelY = halfD * 0.68;
  for (const sy of [-1, 1]) {
    for (const sx of [-1, 1]) {
      addBox(pos, idx, sx * 0.068, sy * wheelY, 0.075, 0.052, 0.042, 0.075);
    }
  }
  return { kind: 'custom', positions: pos, indices: idx };
}
