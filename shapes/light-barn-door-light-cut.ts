// Shapes for light.barn-door-light-cut: hard-edged studio barn-door beam wedge, sliding floor light pool,
// and the swinging C-stand boom arm with metal cutter flag.
import { defineShape } from '../core/define.ts';

/**
 * A hard-edged trapezoidal studio light shaft cut by barn doors and a sweeping cutter flag.
 * c0 is the main studio beam, c1 is the hot lamp-aperture core, c2 is the sharp cut-edge optical rim.
 */
export const barnDoorBeam = defineShape({
  name: 'barn-door-beam',
  about: 'A hard-edged diagonal shaft of studio light whose sliding cut edge sweeps and settles cleanly.',
  params: { xTop: -0.35, xBot: 0.3, width: 0.44, sharp: 1.0, open: 1.0 },
  thin: 'open',
  glsl: `float sdTrapezoidBeam(vec2 p, float yTop, float yBot, float wTop, float wBot, float xTop, float xBot) {
  float t = clamp((yTop - p.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
  float cx = mix(xTop, xBot, t);
  float hw = mix(wTop, wBot, t);
  float dx = abs(p.x - cx) - hw;
  float dy = max(p.y - yTop, yBot - p.y);
  vec2 d = vec2(dx, dy);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= (EDGE <= 0.2 ? 0.14 : 0.025)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  // Keep geometry well inside [-0.82, 0.82] so outer halos never clip the quad border.
  float yTop = 0.64;
  float yBot = -0.62;
  float xTop = clamp(p_xTop, -0.58, 0.48);
  float xBot = clamp(p_xBot, -0.48, 0.48);

  float wTop = max(0.068 * op, 0.9 * PIXEL);
  float wBot = max(clamp(p_width, 0.16, 0.46) * op, 1.5 * PIXEL);
  float d = sdTrapezoidBeam(uv, yTop, yBot, wTop, wBot, xTop, xBot);

  // Height along the beam: 0 at the hot lamp head, 1 at the stage floor.
  float hT = clamp((yTop - uv.y) / max(yTop - yBot, 0.001), 0.0, 1.0);
  float cx = mix(xTop, xBot, hT);
  float hw = mix(wTop, wBot, hT);
  float sideT = (uv.x - cx) / max(hw, 0.01);

  float edgeScale = mix(0.26, 0.08, clamp((p_sharp - 0.3) / 1.5, 0.0, 1.0));
  float bodyA = fillw(d, edgeScale) * step(0.65 * px, wBot);
  float flatMask = step(EDGE, 0.2);

  // Subtle internal barn-door light rays on soft themes; clean crisp cel-shaded shaft on flat themes.
  float rays = 0.88 + 0.12 * cos(sideT * 9.424778);
  float falloff = mix(1.0, 0.68, hT) * mix(rays, 1.0, flatMask);
  float shaftA = bodyA * mix(falloff * 0.78, 1.0, flatMask);

  // Hard cutter-flag optical rim on the leading (+x) cut edge.
  float cutDist = abs(uv.x - (cx + hw));
  float rimW = max(0.03 * op * clamp(p_sharp, 0.5, 1.55), 0.85 * PIXEL);
  float inVert = step(yBot - 0.01, uv.y) * step(uv.y, yTop + 0.01);
  float rimA = stroke(cutDist, rimW) * inVert * step(0.6 * px, rimW);

  // Colouring: hot c1 near lamp head, rich c0 beam shaft, crisp c2 optical edge along the hard cut.
  float lampHot = (1.0 - smoothstep(0.0, 0.46, hT)) * (1.0 - 0.5 * abs(sideT));
  vec3 beamCol = mix(c0, c1, lampHot * mix(0.76, 0.42, flatMask));
  float edgeBand = flatMask > 0.5 ? smoothstep(0.58, 0.72, sideT) : smoothstep(0.5, 0.96, sideT);
  beamCol = mix(beamCol, c2, edgeBand * mix(0.68, 0.86, flatMask));

  float inkScale = max(1.0, 0.12 / max(wBot, 0.04));
  vec3 inkedBody = inked(beamCol, d * inkScale);

  float haloA = EDGE * 0.34 * op * halo(max(d, 0.0), 0.11);
  float a = max(max(shaftA, rimA), haloA);
  vec3 col = mix(c0, inkedBody, smoothstep(0.04, 0.45, shaftA));
  col = mix(col, c2, smoothstep(0.1, 0.65, rimA) * 0.85);
  return vec4(col, a);
}`,
});

/**
 * The bright wedge of light sliding across the stage floor where the hard beam meets the boards.
 * c0 is the bright floor wedge, c1 is the outer floor-shadow penumbra band, c2 is the crisp hard-cut front edge.
 */
