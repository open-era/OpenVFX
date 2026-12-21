// A luminous ceremonial mask: a carved face plate with glowing eye slits, brow lines, cheek runes,
// a forehead diamond sigil and a lit rim. Colour roles: c0 face plate, c1 recesses and patina, c2 glowing marks.
import { defineShape } from '../core/define.ts';

export const luminousMask = defineShape({
  name: 'luminous-mask',
  about: 'A glowing carved face mask with lit eye slits, a forehead sigil, cheek grooves and a luminous rim.',
  params: {
    /** How widely the eye slits open and how brightly the marks shine, 0..1.2. */
    open: 0.35,
    /** Strength of the soft outer aura in the soft themes. */
    aura: 1,
    /** Where the diagonal reveal gleam lies across the plate, 0..1. */
    sheen: 0,
    /** Per-play phase for the patina and shimmer. */
    phase: 0,
  },
  glsl: `float plateSdf(vec2 p) {
  float yn = clamp(p.y / 0.88, -1.0, 1.0);
  float w = 0.63 * (0.90 + 0.10 * yn) * mix(0.58, 1.0, smoothstep(-1.0, 0.08, yn));
  float rx = abs(p.x / max(w, 0.04));
  float ry = abs(p.y / 0.88);
  float r = pow(pow(rx, 2.35) + pow(ry, 2.35), 1.0 / 2.35);
  return (r - 1.0) * min(w, 0.88);
}
vec2 eyeLocal(vec2 p) {
  vec2 e = vec2(abs(p.x) - 0.24, p.y - 0.13);
  float c = cos(0.30), s = sin(0.30);
  return vec2(e.x * c + e.y * s, -e.x * s + e.y * c);
}
vec4 shape(vec2 uv) {
  // Leave a margin around the plate for the soft outer aura.
  vec2 p = uv / 0.80;
  float op = clamp(p_open, 0.0, 1.2);
  float vis = clamp(p_open, 0.0, 1.0);
  float dFace = plateSdf(p);
  float inside = fill(dFace);
  float ax = abs(p.x);

  // Aged face plate: primary body, secondary patina and carved recesses.
  float n = fbm(p * 4.6 + vec2(p_phase * 9.0, p_phase * 4.0));
  float shade = 0.16 + 0.26 * smoothstep(0.30, 0.80, n) + 0.26 * (1.0 - smoothstep(-0.86, 0.12, p.y));
  vec3 rgb = mix(c0, c1, clamp(shade, 0.0, 0.82));

  // Recessed eye sockets.
  vec2 e = eyeLocal(p);
  float ry = mix(0.022, 0.074, clamp(op, 0.0, 1.0));
  float dSock = (length(e / vec2(0.205, ry + 0.052)) - 1.0) * (ry + 0.052);
  float socket = fillw(dSock, 0.12) * inside;
  rgb = mix(rgb, mix(c1, c0, 0.10), socket * 0.86);

  // Brow ridges, cheek runes and nose bridge.
  float browY = 0.315 + 0.105 * sin(clamp((ax - 0.04) / 0.46, 0.0, 1.0) * 1.85);
  float browM = smoothstep(0.05, 0.11, ax) * (1.0 - smoothstep(0.43, 0.52, ax));
  float brow = stroke(p.y - browY, 0.016) * browM * inside;
  rgb = mix(rgb, c1, brow * 0.88);
  float dCheek = abs(length(vec2(ax - 0.15, p.y + 0.275)) - 0.30);
  float cheekM = smoothstep(-0.63, -0.56, p.y) * (1.0 - smoothstep(-0.08, -0.01, p.y)) * smoothstep(0.10, 0.16, ax);
  float cheek = stroke(dCheek, 0.017) * cheekM * inside;
  rgb = mix(rgb, c1, cheek * 0.86);
  float dCheek2 = abs(length(vec2(ax - 0.15, p.y + 0.275)) - 0.205);
  float cheek2 = stroke(dCheek2, 0.013) * cheekM * smoothstep(0.13, 0.18, ax) * inside;
  rgb = mix(rgb, c1, cheek2 * 0.75);
  float noseM = smoothstep(-0.21, -0.15, p.y) * (1.0 - smoothstep(0.20, 0.26, p.y));
  float nose = stroke(ax - 0.006, 0.016) * noseM * inside;
  rgb = mix(rgb, c1, nose * 0.82);

  // Mouth slit with a thin line of light.
  float dMouth = (length(vec2(p.x / 0.17, (p.y + 0.43) / 0.060)) - 1.0) * 0.060;
  rgb = mix(rgb, c1, fillw(dMouth, 0.06) * inside * 0.92);
  float mouthLine = stroke(p.y + 0.43, 0.012) * (1.0 - smoothstep(0.10, 0.15, abs(p.x))) * inside;
  rgb = mix(rgb, c2, mouthLine * (0.45 + 0.55 * vis));

  // Forehead sigil: a diamond outline around a lit core.
  float dSig = (abs(p.x) * 0.95 + abs(p.y - 0.47) * 1.28 - 0.185) * 0.62;
  float sigRing = stroke(dSig, 0.017) * inside;
  float sigCore = fillw(dSig + 0.075, 0.06) * inside;
  rgb = mix(rgb, c2, sigRing * (0.40 + 0.60 * vis));
  rgb = mix(rgb, mix(c2, c0, 0.35), sigCore * (0.30 + 0.70 * vis));

  // Luminous rim band inside the silhouette.
  float rim = stroke(dFace + 0.058, 0.044) * inside;
  rgb = mix(rgb, c2, rim * (0.42 + 0.42 * vis));

  // Eye slits: accent glow with a hotter inner core.
  float dEye = (length(e / vec2(0.154, ry)) - 1.0) * ry;
  float eye = fillw(dEye, 0.08) * inside;
  float eyeCore = fillw((length(e / vec2(0.094, ry * 0.50)) - 1.0) * ry * 0.50, 0.05) * inside;
  rgb = mix(rgb, c2, eye * (0.62 + 0.38 * vis));
  rgb = mix(rgb, mix(c2, c0, 0.42), eyeCore * (0.30 + 0.55 * vis));
  float eyeHalo = halo(max(dEye, 0.0), 0.17) * inside * EDGE;
  rgb = mix(rgb, c2, eyeHalo * 0.30 * vis);
  float sigHalo = halo(max(dSig, 0.0), 0.14) * inside * EDGE;
  rgb = mix(rgb, c2, sigHalo * 0.25 * vis);

  // A diagonal gleam that sweeps across the plate as it reveals.
  float sweep = mix(-1.05, 1.05, clamp(p_sheen, 0.0, 1.0));
  float band = 1.0 - smoothstep(0.0, 0.16, abs((p.x * 0.62 - p.y * 0.78) - sweep));
  rgb = mix(rgb, mix(c0, c2, 0.45), band * inside * 0.28);

  rgb = inked(rgb, dFace);

  // Soft outer aura in the soft themes; EDGE scales it down to almost nothing in the flat styles.
  float aura = EDGE * p_aura * 0.55 * halo(max(dFace, 0.0), 0.21);
  rgb = mix(rgb, c2, aura * (1.0 - inside) * 0.9);
  return vec4(rgb, max(inside, aura));
}`,
});
