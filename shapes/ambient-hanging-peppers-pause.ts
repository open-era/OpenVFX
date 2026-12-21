// Shapes for ambient.hanging-peppers-pause: dried chili pods with their leafy calyx and stem, the looped rope
// knot that hangs from the nail, and the nail itself. All GLSL ES 3.00 and WGSL-portable; no colour is written
// here, every part is painted from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/** A single dried chili pod with its calyx and stem, shoulder up, hooked tip down. */
export const chiliPod = defineShape({
  name: 'hanging-pepper-pod',
  about: 'A curved dried chili pod with a leafy five-point calyx and stem at the shoulder, a hooked pointed tip and a glossy streak.',
  params: {
    /** Sideways hook of the pointed tip in uv, negative or positive (-1..1). */
    bend: 0,
    /** Fatness of the pod body (0.2..1). */
    plump: 0.55,
    /** Brightness of the glossy streak along the shoulder (0..1.5). */
    gloss: 0.85,
    /** How visible the lengthwise dried-skin ridges are (0..1). */
    dry: 0.55,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float bend = clamp(p_bend, -1.2, 1.2);
  float plump = clamp(p_plump, 0.2, 1.0);
  float gloss = clamp(p_gloss, 0.0, 1.5);
  float dry = clamp(p_dry, 0.0, 1.0);

  // t runs from the blunt shoulder (0) down to the pointed tip (1).
  float t = clamp((0.86 - uv.y) / 1.74, 0.0, 1.0);
  // The centreline hooks sideways near the tip.
  float cx = bend * 0.68 * t * t;
  float x = uv.x - cx;
  // Half-width profile: rounded shoulder under the calyx, fullest high up, then a long taper to the point.
  float prof = pow(smoothstep(0.0, 0.18, t), 0.5) * pow(max(1.0 - t, 0.0), 0.65) * 1.12;
  float w = plump * 0.78 * prof;
  vec2 q = vec2(abs(x) - w, uv.y - 0.84);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

  // Dried-skin ridges run lengthwise and pinch out toward the tip.
  float ridge = sin(x / max(w, 0.02) * 6.5 + t * 3.0) * 0.5 + 0.5;
  float shade = smoothstep(-0.35, 1.0, x / max(w, 0.02)) * 0.72 + 0.24 * t;
  shade = clamp(shade + dry * 0.14 * (ridge - 0.5), 0.0, 1.0);

  // Glossy streak along the lit shoulder.
  float gx = x / max(w, 0.02) + 0.40;
  float gy = (t - 0.28) / 0.28;
  float streak = max(0.0, 1.0 - abs(gx) * 1.25) * max(0.0, 1.0 - gy * gy);
  streak *= gloss * smoothstep(0.03, 0.14, t) * (1.0 - smoothstep(0.72, 0.95, t));

  vec3 body = mix(c0, c1, shade);
  body = mix(body, c2, clamp(streak, 0.0, 1.0) * 0.85);

  // Stem: a short tapering capsule running up from the calyx toward the cord.
  vec2 p0 = vec2(0.0, 0.74);
  vec2 p1 = vec2(-bend * 0.04, 0.99);
  vec2 seg = p1 - p0;
  float h = clamp(dot(uv - p0, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
  float dStem = length(uv - (p0 + seg * h)) - mix(0.09, 0.05, h);

  // Calyx: a five-pointed leafy star draped over the shoulder of the pod.
  vec2 s = uv - vec2(0.0, 0.74);
  s.x = s.x / 0.34;
  s.y = s.y / mix(0.17, 0.25, step(0.0, -s.y));
  float cr = length(s);
  float ca = atan(s.y, s.x);
  float pointy = 0.62 + 0.38 * (0.5 + 0.5 * cos(ca * 5.0 + 3.14159265));
  float dCap = (cr - pointy) * 0.22;
  float dTop = min(dStem, dCap);

  // Calyx is pale at its crown and darker at the pointed sepals, so it reads on dark and light grounds.
  vec3 calyx = mix(c2, c1, clamp((cr - 0.32) / 0.6, 0.0, 1.0));
  calyx = mix(calyx, c2, smoothstep(0.5, 0.95, h) * 0.45);

  float dAll = min(d, dTop);
  vec3 col = mix(body, calyx, fill(dTop));
  return vec4(inked(col, dAll), fill(dAll));
}`,
});

/** Looped cord knot that hangs over the nail, with a wrapped knot and two frayed tails. */
export const ropeKnot = defineShape({
  name: 'hanging-pepper-knot',
  about: 'A looped rope knot with twisted cord strands, a wrapped knot and two short frayed tails.',
  params: {
    /** Number of rope twist stripes around the loop (4..14). */
    wrap: 9,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float wrap = clamp(floor(p_wrap + 0.5), 4.0, 14.0);

  // Loop of cord hanging over the nail.
  vec2 lc = uv - vec2(0.0, 0.44);
  float lr = length(lc);
  float la = atan(lc.y, lc.x);
  float dLoop = abs(lr - 0.36) - 0.060;
  float twistL = 0.5 + 0.5 * sin(la * wrap + lr * 22.0);

  // Wrapped knot at the bottom of the loop.
  vec2 kp = uv - vec2(0.0, -0.26);
  vec2 kq = abs(kp) - vec2(0.10, 0.14);
  float dKnot = length(max(kq, 0.0)) + min(max(kq.x, kq.y), 0.0) - 0.09;
  float twistK = 0.5 + 0.5 * sin((kp.x + kp.y) * 24.0);

  // Two short frayed tails below the knot.
  vec2 t1 = uv - mix(vec2(-0.05, -0.42), vec2(-0.14, -0.82), clamp((-0.42 - uv.y) / 0.40, 0.0, 1.0));
  vec2 t2 = uv - mix(vec2(0.05, -0.42), vec2(0.13, -0.76), clamp((-0.42 - uv.y) / 0.34, 0.0, 1.0));
  float dT1 = length(t1) - 0.048;
  float dT2 = length(t2) - 0.042;

  float d = min(min(dLoop, dKnot), min(dT1, dT2));
  vec3 loopCol = mix(c0, c1, twistL);
  vec3 knotCol = mix(c1, c0, twistK);
  vec3 col = loopCol;
  col = mix(col, knotCol, fill(dKnot));
  col = mix(col, mix(c1, c2, clamp(0.35 - uv.y * 0.8, 0.0, 1.0)), fill(min(dT1, dT2)) * 0.75);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Wrought iron nail with a round head that the rope loop hangs over. */
export const ironHook = defineShape({
  name: 'hanging-pepper-hook',
  about: 'A stout wrought iron nail with a round head and collar that holds the looped cord.',
  params: {
    /** Thickness of the iron nail (0.5..1.5). */
    gauge: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float g = clamp(p_gauge, 0.5, 1.5);
  // Tapered nail shaft running from the wall on the left out to the head on the right.
  float ry = 0.17 * g * mix(0.72, 1.0, smoothstep(-0.9, 0.35, uv.x));
  float dShaft = max(abs(uv.y) - ry, uv.x - 0.5);
  dShaft = max(dShaft, -uv.x - 0.95);
  // Rounded head and a raised collar just behind it.
  float dHead = (length((uv - vec2(0.62, 0.0)) / vec2(0.2, 0.33)) - 1.0) * 0.16;
  float dCollar = (length((uv - vec2(0.44, 0.0)) / vec2(0.065, 0.28)) - 1.0) * 0.12;
  float d = min(dShaft, min(dHead, dCollar));
  // Lit upper face and a soft sheen along the shaft.
  float shade = clamp(0.5 + 0.5 * uv.y / max(0.17 * g, 0.04), 0.0, 1.0);
  vec3 col = mix(c1, c0, shade);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.085, abs(uv.y + 0.07 * g))) * 0.38);
  return vec4(inked(col, d), fill(d));
}`,
});
