// Custom WGSL-portable shapes for ambient.hangar-door-sunrise-slide: a widening golden sunrise
// doorway wedge, a heavy steel floor & rafter track rail, and a corrugated hangar door panel with turning rollers.
import { defineShape } from '../core/define.ts';

const BOX_HELPER = `
float rbox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - max(b - vec2(r), vec2(0.01));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
`;

/** Widening sunrise light doorway slot & slanted dawn rays uncovered behind the sliding hangar door. */
export const hangarSunriseSlot = defineShape({
  name: 'hangar-sunrise-slot',
  about: 'A widening pre-dawn sunrise opening and slanted morning rays uncovered behind a sliding hangar door.',
  params: { leftX: -0.82, rightX: -0.2, hy: 0.78, glow: 1.0 },
  thin: '',
  glsl: `${BOX_HELPER}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float lx = p_leftX * ASPECT;
  float rx = p_rightX * ASPECT;
  float midX = 0.5 * (lx + rx);
  float halfW = max(0.5 * (rx - lx), 0.0);
  if (halfW < 0.015) return vec4(0.0);

  float dSlot = rbox(q - vec2(midX, 0.0), vec2(halfW, p_hy), 0.03);
  float slotCov = fillw(dSlot, 0.36);

  // Subtle slanted dawn sun shafts streaming diagonally across the open hangar threshold.
  float rayCoord = (q.x - q.y * 0.42) * 5.2 + PLAY * 2.5;
  float rays = smoothstep(0.32, 0.88, 0.5 + 0.5 * sin(rayCoord)) * slotCov;

  // Vertical dawn horizon gradient: warm bright sky near top, rich glowing threshold below.
  float vGrad = clamp((q.y / max(p_hy, 0.1) + 1.0) * 0.5, 0.0, 1.0);
  float edgeGlow = smoothstep(halfW * 0.9, 0.0, abs(q.x - rx)) * slotCov;

  vec3 col = mix(c0, c1, clamp(0.28 + rays * 0.46 + (1.0 - vGrad) * 0.25, 0.0, 1.0));
  col = mix(col, c2, clamp(edgeGlow * 0.45 * clamp(p_glow, 0.3, 1.8) + rays * 0.24, 0.0, 1.0));

  float fillA = EDGE < 0.2 ? slotCov : slotCov * clamp(0.68 + 0.22 * p_glow, 0.5, 0.96);
  float a = max(fillA, EDGE * 0.44 * clamp(p_glow, 0.3, 1.6) * halo(max(dSlot, 0.0), 0.16));
  vec3 outCol = slotCov > 0.05 ? inked(col, dSlot) : c0;
  return vec4(outCol, a);
}`,
});

/** Heavy steel floor roller track, overhead rafter guide rail and end-stop bumper. */
export const hangarTrackRail = defineShape({
  name: 'hangar-track-rail',
  about: 'A heavy steel floor roller track, overhead rafter guide rail and end-stop bumper for a hangar door.',
  params: { hx: 0.88, hy: 0.82, sheenX: 0.0 },
  thin: '',
  glsl: `${BOX_HELPER}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx * ASPECT;
  float hy = p_hy;

  // Heavy bottom steel I-beam floor track.
  float dBotRail = rbox(q - vec2(0.0, -hy), vec2(hx, 0.085), 0.025);
  // Overhead rafter guide track beam & periodic hangar rafter bracket gussets along the top edge.
  float dTopRail = rbox(q - vec2(0.0, hy), vec2(hx, 0.075), 0.025);
  float gussetX = abs(fract((q.x / max(hx, 0.1) + 1.0) * 2.5) - 0.5) * (hx * 0.4);
  float dGusset = rbox(vec2(gussetX, q.y - (hy + 0.085)), vec2(0.045, 0.045), 0.012);
  dGusset = max(dGusset, abs(q.x) - hx * 0.94);
  dTopRail = min(dTopRail, dGusset);
  // Left doorway jamb steel column & right track end-stop bumper.
  float dJamb = rbox(q - vec2(-hx + 0.05, 0.0), vec2(0.055, hy), 0.02);
  float dStop = rbox(q - vec2(hx - 0.06, -hy + 0.13), vec2(0.07, 0.09), 0.025);

  float dAll = min(min(dBotRail, dTopRail), min(dJamb, dStop));
  float cov = fillw(dAll, 0.3);

  // Polished steel wheel groove running along the floor track, catching a glint near the rollers.
  float groove = stroke(q.y + hy - 0.03, PIXEL > 0.0 ? PIXEL * 0.48 : 0.024) * step(abs(q.x), hx * 0.96) * cov;
  float sheen = (1.0 - smoothstep(0.0, 0.55, abs(q.x - p_sheenX * ASPECT))) * groove;
  float stopMask = fillw(dStop, 0.24);
  float rafterTrim = stroke(q.y - hy + 0.02, PIXEL > 0.0 ? PIXEL * 0.44 : 0.02) * step(abs(q.x), hx * 0.96) * cov;

  vec3 col = c1;
  col = mix(col, c0, clamp(groove * 0.82 + rafterTrim * 0.65 + sheen * 0.45, 0.0, 1.0));
  col = mix(col, c2, clamp(stopMask * 0.92 + sheen * 0.4, 0.0, 1.0));

  float a = max(cov, EDGE * 0.24 * halo(max(dAll, 0.0), 0.09));
  vec3 outCol = cov > 0.05 ? inked(col, dAll) : c0;
  return vec4(outCol, a);
}`,
});

