// Shapes for ui.matchmaking-orbit-ring: rounded gatehouse arch with hinged twin doors, ticked orbit track, and circling dots with curved trails.
import { defineShape } from '../core/define.ts';

/** Rounded gatehouse arch with crisp arch frame, keystone gem, threshold sill and twin doors that swing open as `shut` drops to 0. */
export const gatehouseArch = defineShape({
  name: 'gatehouse-arch',
  about: 'A rounded gatehouse arch with keystone accent and twin inner doors that swing open on release.',
  params: { scale: 0.72, shut: 1, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = max(0.001, p_scale);
  float on = smoothstep(0.025, 0.085, s);
  vec2 q = uv / s;
  float archR = 0.58;
  float archCy = 0.16;
  float baseY = -0.58;
  float dCirc = length(vec2(q.x, max(q.y - archCy, 0.0))) - archR;
  float dArchOuter = max(dCirc, baseY - q.y);
  float frameW = 0.16;
  float inR = archR - frameW;
  float dInCirc = length(vec2(q.x, max(q.y - archCy, 0.0))) - inR;
  float dInOpen = max(dInCirc, (baseY + 0.07) - q.y);
  vec2 sillQ = abs(q - vec2(0.0, baseY + 0.035)) - vec2(archR + 0.09, 0.055);
  float dSill = length(max(sillQ, 0.0)) + min(max(sillQ.x, sillQ.y), 0.0);
  float dFrame = min(max(dArchOuter, -dInOpen), dSill);
  // Twin hinged gate doors inside the arch: as p_shut drops from 1 -> 0, the doors swing wide apart from the centre seam.
  float gapHalf = mix(inR + 0.03, 0.028, clamp(p_shut, 0.0, 1.0));
  float dDoors = max(dInOpen, gapHalf - abs(q.x));
  float dLight = max(dInOpen, abs(q.x) - max(gapHalf + 0.025, 0.045));
  vec2 keyQ = q - vec2(0.0, archCy + archR - frameW * 0.5);
  float dKey = (abs(keyQ.x) + abs(keyQ.y) * 0.85) - 0.095;

  float df = dFrame * s;
  float dd = dDoors * s;
  float dl = dLight * s;
  float dk = dKey * s;
  float dAll = min(min(df, dd), min(dl, dk));

  // Use fillw for architectural details so soft themes keep the rounded arch and doors crisp instead of blurred.
  float aFrame = fillw(df, 0.28);
  float aDoors = fillw(dd, 0.34);
  float openAmt = 1.0 - clamp(p_shut, 0.0, 1.0);
  float aLight = fillw(dl, 0.26) * clamp(0.55 + 0.3 * p_pulse + 0.45 * openAmt, 0.0, 1.0);
  float aKey = fillw(dk, 0.2);

  float molding = (1.0 - smoothstep(0.0, 0.04, abs(dInOpen + 0.055)));
  float crownLit = smoothstep(-0.35, 0.65, q.y) * 0.22;
  vec3 frameBase = clamp(mix(c0, c1, molding * 0.55) * (1.0 + crownLit), 0.0, 1.0);
  vec3 frameCol = inked(frameBase, df);
  float bars = (1.0 - smoothstep(0.0, 0.028, abs(q.y + 0.14))) + (1.0 - smoothstep(0.0, 0.028, abs(q.y - 0.18)));
  vec3 doorCol = inked(mix(c1, c0, clamp(bars * 0.48, 0.0, 0.55)), dd);
  vec3 lightCol = mix(c2, c0, 0.32 * openAmt);
  vec3 keyCol = inked(c2, dk);

  vec3 col = lightCol;
  float a = aLight;
  col = mix(col, doorCol, aDoors);
  a = max(a, aDoors);
  col = mix(col, frameCol, aFrame);
  a = max(a, aFrame);
  col = mix(col, keyCol, aKey);
  a = max(a, aKey);

  float edgeMask = (1.0 - smoothstep(0.85, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = EDGE * (0.32 + 0.28 * openAmt) * halo(max(dAll, 0.0), 0.11);
  return vec4(col, on * edgeMask * max(a, haloA));
}`,
});

/** Delicate circular search guide track with crisp compass-tick notches around the gatehouse. */
export const orbitGuide = defineShape({
  name: 'orbit-guide',
  about: 'A thin circular orbit track with crisp radial tick marks around a matchmaking gate.',
  params: { radius: 0.72, width: 0.026, ticks: 12, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float on = smoothstep(0.004, 0.015, p_width);
  float dRing = abs(r - p_radius) - p_width * 0.5;
  float n = max(4.0, floor(p_ticks + 0.5));
  float sec = 6.2831853 / n;
  float aOff = abs(mod(ang + sec * 0.5, sec) - sec * 0.5);
  float tickArc = aOff * max(r, 0.1) - p_width * 0.55;
  float tickRad = abs(r - (p_radius + p_width * 1.45)) - p_width * 1.1;
  float dTicks = max(tickArc, tickRad);
  float d = min(dRing, dTicks);
  float a = on * max(fillw(d, 0.18), EDGE * 0.28 * halo(max(d, 0.0), 0.07));
  float isTick = step(dTicks, dRing);
  vec3 col = mix(mix(c0, c1, 0.25 + 0.25 * p_pulse), c2, isTick * 0.68);
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, a * edgeMask);
}`,
});

/** Coloured dots circling a ring, each leaving a smooth curved tapered fading trail behind it (loop-free analytic SDF). */
export const orbitBeads = defineShape({
  name: 'orbit-beads',
  about: 'Coloured orbiting dots with smooth curved tapered comet trails circling a central ring.',
  params: { radius: 0.72, dots: 6, dotSize: 0.078, trail: 0.65, turns: 2, phase: 0, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float n = max(1.0, floor(p_dots + 0.5));
  float on = smoothstep(0.008, 0.025, p_dotSize);
  float sector = 6.2831853 / n;
  float rotPhase = -U * p_turns * 6.2831853 + p_phase * 6.2831853;
  float rel = mod(a - rotPhase, 6.2831853);
  float local = mod(rel, sector);
  float sectorIdx = floor(rel / sector);

  float useNext = step(sector * 0.5, local);
  float angHead = local - useNext * sector;
  float headIdx = mod(sectorIdx + useNext, n);
  float dDot = sqrt(max(0.0, r * r + p_radius * p_radius - 2.0 * r * p_radius * cos(angHead))) - p_dotSize;

  float trailArc = min(sector * 0.82, max(0.08, p_trail * sector * 0.78));
  float t = clamp(local / max(trailArc, 0.01), 0.0, 1.0);
  float tailW = p_dotSize * 0.76 * pow(1.0 - t, 1.35);
  float dTail = max(abs(r - p_radius) - tailW, (local - trailArc) * p_radius);

  float hm = mod(headIdx, 3.0);
  vec3 headRgb = hm < 0.5 ? c0 : (hm < 1.5 ? c1 : c2);
  float tm = mod(sectorIdx, 3.0);
  vec3 tailRgb = tm < 0.5 ? c0 : (tm < 1.5 ? c1 : c2);

  // Specular bright core on each dot bead, keeping its painted hue.
  float coreSpot = fillw(dDot + p_dotSize * 0.52, 0.16);
  vec3 dotCol = inked(clamp(headRgb * (1.0 + 0.3 * coreSpot * (0.7 + 0.3 * p_pulse)), 0.0, 1.0), dDot);
  float trailFade = mix(1.0, pow(1.0 - t, 1.1), smoothstep(0.15, 0.55, EDGE));
  float aDot = fillw(dDot, 0.24);
  float aTail = fillw(dTail, 0.2) * trailFade * smoothstep(0.004, 0.016, tailW);

  float dMin = min(dDot, dTail);
  float haloA = EDGE * 0.46 * halo(max(dMin, 0.0), 0.09) * mix(1.0, 1.0 - 0.65 * t, step(dTail, dDot));
  float aOut = max(max(aDot, aTail), haloA);
  vec3 col = mix(tailRgb, dotCol, clamp(aDot / max(aOut, 1e-4), 0.0, 1.0));
  float edgeMask = (1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * aOut);
}`,
});
