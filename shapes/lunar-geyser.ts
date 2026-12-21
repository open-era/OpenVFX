// Shapes for earth.lunar-geyser: a dark ground vent, a narrow cold jet of dust rising from it, and the wide
// curled cap of lunar dust that spreads out of the jet. All colour comes from c0/c1/c2 (highlight, body, shade);
// fading is done by eroding the signed distance so flat themes thin away cleanly without ghosts.
import { defineShape } from '../core/define.ts';

export const dustVent = defineShape({
  name: 'dust-vent',
  about: 'A ragged crater lip around a dark pit vent. Erode it with thin from 0 to 1 to scatter the rim dust.',
  params: { radius: 0.86, mouth: 0.4, rag: 1, thin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_thin >= 0.995) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float ph = fract(PLAY * 17.31) * 6.0;
  float rimN = fbm(vec2(cos(ang), sin(ang)) * 2.6 + ph + SEED * 5.0);
  float grain = fbm(uv * 5.5 + ph * 1.7 + 3.1);
  float rOut = p_radius * (0.86 + 0.17 * (rimN - 0.47) * p_rag + 0.05 * sin(ang * 5.0 + ph) * p_rag);
  float rIn = p_mouth * (0.86 + 0.24 * (grain - 0.47));
  float d = r - rOut;
  // Scatter the whole patch into drifting grit as thin rises; always vanishes by thin = 1.
  d += p_thin * (1.15 + 1.8 * (0.55 * rimN + 0.45 * grain));
  float rim = smoothstep(rIn - 0.02, rIn + 0.2, r);
  float basin = 1.0 - rim;
  float angLit = clamp(0.5 + 0.44 * (-uv.x * 0.42 + uv.y * 0.9) + 0.34 * (rimN - 0.47), 0.0, 1.0);
  float lit = angLit * rim * (0.55 + 0.45 * smoothstep(0.32, 0.68, rimN));
  vec3 body = mix(c1 * 0.58, c0 * 0.48, 0.3);
  body = mix(body, c2 * 0.5, 0.24);
  vec3 col = mix(mix(c1 * 0.18, c2 * 0.22, 0.2), body, smoothstep(0.08, 0.58, lit));
  col = mix(col, mix(mix(c2 * 0.72, c0 * 0.58, 0.3), c1 * 0.66, 0.28), smoothstep(0.58, 0.94, lit));
  float speck = smoothstep(0.62, 0.82, fbm(uv * 11.0 + ph * 2.3));
  col = mix(col, c2, speck * smoothstep(0.52, 0.84, lit) * 0.55);
  // dark throat with a few settled pale grains
  float grit = smoothstep(0.62, 0.78, fbm(uv * 17.0 + ph * 3.1 + 7.4));
  col = mix(col, c1 * 0.15, basin * (0.82 - 0.35 * grit));
  col = mix(col, c2 * 0.5, basin * grit * 0.35);
  float a = max(fill(d), EDGE * 0.28 * halo(max(d, 0.0), 0.08));
  return vec4(inked(col, d * 1.5), a);
}`,
});

export const dustJet = defineShape({
  name: 'dust-jet',
  about: 'A dark rising vent column: flared foot, narrow waisted shaft, flaring shoulder. Scroll with roll and erode with thin.',
  params: { top: 2.4, base: 0.42, head: 0.78, halfW: 1.1, halfH: 1.7, sway: 0.55, roll: 0, thin: 0, turb: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_top <= 0.04 || p_thin >= 0.995) return vec4(0.0);
  float x = uv.x * p_halfW;
  float y = (uv.y + 1.0) * p_halfH;
  float top = max(p_top, 0.05);
  float h = clamp(y / top, 0.0, 1.0);
  float baseW = max(p_base, 0.08);
  float ph = fract(PLAY * 7.77) * 6.0;
  float sway = (0.12 * sin(h * 3.1 - p_roll * 0.65 + ph) + 0.055 * sin(h * 6.4 + ph * 1.7))
    * p_sway * max(p_head, baseW);
  float xs = x - sway;
  // Flared foot, pinched waist, widening shoulder into the cap.
  float flare = 1.0 + 0.62 * pow(max(0.0, 1.0 - h / 0.16), 2.0);
  float waist = 1.0 - 0.26 * sin(3.14159265 * smoothstep(0.0, 0.86, h));
  float spanBase = mix(baseW, p_head, smoothstep(0.04, 0.9, h)) * waist * flare;
  vec2 nc = vec2(xs / baseW * 1.5 + ph, y * 1.35 - p_roll * 2.3);
  float n1 = fbm(nc);
  float n2 = fbm(nc * vec2(2.1, 1.9) + vec2(4.7, -p_roll * 1.2));
  float span = spanBase + (n1 * 0.62 + n2 * 0.38 - 0.47) * p_turb * max(baseW, 0.18) * 0.9;
  float dx = abs(xs) - span;
  float dy = max(-y, y - top);
  float dU = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0);
  // Erode into upward wisps; at thin = 1 nothing is left.
  float wisp = 0.5 * n1 + 0.5 * n2;
  dU += p_thin * (span * (1.7 + 1.5 * wisp) + 0.05);
  float d = dU / max(max(p_halfW, p_halfH), 0.25);
  // Upward dust streaks and a lit flank over a deep dark body.
  float sN = fbm(vec2(xs / baseW * 2.9 + ph * 0.7, y * 0.5 - p_roll * 3.0));
  float sN2 = fbm(vec2(xs / baseW * 5.3 + 3.1, y * 0.8 - p_roll * 4.1 + ph));
  float lit = clamp(0.42 - 0.58 * (xs / max(span, 0.06)) + (n1 - 0.47) * 0.6 * p_turb, 0.0, 1.0);
  vec3 body = mix(c1 * 0.58, c0 * 0.5, 0.3);
  body = mix(body, c2 * 0.5, 0.26);
  vec3 col = mix(mix(c1 * 0.2, c2 * 0.24, 0.2), body, smoothstep(0.16, 0.64, lit));
  float streak = smoothstep(0.52, 0.74, sN) * 0.8 + smoothstep(0.56, 0.78, sN2) * 0.5;
  col = mix(col, mix(mix(c2 * 0.76, c0 * 0.62, 0.3), c1 * 0.66, 0.24), clamp(streak, 0.0, 1.0) * (0.32 + 0.6 * lit));
  col = mix(col, mix(mix(c2 * 0.78, c0 * 0.66, 0.3), c1 * 0.68, 0.26), smoothstep(0.68, 0.97, lit) * 0.65);
  float a = max(fill(d), EDGE * 0.32 * (0.35 + 0.65 * lit) * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d * 1.65), a);
}`,
});

