// Shapes for the vest stripe pulse: a sleeveless chest vest wrapped on a cylindrical torso with parallel inlaid
// channels (vestShell), the gold pulses climbing those channels (vestPulses) and the glow behind the vest
// (vestHalo). All three share the same torso silhouette so the pulses sit exactly on the shell's channels.
import { defineShape } from '../core/define.ts';

/**
 * Shared torso silhouette lines: expects qx (warped chest x), qy (height, +/-1 across the torso) and A0 (the chest
 * quad's width over height). Leaves Hw (torso half width) and d (signed distance to the vest: torso, shoulder
 * straps, scooped neck, cut arm holes) in scope.
 */
const SILHOUETTE = `  float Hw = (A0 / 1.04) * 0.98;
  float rd = 0.13 * Hw;
  // Torso body: spans qy -0.91 .. 0.45.
  vec2 dT = abs(vec2(qx, qy + 0.23)) - vec2(Hw, 0.68) + rd;
  float dTorso = length(max(dT, 0.0)) + min(max(dT.x, dT.y), 0.0) - rd;
  // Shoulder straps: straight up from the armpits to qy 0.92.
  float rds = 0.10 * Hw;
  vec2 dS = abs(vec2(abs(qx) - Hw * 0.64, qy - 0.64)) - vec2(Hw * 0.32, 0.28) + rds;
  float dStrap = length(max(dS, 0.0)) + min(max(dS.x, dS.y), 0.0) - rds;
  float dVest = min(dTorso, dStrap);
  // Scooped collar and arm holes cut out of the silhouette.
  float nxr = max(Hw * 0.36, 1e-4);
  float dNeck = (length(vec2(qx / nxr, (qy - 1.10) / 0.56)) - 1.0) * min(nxr, 0.56);
  float axr = max(Hw * 0.32, 1e-4);
  float dArm = (length(vec2((abs(qx) - Hw * 1.03) / axr, (qy - 0.66) / 0.42)) - 1.0) * min(axr, 0.42);
  float d = max(max(dVest, -dNeck), -dArm);
`;

/**
 * A sleeveless armored vest: a chest body that wraps a cylinder, two shoulder straps, a scooped neck and cut arm
 * holes. Fabric shades from c0 (lit face) to c1 (shade) across the curved chest, with a waist hem band and thin
 * side rails in c2. Parallel vertical channels (p_stripes, spread across p_arc radians each side of the chest) are
 * inlaid as beveled grooves with c2 rails; the pulse shader uses the same channel positions.
 */
export const vestShell = defineShape({
  name: 'vest-stripe-shell',
  about: 'A sleeveless chest vest on a cylindrical torso, with parallel beveled channels inlaid in the fabric.',
  params: { stripes: 5, arc: 0.74, channel: 0.085 },
  glsl: `vec4 shape(vec2 uv) {
  float A0 = max(ASPECT, 0.05);
  float qy = uv.y;
  float r = 0.86 + 0.14 * sin(3.14159265 * clamp((qy + 1.0) * 0.5, 0.0, 1.0));
  float qx = uv.x * A0 / r;
${SILHOUETTE}  if (d > 0.28) return vec4(0.0);

  // Cylinder shading across the curving chest.
  float nx = clamp(qx / max(Hw, 1e-4), -1.0, 1.0);
  float nz = sqrt(max(1.0 - nx * nx, 0.0));
  vec3 nrm = vec3(nx, -0.12, nz);
  float lum = 0.22 + 0.72 * max(dot(nrm, normalize(vec3(-0.46, 0.36, 0.81))), 0.0);
  float flatK = 1.0 - smoothstep(0.10, 0.28, EDGE);
  lum = mix(lum, floor(lum * 3.4 + 0.42) / 3.4, flatK);
  vec3 fabric = mix(c1, c0, clamp(lum, 0.0, 1.0));

  // Waist hem band, side rim light and centre placket.
  float hem = 1.0 - smoothstep(-0.80, -0.74, qy);
  fabric = mix(fabric, mix(c1, c2, 0.78), hem * 0.82);
  float rim = smoothstep(0.78, 0.99, abs(nx));
  fabric = mix(fabric, c2, rim * 0.24);
  float plack = 1.0 - smoothstep(0.0, 0.022 * A0 / 1.04, abs(qx));
  fabric = mix(fabric, c1 * 0.68, plack * 0.52);

  // Inlaid vertical channels.
  float N = clamp(floor(p_stripes + 0.5), 2.0, 8.0);
  float sinOut = sin(1.35);
  float dCh = 1e3;
  float chAcross = 0.0;
  float chFade = 1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < N - 0.5) {
      float phi = (fi / (N - 1.0) - 0.5) * 2.0 * p_arc;
      float cosP = cos(phi);
      float sx = (A0 / 1.04) * sin(phi) / sinOut;
      float hw = max(p_channel * (A0 / 1.04) * cosP, 1e-4);
      float di = abs(qx - sx) - hw;
      if (di < dCh) {
        dCh = di;
        chAcross = (qx - sx) / hw;
        chFade = cosP;
      }
    }
  }
  float covCh = fillw(dCh, 0.16);
  float rimRail = smoothstep(0.66, 0.93, abs(chAcross));
  float bevel = smoothstep(-0.95, -0.34, chAcross) * (1.0 - smoothstep(-0.34, 0.22, chAcross));
  vec3 groove = mix(c1 * 0.70, c2, 0.56 + 0.22 * chFade);
  groove = mix(groove, c2, rimRail * 0.88);
  groove = mix(groove, c0, bevel * 0.32);
  fabric = mix(fabric, groove, covCh * 0.94);

  return vec4(inked(fabric, d), fill(d));
}`,
});