export const floorWedge = defineShape({
  name: 'barn-door-floor-wedge',
  about: 'A hard-edged trapezoidal wedge of light sliding across the floor with a crisp shadow stop edge.',
  params: { width: 0.56, open: 1.0, sharp: 1.0 },
  thin: 'open',
  glsl: `float sdWedgeBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= (EDGE <= 0.2 ? 0.14 : 0.025)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  float hw = max(clamp(p_width, 0.2, 0.68) * op, 1.3 * PIXEL);
  float hh = max(0.36 * op, 1.1 * PIXEL);
  // Perspective trapezoid across the stage floor: wider in front (negative y), narrower further back.
  float yFrac = clamp((uv.y + hh) / max(2.0 * hh, 0.01), 0.0, 1.0);
  float spanX = hw * mix(1.12, 0.78, yFrac);
  float d = sdWedgeBox(uv, vec2(spanX, hh));

  float edgeScale = mix(0.24, 0.08, clamp((p_sharp - 0.3) / 1.5, 0.0, 1.0));
  float fillA = fillw(d, edgeScale) * step(0.65 * px, hh);
  float flatMask = step(EDGE, 0.2);

  // Distinct outer gel rim (c1) and crisp leading shadow-cut bar (c2) on the +x edge.
  float innerD = sdWedgeBox(uv, vec2(max(spanX - 0.1 * op, 0.02), max(hh - 0.075 * op, 0.02)));
  float isRim = flatMask > 0.5 ? step(0.0, innerD) : smoothstep(-0.02, 0.03, innerD);
  float cutBar = step(spanX - 0.13 * op, uv.x) * step(uv.x, spanX + 0.02) * step(abs(uv.y), hh);

  vec3 col = mix(c0, c1, isRim * mix(0.78, 0.92, flatMask));
  col = mix(col, c2, cutBar * 0.85);
  float inkScale = max(1.0, 0.12 / max(hh, 0.04));
  vec3 inkedCol = inked(col, d * inkScale);

  float haloA = EDGE * 0.38 * op * halo(max(d, 0.0), 0.12);
  float a = max(fillA * mix(0.86, 1.0, flatMask), haloA);
  return vec4(mix(c1, inkedCol, smoothstep(0.05, 0.45, fillA)), a);
}`,
});

/**
 * The swinging C-stand steel boom arm, knuckle clamp, and hinged metal cutter flag above the lamp.
 * c0 is the boom rod and flag blade, c1 is the metallic catchlight and knuckle clamp, c2 is the hot edge glint.
 */
export const cStandArm = defineShape({
  name: 'c-stand-boom-arm',
  about: 'A steel C-stand boom arm, knuckle clamp and hinged cutter flag swinging across a studio lamp.',
  params: { swing: 0, reach: 0.56, fade: 1.0 },
  thin: 'fade',
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float f = clamp(p_fade, 0.0, 1.0);
  if (f <= (EDGE <= 0.2 ? 0.16 : 0.025)) return vec4(0.0);

  float px = max(PIXEL, 0.006);
  // Pivot knuckle sits on the left side; the long boom arm swings boldly across the lamp to the cutter flag.
  vec2 pivot = vec2(-0.56, 0.18);
  float ang = -0.32 + clamp(p_swing, -1.2, 1.3) * 0.52;
  float len = clamp(p_reach, 0.34, 0.68) * 1.42;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 tip = pivot + dir * len;
  vec2 tail = pivot - dir * 0.16;

  // Sturdy vertical C-stand riser and horizontal gobo boom rod.
  vec2 standBase = pivot + vec2(0.0, -0.62);
  float rodR = max(0.044 * f, 0.9 * PIXEL);
  float dRiser = sdSeg(uv, standBase, pivot + vec2(0.0, 0.1), rodR * 1.15);
  float dBoom = sdSeg(uv, tail, tip, rodR);

  // Knuckle grip clamp disc at the pivot.
  float knuckleR = max(0.115 * f, 1.4 * PIXEL);
  float dKnuckle = length(uv - pivot) - knuckleR;

  // Bold hinged metal cutter flag blade hanging from the boom tip to slice the light beam.
  vec2 flagTop = tip + dir * 0.02;
  vec2 flagBot = tip + nrm * (-0.34 * f) + dir * 0.08;
  float dFlag = sdSeg(uv, flagTop, flagBot, max(0.072 * f, 1.1 * PIXEL));

  float dBody = min(min(dRiser, dBoom), dFlag);
  float dAll = min(dBody, dKnuckle);

  float inkScale = max(1.0, 0.11 / max(rodR, 0.018));
  float solidA = fillw(dAll, 0.18) * step(0.6 * px, rodR);

  // Specular catchlight on the knuckle and along the lamp-facing edge of the cutter flag.
  float isKnuckle = step(dKnuckle, dBody + 0.005);
  float isFlag = step(dFlag, min(dBoom, dRiser) + 0.005);
  float edgeGlint = (1.0 - smoothstep(-0.02, 0.06, dot(uv - tip, nrm))) * isFlag;
  vec3 col = mix(c0, c1, max(isKnuckle * 0.88, isFlag * 0.45));
  col = mix(col, c2, edgeGlint * 0.78);
  vec3 inkedCol = inked(col, dAll * inkScale);

  float haloA = EDGE * 0.34 * f * halo(max(dAll, 0.0), 0.1);
  float a = max(solidA, haloA);
  return vec4(mix(c1, inkedCol, smoothstep(0.05, 0.45, solidA)), a);
}`,
});
