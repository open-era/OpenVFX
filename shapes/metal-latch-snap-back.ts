import { defineShape } from '../core/index.ts';

// A spring-loaded hasp latch drawn in shape coordinates: the bolted back plate spans x -0.86..0.86 and the arm
// swings about the pivot at (-0.36, -0.13). p_angle turns the arm; the hook rides the keeper at (0.42, -0.30).
export const latchRig = defineShape({
  name: 'metal-latch-snap-rig',
  about: 'A bolted metal hasp latch with a keeper staple, a spring coil on its pivot and an arm that flips open.',
  params: { angle: 0, gleam: 0, shine: -1.5, band: 0.2, arm: 0.075 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec3 screwAt(vec3 col, vec2 q, vec2 c) {
  vec2 s = q - c;
  float head = length(s) - 0.045;
  float slot = rbox(s, vec2(0.038, 0.01), 0.007);
  col = mix(col, c1 * 0.4, fillw(head + 0.02, 0.12) * (1.0 - fillw(head, 0.12)));
  col = mix(col, mix(c0, c2, 0.35), fillw(head, 0.12));
  col = mix(col, c2, 0.3 * fillw(abs(s.y) - 0.02, 0.08) * fillw(head + 0.008, 0.1));
  col = mix(col, c1 * 0.36, 0.85 * fillw(slot, 0.08));
  return col;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 pivot = vec2(-0.36, -0.13);

  // Back plate, keeper staple and pivot boss.
  float plate = rbox(q - vec2(0.0, -0.62), vec2(0.86, 0.28), 0.09);
  float keeperOuter = rbox(q - vec2(0.42, -0.30), vec2(0.155, 0.17), 0.055);
  float keeperInner = rbox(q - vec2(0.42, -0.322), vec2(0.08, 0.115), 0.03);
  float keeper = max(keeperOuter, -keeperInner);
  float boss = length(q - pivot) - 0.13;

  // The arm and its hook turned about the pivot.
  float ca = cos(p_angle), sa = sin(p_angle);
  vec2 d = q - pivot;
  vec2 l = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  float bar = rbox(l - vec2(0.45, 0.0), vec2(0.46, p_arm), 0.045);
  float hook = rbox(l - vec2(0.93, -0.10), vec2(0.065, 0.135), 0.045);
  float arm = min(bar, hook);

  // Torsion coil about the pivot, twisted a little as the arm swings.
  float cr = length(d);
  float ca2 = atan(d.y, d.x) - p_angle * 0.45;
  float coil = 1e3;
  for (int m = 0; m < 3; m++) {
    float rr = 0.16 + 0.05 * (ca2 + 6.2831853 * float(m)) / 6.2831853;
    coil = min(coil, abs(cr - rr));
  }
  coil -= 0.04;
  float coilMask = fillw(coil, 0.14);

  // Plate metal, groove and screws.
  float sheen = 0.5 + 0.5 * cos(q.x * 3.1 + q.y * 4.7 + 0.4);
  vec3 col = c1 * 0.4;
  vec3 face = mix(c1 * 0.88, c0, clamp(0.32 + 0.36 * ((q.y + 0.62) / 0.28) + 0.2 * sheen, 0.0, 1.0));
  col = mix(col, face, fillw(plate, 0.6));
  float rim = fillw(plate + 0.028, 0.2) - fillw(plate + 0.068, 0.2);
  col = mix(col, c2, 0.5 * max(rim, 0.0));
  float groove = rbox(q - vec2(0.0, -0.70), vec2(0.74, 0.10), 0.05);
  col = mix(col, c1 * 0.6, 0.72 * fillw(groove, 0.4));
  col = mix(col, c2, 0.24 * (fillw(groove + 0.02, 0.2) - fillw(groove + 0.05, 0.2)));
  col = screwAt(col, q, vec2(-0.71, -0.80));
  col = screwAt(col, q, vec2(0.71, -0.80));
  col = screwAt(col, q, vec2(-0.71, -0.45));
  col = screwAt(col, q, vec2(0.71, -0.45));

  // Keeper staple: bright top bar, shaded sides, plate showing through its hole.
  vec3 kcol = mix(c1 * 0.95, c0, clamp(0.32 + 0.45 * ((q.y + 0.30) / 0.17), 0.0, 1.0));
  kcol = mix(kcol, c2, 0.55 * fillw(q.y + 0.155, 0.1) * fillw(keeperOuter + 0.012, 0.2));
  kcol = mix(kcol, c1 * 0.34, 0.88 * fillw(keeperInner, 0.3));
  col = mix(col, kcol, fillw(keeper, 0.3));

  // Spring coil line over the plate.
  col = mix(col, mix(c0, c2, 0.45), coilMask);

  // Shadow ring under the arm so it lifts clear of the plate in flat styles.
  col = mix(col, c1 * 0.3, 0.55 * fillw(arm - 0.03, 0.2) * (1.0 - fillw(arm, 0.2)));

  // Arm bar: bright upper edge, shaded underside, a thin accent glint along the top.
  float ay = clamp(0.5 + 0.5 * (l.y / max(p_arm, 0.02)), 0.0, 1.0);
  vec3 armCol = mix(c1 * 0.8, c0, ay);
  armCol = mix(armCol, c2, 0.32 * fillw(abs(ay - 0.8) - 0.11, 0.14));
  armCol = mix(armCol, c1 * 0.52, 0.55 * fillw(-l.y - p_arm * 0.45, 0.12));
  col = mix(col, armCol, fillw(bar, 0.3));
  // Hook lip: shaded along its throat with a bright accent edge on its outer side.
  float hx = clamp(0.5 + 0.5 * ((l.x - 0.93) / 0.065), 0.0, 1.0);
  vec3 hookCol = mix(c1 * 0.78, c0, hx);
  hookCol = mix(hookCol, c2, 0.4 * fillw(abs(l.x - 0.975) - 0.012, 0.06));
  hookCol = mix(hookCol, c1 * 0.5, 0.5 * fillw(-l.y - 0.16, 0.1));
  col = mix(col, hookCol, fillw(hook, 0.3));

  // Pivot boss over the arm.
  vec3 bossCol = mix(c1 * 0.85, c2, clamp(0.45 + 0.4 * ((q.y - pivot.y) / 0.13), 0.0, 1.0));
  bossCol = mix(bossCol, c1 * 0.44, 0.82 * fillw(boss + 0.056, 0.2));
  bossCol = mix(bossCol, c0, 0.85 * fillw(boss + 0.022, 0.15));
  col = mix(col, bossCol, fillw(boss, 0.25));

  // Bright sheen band sweeping across the metal as the arm springs free.
  float diag = q.x - 0.5 * q.y;
  float band = 1.0 - smoothstep(0.0, max(p_band, 0.02), abs(diag - p_shine));
  float flash = clamp(p_gleam, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.65), clamp(0.86 * flash * band + 0.22 * flash, 0.0, 0.92));

  float dBody = min(min(plate, keeper), min(arm, boss));
  return vec4(inked(col, dBody), max(fillw(dBody, 0.55), coilMask));
}`,
});

export const snapStar = defineShape({
  name: 'metal-latch-snap-star',
  about: 'A four-point glint star with a hot core, short diagonal rays and a soft bloom for a metal snap.',
  params: { reach: 1, slim: 0.14, core: 0.28, bloom: 0.8 },
  glsl: `float ray(vec2 q, float len, float wide) {
  float t = clamp(1.0 - q.x / max(len, 0.001), 0.0, 1.0);
  return max(q.x - len, q.y - wide * t);
}
vec4 shape(vec2 uv) {
  float len = max(p_reach, 0.03);
  float w = p_slim * len;
  vec2 q = abs(uv);
  float d1 = ray(q, len, w);
  float d2 = ray(vec2(q.y, q.x), len, w);
  vec2 dq = abs(vec2(uv.x + uv.y, uv.y - uv.x) * 0.70710678);
  float d3 = ray(dq, len * 0.52, w * 0.7);
  float d4 = ray(vec2(dq.y, dq.x), len * 0.52, w * 0.7);
  float d = min(min(d1, d2), min(d3, d4));
  float r = length(uv);
  float hot = 1.0 - smoothstep(0.0, max(p_core * len, 0.025), r);
  vec3 col = mix(c2, c1, smoothstep(0.3, 1.0, r / max(len, 0.001)));
  col = mix(col, c0, hot);
  float a = max(fillw(d, 0.22), EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.14 * len + 0.02));
  a *= step(0.05, p_reach);
  return vec4(col, a);
}`,
});
