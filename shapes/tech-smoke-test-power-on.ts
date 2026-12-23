// Custom shapes for tech.smoke-test-power-on: parallel copper breadboard bus rails with plated pin holes
// that light up with a travelling power wake, and a mechanical toggle switch lever that snaps over with a status LED.
import { defineShape } from '../core/define.ts';

/**
 * Parallel copper breadboard bus rails studded with plated pin-hole pads. As power clicks on, a bright current
 * wake travels outward from the centre switch along every rail, illuminating the rails and solder pads.
 * c0 is the base copper rail metal, c1 the energised power wake, c2 the bright plated pin-hole highlights.
 */
export const breadboardRails = defineShape({
  name: 'breadboard-rails',
  about: 'Parallel breadboard copper bus rails with solder pads illuminated by an outward power-on wake.',
  params: { rails: 3, wake: 0.5, width: 0.065, flash: 1, span: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  float span = clamp(p_span, 0.35, 0.9);
  float count = clamp(floor(p_rails + 0.5), 2.0, 4.0);
  float hw = max(w * 0.5, PIXEL > 0.0 ? PIXEL * 0.85 : 0.0);
  float ax = abs(uv.x);
  float dxRail = max(ax - span, 0.0);

  float dRail = 9.0;
  float dPad = 9.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = count > 1.5 ? (fi / (count - 1.0)) * 2.0 - 1.0 : 0.0;
      float ry = frac * 0.58;
      float dr = length(vec2(dxRail, uv.y - ry)) - hw;
      dRail = min(dRail, dr);

      // Evenly spaced plated solder pin-holes along each copper bus rail (mirrored left & right).
      float stepX = span * 0.36;
      float cellX = clamp(floor(ax / stepX + 0.5), 1.0, 2.0) * stepX;
      float padR = max(hw * 1.85, PIXEL > 0.0 ? PIXEL * 1.15 : 0.0);
      float dp = length(vec2(ax - cellX, uv.y - ry)) - padR;
      dPad = min(dPad, dp);
    }
  }

  float dAll = min(dRail, dPad);
  // Outward power wake front travelling from the centre toggle (x = 0) to the outer rail ends (x = span).
  float distNorm = clamp(ax / span, 0.0, 1.0);
  float wakeFront = clamp(1.0 - abs(distNorm - p_wake * 1.15) * 3.0, 0.0, 1.0);
  float powered = smoothstep(p_wake * 1.15 + 0.08, p_wake * 1.15 - 0.16, distNorm);

  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float glowA = soft * EDGE * (0.35 + 0.45 * wakeFront * clamp(p_flash, 0.3, 2.0)) * halo(max(dAll, 0.0), w * 1.8 + 0.025);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, hw);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0) * minVis;

  // Copper rail body in c0 -> energised wake current in c1 -> plated solder pads & wake crest in c2.
  vec3 col = mix(c0, c1, clamp(powered * 0.45 + wakeFront * 0.85, 0.0, 1.0));
  float padSel = (1.0 - smoothstep(-0.015, 0.018, dPad));
  col = mix(col, c2, clamp(padSel * (0.55 + 0.45 * powered) + wakeFront * 0.35, 0.0, 1.0));

  float inkD = dAll * max(1.0, 0.11 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Mechanical mini toggle switch mounted at the breadboard edge: hexagonal/round metal bushing base, pivoted
 * lever bat that snaps from left (-angle) to right (+angle), and a tiny power-on status LED beside the housing.
 * c0 is the snapped lever bat & lit power LED, c1 the mounting collar housing, c2 the hot metallic tip & LED core.
 */
export const toggleLever = defineShape({
  name: 'toggle-lever',
  about: 'A mini breadboard toggle switch whose bat snaps over to the ON position and lights a tiny power LED.',
  params: { tilt: 0.65, led: 1, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  if (sc <= 0.001) return vec4(0.0);

  vec2 p = uv / sc;
  // Switch mounting base housing & circular bushing collar centred slightly left of the LED.
  vec2 pivot = vec2(-0.1, -0.14);
  vec2 baseQ = abs(p - (pivot + vec2(0.1, -0.04))) - vec2(0.46, 0.24);
  float dBase = length(max(baseQ, 0.0)) + min(max(baseQ.x, baseQ.y), 0.0) - 0.1;
  float dCollar = length(p - pivot) - 0.24;

  // Pivoted toggle bat: snaps from -tilt (OFF) to +tilt (ON) around pivot.
  float ang = clamp(p_tilt, -0.95, 0.95);
  vec2 batDir = vec2(sin(ang), cos(ang));
  vec2 batEnd = pivot + batDir * 0.68;
  vec2 pa = p - pivot;
  vec2 ba = batEnd - pivot;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  // Classic bat-handle taper: slender neck at the pivot, rounded knob at the tip.
  float batR = mix(0.085, 0.155, pow(h, 0.85));
  float dBat = length(pa - ba * h) - max(batR, PIXEL > 0.0 ? PIXEL * 0.95 : 0.0);

  // Small round power status LED mounted right on the front-right face of the switch housing.
  vec2 ledPos = vec2(0.24, -0.18);
  float ledR = max(0.115, PIXEL > 0.0 ? PIXEL * 1.15 : 0.0);
  float distLed = length(p - ledPos);
  float dLed = distLed - ledR;

  float dHousing = min(dBase, dCollar);
  float dAll = min(min(dHousing, dBat), dLed);

  float soft = step(0.2, EDGE);
  float bodyA = fill(dAll);
  float ledGlow = soft * EDGE * clamp(p_led, 0.0, 1.5) * 0.85 * halo(max(dLed, 0.0), 0.3);
  float batGlow = soft * EDGE * 0.32 * halo(max(dBat, 0.0), 0.16);
  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, 0.09 * sc);
  float a = clamp(max(bodyA, max(ledGlow, batGlow)), 0.0, 1.0) * minVis;

  // Housing in c1, lever bat in c0->c2, faceplate LED with its own crisp rim popping bright c2 when powered ON.
  vec3 col = c1;
  if (dBat <= dHousing + 0.004) {
    float tipHot = smoothstep(0.55, 1.0, h) * smoothstep(batR, 0.0, length(pa - ba * h));
    col = mix(c0, c2, clamp(tipHot * 0.95, 0.0, 1.0));
  }
  float onLed = (1.0 - smoothstep(-0.015, 0.015, dLed));
  if (onLed > 0.01 || ledGlow > bodyA) {
    float ledCore = smoothstep(ledR * 0.95, 0.0, distLed) * clamp(p_led, 0.0, 1.25);
    vec3 ledCol = mix(c0, c2, clamp(0.25 + ledCore * 0.85, 0.0, 1.0));
    col = mix(col, ledCol, max(onLed, step(bodyA, ledGlow)));
  }

  // Ink both the outer housing silhouette and the circular LED bezel on the faceplate.
  float ledBezel = abs(dLed);
  float signedInk = dAll < 0.0 ? -min(-dAll, ledBezel * 1.15) : dAll;
  float scaledInk = signedInk * max(1.0, 0.1 / max(0.085 * sc, 1e-4));
  return vec4(inked(col, scaledInk), a);
}`,
});