export const dustCap = defineShape({
  name: 'dust-cap',
  about: 'A billowing mushroom cap of dust: plump lumpy crown, curled underside lip, dark folds and a pale crest. Roll and erode it.',
  params: { cy: 0.8, rx: 1.3, ry: 0.9, halfW: 1.7, halfH: 1.2, curl: 0.8, roll: 0, thin: 0, billow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_rx <= 0.04 || p_ry <= 0.04 || p_thin >= 0.995) return vec4(0.0);
  float x = uv.x * p_halfW;
  float y = uv.y * p_halfH + p_cy;
  float qx = x / p_rx;
  float qy = (y - p_cy) / p_ry;
  float ax = abs(qx);
  float ph = fract(PLAY * 11.73) * 6.0;
  float turn = atan(qy, qx + 0.0001);
  // Plump superellipse crown.
  float domeR = pow(pow(ax, 2.3) + pow(abs(qy * 0.94), 2.3), 1.0 / 2.3);
  // Underside arches up into the stem and droops down at the outer rim as curl rises.
  float lip = 0.28 - p_curl * (0.30 + 0.62 * pow(clamp(ax, 0.0, 1.4), 1.6));
  float dQ = max(domeR - 1.0, lip - qy);
  // Billowing lumps that roll outward around the crown and rim.
  float side = qx / sqrt(qx * qx + 0.14);
  float swirl = turn - p_roll * 1.3 + side * 0.55;
  vec2 flow = vec2(qx * 1.55 + 0.32 * cos(swirl) + ph, qy * 1.75 + 0.32 * sin(swirl) + ph * 0.6);
  float n1 = fbm(flow * 1.35);
  float n2 = fbm(vec2(qx * 2.7 + ph * 1.2 + 5.3, qy * 2.5 - p_roll * 1.1 + 1.7));
  float lump = (n1 * 0.58 + n2 * 0.42) - 0.47;
  dQ -= lump * p_billow * 0.56;
  // Rolled lobes around the rim.
  dQ -= 0.045 * sin(turn * 6.0 + p_roll * 1.6 + ph) * p_billow;
  // Erode into drifting wisps; at thin = 1 every point is outside.
  float wisp = 0.45 * n1 + 0.55 * n2;
  dQ += p_thin * (1.4 + 1.15 * wisp);
  float dU = dQ * min(p_rx, p_ry);
  float d = dU / max(max(p_halfW, p_halfH), 0.25);
  // Lit top-left crest, deep folded body and a faint bounce under the lip.
  vec2 l = vec2(-0.55, 0.83);
  float slope = (fbm(flow * 1.7 + l * 0.16) - n1) * 2.4;
  float lit = clamp(0.42 + 0.46 * dot(vec2(qx, qy), l) + slope * 0.75 * p_billow, 0.0, 1.0);
  float under = smoothstep(0.1, 0.65, -qy + 0.35 * ax * ax) * smoothstep(0.0, 0.4, lip + 0.35);
  vec3 body = mix(c1 * 0.6, c0 * 0.52, 0.3);
  body = mix(body, c2 * 0.52, 0.3);
  vec3 col = mix(mix(c1 * 0.24, c2 * 0.28, 0.22), body, smoothstep(0.1, 0.56, lit));
  col = mix(col, mix(mix(c2 * 0.8, c0 * 0.64, 0.3), c1 * 0.7, 0.28), smoothstep(0.62, 0.96, lit) * 0.72);
  col = mix(col, mix(c2 * 0.64, c0 * 0.46, 0.3), under * 0.5);
  float rim = smoothstep(-0.1, -0.015, d) * smoothstep(0.05, 0.75, qy) * 0.42;
  col = mix(col, mix(mix(c2 * 0.84, c0 * 0.7, 0.28), c1 * 0.72, 0.26), rim);
  float a = max(fill(d), EDGE * 0.32 * (0.3 + 0.7 * lit) * halo(max(d, 0.0), 0.09));
  return vec4(inked(col, d * 1.6), a);
}`,
});
