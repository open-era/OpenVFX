// Full-screen perspective shapes for screen.ceiling-swoop: the room ceiling being passed through, and the loft space above it.
import { defineShape } from '../core/define.ts';

/**
 * The room ceiling seen from below as the camera rises straight up toward it. The plaster panels, cracks and the torn
 * hole are all anchored in the ceiling plane, so they expand outward as p_height (the camera's distance to the plane)
 * shrinks to zero, and the hole swallows the frame as the camera passes through. c0 plaster face, c1 shaded plaster,
 * c2 fresh broken edge and cracks.
 */
export const swoopCeiling = defineShape({
  name: 'swoop-ceiling',
  about: 'A plastered ceiling plane seen from below with radial cracks around a jagged torn hole; tears open and passes the camera.',
  params: { height: 2, hole: 0.2, open: 1, cracks: 7, reach: 0.8, roll: 0, seed: 0, dim: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float H = p_height;
  if (H <= 0.02) return vec4(0.0);
  float invH = 1.0 / H;
  vec2 q = rot2(p_roll) * (uv * vec2(ASPECT, 1.0));
  float seed = PLAY * 37.0 + p_seed;
  vec2 hc = vec2((hash21(vec2(PLAY * 5.0, 1.0)) - 0.5) * 0.34, (hash21(vec2(PLAY * 9.0, 4.0)) - 0.5) * 0.26);
  vec2 qr = q - hc * invH;
  float rs = length(qr);
  vec2 dir = rs > 0.0001 ? qr / rs : vec2(1.0, 0.0);
  vec2 P = qr * H;
  float r = rs * H;
  float ang = atan(qr.y, qr.x);

  // Jagged hole edge, fixed in angular plane coordinates so it holds while the camera approaches.
  float j1 = vnoise(dir * 2.1 + vec2(seed, 2.7));
  float j2 = vnoise(dir * 5.3 + vec2(4.1, seed));
  float jag = 0.68 + 0.42 * j1 + 0.22 * j2;
  float holeR = p_hole * jag;
  float edge = r - holeR;
  float edgeUv = edge * invH;
  float cover = fill(-edgeUv);

  // Plaster surface: panelled boards with stucco mottle, receding and expanding as the camera rises.
  float panel = 1.35;
  vec2 pp = P / panel;
  vec2 pd = abs(fract(pp) - 0.5) * panel;
  float seam = min(pd.x, pd.y);
  float seamLine = 1.0 - smoothstep(0.0, max(0.018, PIXEL * H * 1.6), seam * invH);
  float tile = hash21(floor(pp) + vec2(seed));
  float mott = fbm(P * 1.8 + vec2(seed * 0.7));
  float fine = vnoise(P * 7.0 + vec2(3.1, seed));
  float shade = 0.14 + 0.42 * mott + 0.14 * fine + 0.22 * tile;
  float farShade = clamp(rs / (1.15 + 0.1 * p_open), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.04 + shade * 0.62 + 0.26 * farShade, 0.0, 1.0));
  col *= 1.0 - 0.34 * seamLine;

  // Radial cracks, one per angular sector plus short offset forks, no loop needed.
  float N = max(1.0, floor(p_cracks + 0.5));
  float sector = 6.2831853 / N;
  float s = (ang + seed) / sector;
  float id = floor(s);
  float f = (s - id - 0.5) * sector;
  float jit = (hash21(vec2(id, seed + 1.7)) - 0.5) * 0.52 * sector;
  float wob = (vnoise(vec2(r * 4.2, id * 2.9 + seed)) - 0.5) * 0.13
    + (vnoise(vec2(r * 9.5, id * 1.7 + 4.0)) - 0.5) * 0.05;
  float arc = (f - jit + wob) * max(r, 0.001);
  float reach = holeR + p_reach * (1.0 + 0.55 * p_open) * (0.55 + 0.65 * hash21(vec2(id, 6.1)));
  float span = clamp((r - holeR) / max(reach - holeR, 0.001), 0.0, 1.0);
  float hw = mix(0.034, 0.003, span * span);
  float dCrack = max(abs(arc) - hw, max(holeR - r, r - reach)) * invH;
  float crack = fillw(dCrack, 0.10) * step(0.001, p_reach);
  float dShade = max(abs(arc) - hw * 3.4, max(holeR - r, r - reach)) * invH;
  float crackShade = fillw(dShade, 0.20) * step(0.001, p_reach);

  float s2 = (ang + seed + 0.5 * sector) / sector;
  float id2 = floor(s2);
  float f2 = (s2 - id2 - 0.5) * sector;
  float jit2 = (hash21(vec2(id2, seed + 11.3)) - 0.5) * 0.62 * sector;
  float forkOn = step(0.52, hash21(vec2(id2, 15.1)));
  float wob2 = (vnoise(vec2(r * 5.3, id2 * 3.1 + seed)) - 0.5) * 0.14;
  float arc2 = (f2 - jit2 + wob2) * max(r, 0.001);
  float reach2 = holeR + p_reach * (0.42 + 0.42 * hash21(vec2(id2, 9.2))) * (0.5 + 0.5 * p_open);
  float dFork = max(abs(arc2) - 0.013, max(holeR - r, r - reach2)) * invH;
  float fork = fillw(dFork, 0.06) * forkOn * step(0.001, p_reach);
  crack = max(crack, fork * 0.85);
  col = mix(col, c1, 0.45 * crackShade);

  // Chipped rim of fresh plaster around the torn edge.
  float chip = vnoise(dir * 6.0 + vec2(seed * 1.3, 4.2)) * 0.6 + vnoise(dir * 13.0 + vec2(2.2, seed)) * 0.4;
  float rimW = 0.06 + 0.075 * chip;
  float rim = (1.0 - smoothstep(0.0, max(0.008, rimW * invH), max(edgeUv, 0.0))) * step(0.0, edge);
  float hot = clamp(rim * (0.5 + 0.4 * chip) + crack * 0.9, 0.0, 1.0);
  vec3 surface = mix(col, c2, hot);
  surface = inked(surface, -edgeUv * 1.6);

  // Hot spill of the break light along the torn edge, both onto the plaster and into the opening.
  float dim = step(0.5, p_dim);
  float spill = (1.0 - dim) * (0.16 + 0.26 * EDGE) * halo(abs(edgeUv), 0.16 + 0.04 * p_open);
  float baseA = cover * mix(1.0, 0.16, dim);
  float a = max(max(baseA, cover * hot), spill);
  vec3 rgb = mix(c2, surface, cover / max(a, 0.001));
  return vec4(rgb, a);
}`,
});

/**
 * The loft space above the ceiling: enclosed roof boarding crossed by heavy rafters, with a bright skylight opening
 * pouring light across the timber. c0 shaded timber, c1 lit boards and rafters, c2 the bright opening.
 */
export const swoopLoft = defineShape({
  name: 'swoop-loft',
  about: 'A roof interior above a room: boarded slopes and rafters around a bright skylight opening.',
  params: { height: 2.6, sky: 1, roll: 0, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float H = max(p_height, 0.25);
  float invH = 1.0 / H;
  vec2 q = rot2(p_roll) * (uv * vec2(ASPECT, 1.0));
  float seed = PLAY * 23.0 + 2.0;
  vec2 P = q * H + vec2((hash21(vec2(seed, 3.0)) - 0.5) * 0.4, 0.0);

  // Roof boarding laid in rows.
  float bw = 0.32;
  float row = P.y / bw;
  float fid = floor(row);
  float fy = (row - fid - 0.5) * bw;
  float seamD = bw * 0.5 - abs(fy);
  float seam = 1.0 - smoothstep(0.0, max(0.012, PIXEL * H * 1.5), seamD);
  float grain = fbm(vec2(P.x * 0.9 + fid * 1.71, P.y * 4.5 + fid * 0.6));
  float boardTone = hash21(vec2(fid, 1.31));

  // Skylight opening in the roof and the light spilling from it.
  float skyS = max(0.25, p_sky);
  vec2 sc = vec2(0.05 + (hash21(vec2(seed, 8.0)) - 0.5) * 0.3, 0.40);
  vec2 hs = vec2(0.68, 0.33) * skyS;
  vec2 lc = P - sc;
  vec2 sd = abs(lc) - hs;
  float skyD = max(sd.x, sd.y);
  float skyUv = skyD * invH;
  float glass = fillw(skyUv, 0.26);
  float leak = halo(max(skyUv, 0.0), 0.72 * skyS + 0.2);

  // Cross bars of the skylight frame.
  float barD = min(abs(abs(lc.x) - hs.x * 0.36), abs(lc.y - hs.y * 0.30)) - max(0.026, PIXEL * H * 0.9);
  float bars = fillw(barD * invH, 0.05) * glass;

  // Timber colour: c0 deep shade, c1 lit boards.
  vec3 timber = mix(c0, c1, clamp(0.18 + 0.5 * grain + 0.2 * boardTone + 0.28 * leak, 0.0, 1.0));
  timber *= 1.0 - 0.42 * seam;

  // Heavy rafters across the boards.
  float rw = 0.94;
  float rx = P.x / rw;
  float rid = floor(rx + 0.5);
  float rdx = (rx - rid) * rw;
  float bHalf = 0.115;
  float beamD = abs(rdx) - bHalf;
  float soft = max(0.012, PIXEL * H * 1.3);
  float beam = 1.0 - smoothstep(-soft, soft, beamD);
  float ridge = 1.0 - smoothstep(0.0, soft, abs(rdx + bHalf * 0.55) - 0.011);
  vec3 beamCol = mix(c0, c1, clamp(0.05 + 0.16 * leak + 0.22 * hash21(vec2(rid, 5.3)), 0.0, 0.55));
  beamCol = mix(beamCol, c1, 0.40 * ridge);
  vec3 col = mix(timber, beamCol, beam);

  // The bright opening and its frame bars.
  vec3 skyCol = c2 * (0.68 + 0.14 * vnoise(lc * 3.0 + vec2(seed)));
  col = mix(col, skyCol, glass * (1.0 - bars));
  col = mix(col, mix(c0, c1, 0.4), bars);

  // Soft bloom from the opening, only in soft themes.
  col += c2 * EDGE * 0.22 * halo(max(skyUv, 0.0), 0.55 * skyS + 0.15);

  // Gentle corner falloff so the frame reads as an enclosed roof space.
  float vig = clamp(1.0 - 0.32 * length(q), 0.45, 1.0);
  col *= vig * p_gain;
  return vec4(col, 1.0);
}`,
});