/**
 * The gold pulses climbing the channels: for each stripe a vertical wake below a bright head that climbs from the
 * hem to the collar, staggered by p_stagger seconds, with a hot core bead and a brief arrival ring. After reaching
 * the top the wake retracts and the bead shrinks away. c0 is the gold body, c1 the hot core, c2 the deep tail.
 */
export const vestPulses = defineShape({
  name: 'vest-stripe-pulses',
  about: 'Gold beads with fading wakes climbing each parallel channel of the vest, flaring as they reach the collar.',
  params: { stripes: 5, arc: 0.74, channel: 0.085, stagger: 0.055, travel: 0.78, tail: 0.45, bead: 0.14, gain: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float A0 = max(ASPECT, 0.05);
  float qy = uv.y;
  float r = 0.86 + 0.14 * sin(3.14159265 * clamp((qy + 1.0) * 0.5, 0.0, 1.0));
  float qx = uv.x * A0 / r;
${SILHOUETTE}  if (d > 0.25) return vec4(0.0);
  float sil = fillw(d, 0.24);

  float N = clamp(floor(p_stripes + 0.5), 2.0, 8.0);
  float sinOut = sin(1.35);
  float yBot = -0.82;
  float yTop = 0.52;
  float span = yTop - yBot;
  float tailLen = max(p_tail * span, 0.04);
  float linger = 0.32;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < N - 0.5) {
      float phi = (fi / (N - 1.0) - 0.5) * 2.0 * p_arc;
      float cosP = cos(phi);
      float sx = (A0 / 1.04) * sin(phi) / sinOut;
      float chHw = max(p_channel * (A0 / 1.04) * cosP, 1e-4);
      float elapsed = T - fi * p_stagger;
      float p = clamp(elapsed / max(p_travel, 0.05), 0.0, 1.0);
      float pc = mix(p, 0.20 + 0.52 * smoothstep(0.0, 1.0, p), p_calm);
      float pe = 0.55 * pc + 0.45 * smoothstep(0.0, 1.0, pc);
      float headY = mix(yBot, yTop, pe);
      float after = clamp((elapsed - p_travel) / linger, 0.0, 1.0);
      float shrink = 1.0 - after;
      float rise = smoothstep(0.0, 0.07, elapsed);
      if (elapsed > 0.0 && shrink > 0.002) {
        float dx = abs(qx - sx);
        float wHalf = chHw * 0.72;
        float curTail = tailLen * shrink;
        float wakeT = clamp(1.0 - max(headY - qy, 0.0) / max(curTail, 0.02), 0.0, 1.0);
        float below = step(qy, headY + 0.006);
        float ripple = 0.88 + 0.12 * sin(qy * 46.0 - T * 26.0 + fi * 1.7 + PLAY * 6.28);
        float wakeI = wakeT * wakeT * (0.26 + 0.74 * wakeT) * ripple;
        float shapeW = fillw(dx - wHalf, 0.18) * below * smoothstep(0.0, 0.14, wakeT);
        float glowW = EDGE * halo(max(dx - wHalf, 0.0), 0.085) * wakeT * shrink * below;
        vec3 wakeCol = mix(c2, c0, clamp(wakeT * 1.30, 0.0, 1.0));
        wakeCol = mix(wakeCol, c1, clamp((wakeT - 0.78) * 4.0, 0.0, 1.0) * 0.80);
        float wa = clamp(max(shapeW, 0.58 * glowW), 0.0, 1.0);
        rgb = mix(rgb, wakeCol, wa);
        alpha = max(alpha, wa);

        // Bead head.
        float brBase = max(p_bead, 0.02) * (0.58 + 0.42 * cosP);
        float br = brBase * rise * (0.34 + 0.66 * shrink);
        float bd = length(vec2(qx - sx, qy - headY));
        float beadCov = fillw(bd - br, 0.20);
        float beadGlow = EDGE * p_gain * halo(max(bd - br, 0.0), br * 1.30 + 0.05) * rise * shrink;
        vec3 beadCol = mix(c1, c0, smoothstep(br * 0.12, br * 0.72, bd));
        float ba = clamp(max(beadCov, 0.58 * beadGlow), 0.0, 1.0);

        // Arrival ring where the stripe meets the collar.
        float ringR = brBase * (1.30 + 2.40 * after);
        float ringW = brBase * 0.24 * shrink;
        float ringD = abs(bd - ringR) - max(ringW, 0.004);
        float ringCov = fillw(ringD, 0.22) * step(0.001, after) * step(after, 0.995);
        vec3 colBead = mix(beadCol, c1, ringCov * 0.55);
        float btot = clamp(max(ba, ringCov), 0.0, 1.0);
        rgb = mix(rgb, colBead, btot);
        alpha = max(alpha, btot);
      }
    }
  }
  return vec4(rgb, alpha * sil);
}`,
});

/**
 * The glow of the pulse sweep behind the vest. In the soft themes it is an aura hugging the vest silhouette; in the
 * flat themes (EDGE 0.2 or less) it is a solid outlined contour band just outside the silhouette. c0 is the bright
 * inner tone, c1 the quiet outer tone, c2 the rim tint.
 */
export const vestHalo = defineShape({
  name: 'vest-stripe-halo',
  about: 'A glow hugging the vest silhouette: soft aura in soft styles, an outlined contour band in flat styles.',
  params: { band: 0.045, gain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float A0 = max(ASPECT, 0.05);
  float S = 1.36;
  float qy = uv.y * S;
  float r = 0.86 + 0.14 * sin(3.14159265 * clamp((qy + 1.0) * 0.5, 0.0, 1.0));
  float qx = uv.x * A0 * S / r;
${SILHOUETTE}  float du = d / S;
  float softK = clamp(EDGE * 1.15, 0.0, 1.0);
  // Flat styles: a contour band just outside the vest silhouette.
  float halfW = p_band * (0.65 + 0.35 * clamp(p_gain, 0.0, 2.0));
  float bandD = abs(du - halfW) - halfW * 0.85;
  float bandCov = fillw(bandD, 0.18);
  vec3 bandCol = inked(mix(c1, c0, 0.62), bandD);
  // Soft styles: glow hugging the silhouette.
  float outside = max(du, 0.0);
  float near = halo(outside, 0.20);
  float wide = halo(outside, 0.44);
  float edgeFade = 1.0 - smoothstep(0.80, 0.995, max(abs(uv.x), abs(uv.y)));
  float glowA = p_gain * (0.52 * near + 0.26 * wide) * edgeFade;
  vec3 glowCol = mix(c1, c0, clamp(0.42 + 0.58 * near, 0.0, 1.0));
  float cov = clamp(mix(bandCov, glowA, softK), 0.0, 1.0);
  return vec4(mix(bandCol, glowCol, softK), cov);
}`,
});
