// Shapes for ambient.heat-haze-glider-wings: a stationary sunbaked plain, wavy heat-shimmer bands rising over it,
// a swept glider wing, and the warp that bends a scene above the hot ground. Every motion reads U in whole cycles,
// so the two-second loop joins with no seam; PLAY holds a pattern still across periods.
import { defineShape } from '../core/define.ts';

/**
 * The stationary sunbaked plain: a wide strip of hot earth with a gently rolled horizon, receding sides, a sunlit
 * dry rim and thin cracks. It never moves: only the haze above it shimmers and the glider passes overhead.
 */
export const sunbakedPlain = defineShape({
  name: 'sunbaked-plain',
  about: 'A wide strip of sunbaked earth with a rolling horizon, sunlit rim and dry cracks, fading at its edges.',
  params: { horizon: 0.3, ridge: 1, cracks: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float seedA = PLAY * 6.2831853;
  float roll = 0.05 * p_ridge * (sin(uv.x * 3.0 + seedA) + 0.55 * sin(uv.x * 6.3 + seedA * 2.2 + 0.7));
  float yTop = p_horizon + roll;
  // Receding sides: a touch narrower at the horizon, wider toward the viewer; rounded lower corners.
  float edgeX = 0.94 - 0.10 * smoothstep(-0.84, 0.36, uv.y);
  float bot = -0.86;
  vec2 cor = vec2(abs(uv.x) - (edgeX - 0.07), (bot + 0.07) - uv.y);
  float dBox = length(max(cor, 0.0)) - 0.07;
  float dTop = uv.y - yTop + 0.03 * smoothstep(edgeX - 0.22, edgeX, abs(uv.x));
  float d = max(dTop, dBox);
  float e = clamp((uv.y - bot) / max(yTop - bot, 0.02), 0.0, 1.0);
  // Deep earth at the foot grading to the main colour through the middle of the plain.
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.62, e));
  // Baked earth strata drifting through the lower ground.
  float strata = 0.5 + 0.5 * sin(uv.y * 16.0 + sin(uv.x * 3.2 + seedA) * 1.4 - seedA * 1.3);
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(0.05, 0.5, e)) * smoothstep(0.18, 0.82, strata));
  // Dusty shaded patches breaking up the lower plain.
  float dust = smoothstep(0.5, 0.78, vnoise(vec2(uv.x * 3.1 + seedA, uv.y * 4.6 + 1.7)));
  col = mix(col, c1, dust * 0.22 * (1.0 - smoothstep(0.62, 0.9, e)));
  // A broad sunlit band across the upper plain, bleached by the heat and gently rolling like distant dunes.
  float duneA = 0.055 * sin(uv.x * 4.6 + seedA * 1.6);
  float duneB = 0.045 * sin(uv.x * 5.3 - seedA * 0.7 + 1.1);
  float sunBand = smoothstep(0.46 + duneA, 0.74 + duneB, e) * (1.0 - 0.4 * smoothstep(0.86, 0.98, e));
  col = mix(col, c2, 0.78 * sunBand);
  // Bright sunlit lip along the horizon itself.
  float rim = 1.0 - smoothstep(0.0, 0.10, yTop - uv.y);
  col = mix(col, c2, 0.9 * rim);
  // Dry cracks: broken fracture lines across the hotter middle ground.
  float w = max(p_cracks, 0.05);
  float n1 = abs(vnoise(vec2(uv.x * 5.4 + seedA * 1.7, uv.y * 4.1 + 3.1)) - 0.5);
  float n2 = abs(vnoise(vec2(uv.x * 8.8 - 2.0 + seedA, uv.y * 7.3 + 1.0)) - 0.5);
  float crack = (1.0 - smoothstep(0.0, 0.085 * w, n1)) + 0.55 * (1.0 - smoothstep(0.0, 0.055 * w, n2));
  crack *= smoothstep(0.10, 0.28, e) * (1.0 - smoothstep(0.48, 0.80, e));
  col = mix(col, c1, clamp(crack, 0.0, 1.0) * 0.68);
  return vec4(inked(col, d), fillw(d, 0.25));
}`,
});

/**
 * Rising heat-shimmer bands over the hot ground: wavy horizontal lines that drift upward in whole cycles, broken
 * into organic pockets, strongest low down and fading out toward the sides and top. Soft themes draw glowing
 * lines with a halo; flat themes branch on p_solid to draw crisp inked wavy arcs with no partial alpha.
 */
export const groundHazeLines = defineShape({
  name: 'ground-haze-lines',
  about: 'Wavy horizontal heat-shimmer bands drifting upward from hot ground, strongest near the floor and tapering off.',
  params: { waves: 5, curl: 1, thick: 0.2, strength: 1, drift: 3, solid: 0 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  float ny = (uv.y + 1.0) * 0.5;
  float tau = 6.2831853;
  float seedA = PLAY * tau;
  float seedB = PLAY * 12.56637;
  float k = max(2.0, floor(p_waves + 0.5));
  float cyc = floor(p_drift + 0.5);
  float travel = U * cyc;
  float phase = travel * tau;
  float exFade = 1.0 - smoothstep(0.42, 0.90, abs(uv.x));
  float eyRaw = smoothstep(0.015, 0.16, ny) * (1.0 - smoothstep(0.58, 0.95, ny));
  float heightFade = pow(clamp(1.0 - ny, 0.0, 1.0), 0.75);
  float env = exFade * eyRaw * (0.22 + 0.78 * heightFade);
  // Gentle wavy bend of the rising bands; whole turns per period keep the loop seamless.
  float sway = sin(uv.x * 3.7 * p_curl + ny * 2.8 - phase + seedA) * 0.62
             + sin(uv.x * 6.5 * p_curl - ny * 2.1 + phase + seedB) * 0.38;
  float bend = 0.075 * p_strength * sway * exFade;
  float bandCoord = (ny + bend) * k - travel;
  float bandIdx = floor(bandCoord + 0.5);
  float distUv = abs(bandCoord - bandIdx) / k * 2.0;
  // Staggered horizontal pockets break each line into separate rising shimmer dashes.
  float pocket = sin(uv.x * 4.6 * p_curl + ny * 4.4 - phase + seedA * 1.3) * 0.55
               + cos(uv.x * 7.3 - ny * 3.0 + phase + seedB) * 0.45;
  float pock = smoothstep(-0.28, 0.46, pocket);
  float weight = env * (0.15 + 0.85 * pock);
  float halfW = p_thick * 0.55 * weight;
  float slot = mod(bandIdx + 300.0, 2.0);
  vec3 col = mix(c0, c1, slot);
  col = mix(col, c2, smoothstep(0.52, 0.92, pocket) * 0.65);
  float isHard = step(0.5, p_solid);
  // Soft themes: glowing wavy lines with a gentle halo.
  float softCore = stroke(distUv, halfW * 0.55);
  float softHalo = EDGE * 0.5 * halo(distUv, halfW * 2.6 + 0.014);
  float softA = clamp((softCore * 0.85 + softHalo) * weight * 0.92, 0.0, 1.0);
  // Flat themes: solid inked wavy arcs, cleanly on or off so no partial alpha ghost appears.
  float flatW = p_thick * 0.55 * (0.42 + 0.58 * heightFade) * exFade * eyRaw * smoothstep(0.04, 0.42, pock);
  float on = step(0.004, flatW);
  float hardA = stroke(distUv, flatW) * on;
  float inkD = (distUv - flatW) * max(1.0, 0.12 / max(flatW, 0.0005));
  vec3 hardCol = inked(col, inkD);
  return vec4(mix(col, hardCol, isHard), mix(softA, hardA, isHard));
}`,
});