/** Heavy corrugated steel hangar door panel with frosted clerestory panes and rotating floor rollers. */
export const hangarDoorPanel = defineShape({
  name: 'hangar-door-panel',
  about: 'A heavy corrugated steel hangar door panel with upper clerestory panes and rotating track rollers.',
  params: { hx: 0.74, hy: 0.76, rollers: 3, roll: 0.0 },
  thin: '',
  glsl: `${BOX_HELPER}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float hx = p_hx * ASPECT;
  float hy = p_hy;

  // Main heavy corrugated steel door leaf sitting just above the roller bogies.
  float leafBot = -hy + 0.20;
  float leafMidY = 0.5 * (leafBot + hy);
  float leafHalfH = 0.5 * (hy - leafBot);
  float dLeaf = rbox(q - vec2(0.0, leafMidY), vec2(hx, leafHalfH), 0.045);
  float leafCov = fillw(dLeaf, 0.34);

  // Rotating steel track rollers tucked cleanly along the bottom edge of the panel.
  float nRoll = clamp(floor(p_rollers + 0.5), 2.0, 4.0);
  float wheelR = min(0.132, hx * 0.25);
  float wheelY = -hy + wheelR;

  float dWheels = 10.0;
  float wheelSpoke = 0.0;
  float wheelHub = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float onW = step(fi + 0.5, nRoll);
    float frac = nRoll > 1.5 ? fi / (nRoll - 1.0) : 0.5;
    float wx = mix(-hx * 0.72, hx * 0.72, frac);
    vec2 wp = q - vec2(wx, wheelY);
    float wr = length(wp);
    float dw = wr - wheelR;
    dWheels = min(dWheels, mix(10.0, dw, onW));
    float ang = atan(wp.y, wp.x) + p_roll;
    float spk = stroke(abs(sin(ang * 2.0)) * wr, PIXEL > 0.0 ? PIXEL * 0.45 : 0.022) * fillw(dw, 0.22) * onW;
    float hub = fillw(wr - wheelR * 0.36, 0.2) * onW;
    wheelSpoke = max(wheelSpoke, spk);
    wheelHub = max(wheelHub, hub);
  }

  float wheelsCov = fillw(dWheels, 0.28);
  float dAll = min(dLeaf, dWheels);
  float cov = max(leafCov, wheelsCov);

  // Vertical corrugated steel sheeting ribs across the door panel.
  float ribFreq = PIXEL > 0.0 ? 5.5 : 10.5;
  float ribWave = 0.5 + 0.5 * sin(q.x * ribFreq * 3.14159265);
  float ribs = smoothstep(0.35, 0.85, ribWave) * leafCov;

  // Heavy outer steel frame & horizontal mid-girder bar.
  float frameW = PIXEL > 0.0 ? PIXEL * 0.52 : 0.045;
  float outerFrame = stroke(dLeaf + frameW * 0.4, frameW * 0.58) * leafCov;
  float midBar = stroke(q.y - (leafMidY - 0.04), PIXEL > 0.0 ? PIXEL * 0.48 : 0.036) * leafCov;

  // Upper frosted clerestory window panes catching the warm dawn light (c2 = accent).
  float winY = hy - leafHalfH * 0.42;
  float dWinStrip = rbox(q - vec2(0.0, winY), vec2(hx * 0.78, leafHalfH * 0.24), 0.025);
  float mullion = stroke(abs(fract((q.x / max(hx * 0.78, 0.1) + 1.0) * 1.5) - 0.5) * hx * 0.52, PIXEL > 0.0 ? PIXEL * 0.42 : 0.024);
  float panes = fillw(dWinStrip, 0.28) * (1.0 - mullion * 0.85) * leafCov;

  // Bold safety hazard trim band along the lower edge of the sliding door (c2 = accent).
  float footStripe = stroke(q.y - (leafBot + 0.09), PIXEL > 0.0 ? PIXEL * 0.58 : 0.046) * step(abs(q.x), hx * 0.88) * leafCov;

  // Panel body in rich c1 steel, bright c0 ribs & frames, warm c2 clerestory panes + foot trim + wheel hubs.
  vec3 leafCol = mix(c1, c0, clamp(ribs * 0.34 + outerFrame * 0.88 + midBar * 0.72, 0.0, 1.0));
  leafCol = mix(leafCol, c2, clamp(panes * 0.86 + footStripe * 0.9, 0.0, 1.0));

  vec3 wheelCol = mix(c1, c0, clamp(wheelSpoke * 0.85, 0.0, 1.0));
  wheelCol = mix(wheelCol, c2, clamp(wheelHub * 0.95, 0.0, 1.0));

  vec3 col = mix(leafCol, wheelCol, wheelsCov);
  float a = max(cov, EDGE * 0.26 * halo(max(dAll, 0.0), 0.1));
  vec3 outCol = cov > 0.05 ? inked(col, dAll) : c0;
  return vec4(outCol, a);
}`,
});
