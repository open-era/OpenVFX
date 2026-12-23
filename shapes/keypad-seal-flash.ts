// Shape for ui.keypad-seal-flash: the face of a 3x3 numeric keypad whose keys flash in a wave as the seal locks.
import { defineShape } from '../core/define.ts';

/**
 * A 3x3 numeric keypad face with a seven-segment digit on each key, a status strip across the top bezel,
 * a scan band sliding down the grid and a hot lock flash across every key at the sealing moment.
 * c0: key glow & bezel highlight (primary); c1: dark bezel plate & idle key body (secondary); c2: hot flash, digits & lock pulse (core).
 */
export const keypadFace = defineShape({
  name: 'keypad-face',
  about:
    'A 3x3 numeric keypad face: dark bezel and keys with 7-segment digits that flash in a wave as a seal band scans down and locks.',
  params: {
    /** Seconds between successive keys lighting in rank order (0 lights all keys together). */
    wave: 0.032,
    /** Small seeded offset in seconds of the whole key cascade. */
    lead: 0,
    /** Seconds a key takes to heat up and cool back down. */
    flash: 0.24,
    /** Seconds from the layer start to the sealing lock pulse. */
    lock: 0.42,
    /** Layer length in seconds, used with U to read seconds from the layer clock. */
    span: 1.15,
    /** 1 in flat/opaque styles, 0 in soft translucent styles. */
    solid: 0,
    /** Brightness of the key flash and lock pulse. */
    bright: 1,
  },
  glsl: `
int kMask(int d) {
  return d == 0 ? 63 : d == 1 ? 6 : d == 2 ? 91 : d == 3 ? 79 : d == 4 ? 102
    : d == 5 ? 109 : d == 6 ? 125 : d == 7 ? 7 : d == 8 ? 127 : 111;
}
float kSeg(vec2 p, vec2 a, vec2 b, float w) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - w;
}
float kDigit(vec2 z, int mask, float th) {
  float hx = 0.078, hy = 0.130, gap = 0.019;
  float on = 1e3;
  for (int s = 0; s < 7; s++) {
    if (((mask >> s) & 1) != 0) {
      vec2 a, b;
      if (s == 0) { a = vec2(-hx + gap, hy); b = vec2(hx - gap, hy); }
      else if (s == 1) { a = vec2(hx, hy - gap); b = vec2(hx, gap); }
      else if (s == 2) { a = vec2(hx, -gap); b = vec2(hx, -hy + gap); }
      else if (s == 3) { a = vec2(-hx + gap, -hy); b = vec2(hx - gap, -hy); }
      else if (s == 4) { a = vec2(-hx, -gap); b = vec2(-hx, -hy + gap); }
      else if (s == 5) { a = vec2(-hx, hy - gap); b = vec2(-hx, gap); }
      else { a = vec2(-hx + gap, 0.0); b = vec2(hx - gap, 0.0); }
      on = min(on, kSeg(z, a, b, th));
    }
  }
  return on;
}
float kBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float br = clamp(p_bright, 0.0, 1.9);
  vec2 p = uv * vec2(0.92, 0.98);

  // Outer pad face outline; nothing outside it is drawn.
  float dPad = kBox(p, vec2(0.88, 0.94), 0.10);
  float cover = fill(dPad);
  if (cover <= 0.001) return vec4(0.0);

  float tt = U * p_span;
  float tLock = p_lock;

  // Sealing lock pulse shared by the status strip, keys and light.
  float lockPulse = smoothstep(tLock - 0.07, tLock, tt) * (1.0 - smoothstep(tLock, tLock + 0.40, tt));

  // --- Bezel plate in c1 (secondary), lighter toward the top with a bevel lip in c0 (primary).
  float yGrad = smoothstep(-0.94, 0.94, p.y);
  vec3 face = mix(c1 * 0.62, c1 * 0.98, yGrad);
  float dWell = kBox(p, vec2(0.835, 0.828), 0.055);
  float well = fillw(dWell, 0.9);
  face = mix(face, mix(c1 * 0.36, c1 * 0.28, yGrad), well * 0.94);
  float lip = (1.0 - smoothstep(0.0, 0.045, abs(dPad + 0.036))) * smoothstep(-0.4, 0.9, p.y);
  face = mix(face, c0, lip * 0.55);

  // Status / seal strip across the top bezel: dim when idle, hot at the lock.
  float dStrip = kBox(p - vec2(0.0, 0.885), vec2(0.52, 0.038), 0.018);
  float strip = fillw(dStrip, 0.30);
  vec3 stripCol = mix(mix(c1 * 0.42, c0, 0.30), c2, clamp(lockPulse * 1.2 * br, 0.0, 1.0));
  face = mix(face, stripCol, strip * 0.92);
  // Small seal slot glow inside the strip at lock.
  float slot = fillw(kBox(p - vec2(0.0, 0.885), vec2(0.34, 0.012), 0.006), 0.2);
  face = mix(face, c2, slot * clamp(lockPulse * br, 0.0, 1.0) * 0.85);

  // --- Key grid, 3 columns x 3 rows, digits 1..9 from top-left to bottom-right.
  float cx = clamp(floor((p.x + 0.84) / 0.56), 0.0, 2.0);
  float cy = clamp(floor((p.y + 0.84) / 0.56), 0.0, 2.0);
  float rank = (2.0 - cy) * 3.0 + cx;
  float digit = rank + 1.0;
  vec2 k = p - vec2((cx - 1.0) * 0.56, (cy - 1.0) * 0.56);
  float dKey = kBox(k, vec2(0.215, 0.215), 0.055);
  float keyMask = fillw(dKey, 0.55) * well;

  // Per-key flash: quick rise, hot decay, cascading in rank order.
  float t0 = 0.06 + p_lead + rank * p_wave;
  float x = (tt - t0) / max(p_flash, 0.02);
  float f = 0.0;
  if (x > 0.0 && x < 1.0) {
    float rise = smoothstep(0.0, 0.14, x);
    float decay = pow(max(0.0, 1.0 - (x - 0.14) / 0.86), 2.3);
    f = rise * decay;
  }
  float lit = clamp(max(f * 1.15, lockPulse * 0.72) * br, 0.0, 1.8);

  // Key body: dark secondary when idle, primary to hot core when lit.
  vec3 body = mix(c1 * 0.40, c1 * 0.66, smoothstep(-0.215, 0.215, k.y));
  body = mix(body, c0, clamp(lit * 0.85 + 0.04, 0.0, 1.0));
  body = mix(body, c2, clamp(lit * 0.34 - 0.08, 0.0, 0.30));
  // Bevel lip highlight across the upper-left of each key.
  float keyLip = (1.0 - smoothstep(0.0, 0.05, abs(dKey + 0.048))) * smoothstep(-0.12, 0.18, k.y + k.x * 0.4);
  body = mix(body, mix(c0, c2, clamp(lit * 0.8, 0.0, 1.0)), keyLip * (0.26 + 0.55 * clamp(lit, 0.0, 1.0)));

  // 7-segment digit: readable when idle, hot white on the flash.
  float dDigit = kDigit(k - vec2(0.0, 0.004), kMask(int(clamp(digit + 0.5, 0.0, 9.0))), 0.026);
  float dig = fillw(dDigit, 0.16);
  vec3 digCol = mix(mix(c0, c2, 0.35), mix(c1 * 0.42, c2, 0.12), smoothstep(0.12, 0.70, lit));
  body = mix(body, digCol, dig);

  // Scan band sliding down the key grid during the cascade.
  float scan = 0.0;
  if (p_wave > 0.001) {
    float prog = (tt - 0.04 - p_lead) / max(8.0 * p_wave, 0.08);
    float sOn = step(0.0, prog) * (1.0 - smoothstep(0.82, 1.22, prog));
    float yS = mix(0.98, -0.98, clamp(prog, 0.0, 1.0));
    scan = exp(-pow(abs((p.y - yS) * 11.0), 2.0)) * sOn * br;
  }
  body = mix(body, c2, clamp(scan * 0.50, 0.0, 0.80) * (0.45 + 0.55 * well));

  // Soft themes: bloom the lit key faces.
  vec3 rgb = mix(face, inked(body, dKey * 1.55), keyMask);
  rgb = inked(rgb, dPad);
  rgb += (1.0 - S) * EDGE * 0.26 * c2 * clamp(lit * 0.55 + scan * 0.35, 0.0, 1.4) * keyMask;
  return vec4(rgb, cover);
}`,
});