/**
 * A swept glider wing seen from below: two tapered panels lifting at the tips with a bright leading edge, a slender
 * fuselage pod and a small tailplane. Colours run from the main role on the leading edge through the deeper shade on
 * the trailing edge, with the accent on the leading strip and pod glint. The drawing stays inside its quad.
 */
export const gliderWings = defineShape({
  name: 'glider-wings',
  about: 'A swept glider wing seen from below: tapered panels with lifted tips, bright leading edge, slim pod and tailplane.',
  params: { dihedral: 0.24, chord: 0.36, sweep: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float t = clamp(ax / 0.93, 0.0, 1.0);
  float seedA = PLAY * 6.2831853;
  // Swept wing panel: tips lift with dihedral and the chord tapers toward them.
  float yc = -0.14 + p_dihedral * pow(max(t, 0.0001), 1.4) + 0.015 * sin(uv.x * 2.2 + seedA);
  float hc = p_chord * (1.0 - 0.84 * pow(max(t, 0.0001), p_sweep)) + 0.022;
  float dWing = max(abs(uv.y - yc) - hc, ax - 0.93);
  // Slender fuselage pod and a small tailplane.
  vec2 podQ = vec2(uv.x / 0.075, (uv.y + 0.02) / 0.46);
  float dPod = (length(podQ) - 1.0) * 0.075;
  vec2 tailQ = vec2(uv.x / 0.24, (uv.y + 0.38) / 0.055);
  float dTail = (length(tailQ) - 1.0) * 0.055;
  float d = min(dWing, min(dPod, dTail));
  // Wing shading: trailing edge in the deeper shade to leading edge in the main role, bright leading strip in accent.
  float chordT = clamp((uv.y - (yc - hc)) / max(2.0 * hc, 0.001), 0.0, 1.0);
  vec3 wingCol = mix(c1, c0, smoothstep(0.08, 0.92, chordT));
  wingCol = mix(wingCol, c2, smoothstep(0.55, 0.92, chordT) * 0.90);
  // Pod and tail: lighter body with a sun glint toward the nose.
  vec3 podCol = mix(c1, c0, smoothstep(-0.40, 0.50, uv.y));
  podCol = mix(podCol, c2, smoothstep(0.02, 0.40, uv.y) * 0.70);
  vec3 tailCol = mix(c1, c0, 0.45);
  float wPod = step(dPod, dWing) * step(dPod, dTail);
  float wTail = step(dTail, dWing) * (1.0 - wPod);
  vec3 col = wingCol * (1.0 - wPod - wTail) + podCol * wPod + tailCol * wTail;
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

/**
 * Rising heat shimmer over hot ground for a scene image: bends the picture behind the effect sideways in slow
 * rising ripples, strongest just above the anchor (the ground) and fading upward to `height`. Whole cycles per
 * period keep the loop seamless; PLAY holds the wave offsets across periods.
 */
export const groundHazeWarp = defineShape({
  name: 'ground-haze-warp',
  about: 'Rising heat shimmer above hot ground: bends the picture behind it in slow rising ripples, strongest low down.',
  params: { width: 4.5, height: 1.5, strength: 0.18, waves: 4, wobble: 0.8 },
  warp: true, taps: 5,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  float nx = q.x / max(p_width * 0.5, 0.05);
  float ny = q.y / max(p_height, 0.05);
  float inX = 1.0 - smoothstep(0.60, 1.0, abs(nx));
  float inY = smoothstep(-0.06, 0.05, ny) * (1.0 - smoothstep(0.58, 1.0, ny));
  float mask = inX * inY;
  if (mask <= 0.0005) return vec2(0.0);
  float tau = 6.2831853;
  float k = max(2.0, floor(p_waves + 0.5));
  float phase = U * 2.0 * tau;
  float seedA = PLAY * tau;
  float seedB = PLAY * 12.56637;
  float w1 = sin(ny * k * 5.0 - phase + sin(nx * 2.4 * p_wobble + seedA) * 1.25);
  float w2 = cos(ny * k * 7.8 - phase * 2.0 - nx * 3.2 * p_wobble + seedB);
  float w3 = sin(ny * k * 3.3 - phase + nx * 1.9 * p_wobble + seedA * 1.7);
  float dx = w1 * 0.55 + w2 * 0.30 + w3 * 0.15;
  float dy = w2 * 0.18 - w3 * 0.12;
  return vec2(dx, dy) * mask * p_strength * UNIT * 0.5;
}`,
});
