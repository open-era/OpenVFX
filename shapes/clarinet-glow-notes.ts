// Shapes for ambient.clarinet-glow-notes: a standing clarinet, the light that runs down its tube with each note, the
// aura behind it and the ripples pulsing outward.
import { defineShape } from '../core/define.ts';

// Shared geometry of the clarinet in quad coordinates: q.x = uv.x * ASPECT * FITQ, q.y = uv.y * FITQ, so a length of
// 1 is 1.42 effect units in every direction. FITQ (1.62 / 1.42) fits the instrument in a taller quad (half-width 0.80,
// half-height 1.62) so its soft light has room to fade before the quad's edge.
const GEOMETRY = `
float clTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float clBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 d = abs(p - c) - h + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
float clHalfW(float y) {
  float tube = mix(0.096, 0.130, clamp((0.60 - y) / 1.15, 0.0, 1.0));
  float t = clamp((-0.55 - y) / 0.38, 0.0, 1.0);
  float bel = 0.130 + 0.240 * t * t * (0.55 + 0.45 * t);
  return y > -0.55 ? tube : bel;
}
float clKeySD(vec2 q) {
  float a = clTaper(q, vec2(-0.122, -0.01), vec2(-0.156, -0.095), 0.013, 0.010);
  float b = clTaper(q, vec2(0.124, -0.135), vec2(0.158, -0.22), 0.013, 0.010);
  return min(a, b);
}
float clBodySD(vec2 q) {
  float tube = max(abs(q.x) - clHalfW(q.y), max(q.y - 0.60, -0.93 - q.y));
  vec2 lb = abs(q - vec2(0.0, -0.915)) - vec2(0.344, 0.012);
  float lip = length(max(lb, vec2(0.0))) - 0.022;
  float d = min(tube, lip);
  float beak = clTaper(q, vec2(0.0, 0.57), vec2(0.0, 0.855), 0.076, 0.060);
  beak = min(beak, clTaper(q, vec2(0.0, 0.85), vec2(0.052, 0.94), 0.058, 0.030));
  d = min(d, beak);
  d = min(d, clBox(q, vec2(0.0, 0.545), vec2(0.114, 0.030), 0.02));
  d = min(d, clBox(q, vec2(0.0, -0.512), vec2(0.144, 0.032), 0.022));
  d = min(d, clKeySD(q));
  return d;
}
float clHoleSD(vec2 q, float i) {
  float y = 0.38 - i * 0.115;
  return length(q - vec2(0.0, y)) - 0.024;
}
`;

/** The standing clarinet: a tube with joint bands, beak mouthpiece, side keys, tone-hole rings and a flared bell. */
export const clarinetBody = defineShape({
  name: 'clarinet-body',
  about: 'An upright clarinet silhouette painted lit from the left: mouthpiece and ligature, joint bands, side keys, seven tone-hole rings and a flared bell with a bright lip.',
  params: {},
  glsl: `${GEOMETRY}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.14085;
  float d = clBodySD(q);
  float inside = fill(d);
  float side = clamp(q.x / 0.14, -1.0, 1.0);
  vec3 paint = mix(c1, c0, 1.0 - smoothstep(-0.55, 0.85, side));
  paint *= 0.93 + 0.07 * vnoise(vec2(q.x * 26.0, q.y * 7.0) + PLAY * 5.0);
  // bell: a shaded throat just above a bright lip
  paint = mix(paint, c1, (1.0 - smoothstep(-0.90, -0.80, q.y)) * 0.55);
  paint = mix(paint, c2, (1.0 - smoothstep(-0.93, -0.895, q.y)) * 0.85);
  // joint bands
  float topBand = clBox(q, vec2(0.0, 0.545), vec2(0.114, 0.030), 0.02);
  float lowBand = clBox(q, vec2(0.0, -0.512), vec2(0.144, 0.032), 0.022);
  paint = mix(paint, c2, max(fill(topBand), fill(lowBand)) * 0.85);
  // ligature and slanted tip of the mouthpiece
  float lig = clBox(q, vec2(0.0, 0.72), vec2(0.088, 0.024), 0.012);
  paint = mix(paint, c2, fill(lig) * 0.85);
  paint = mix(paint, c2, smoothstep(0.855, 0.90, q.y) * 0.75);
  // side keys
  paint = mix(paint, c2, fill(clKeySD(q) - 0.004) * 0.85);
  // closed tone holes: dark bowls with metal rings
  float bowls = 0.0;
  float rings = 0.0;
  for (int i = 0; i < 7; i++) {
    float hd = clHoleSD(q, float(i));
    bowls = max(bowls, fill(hd));
    rings = max(rings, fill(abs(hd - 0.014) - 0.012));
  }
  paint = mix(paint, c1, bowls * 0.9);
  paint = mix(paint, c2, rings * 0.9);
  return vec4(inked(paint, d), inside);
}`,
});

/** The light of a note on the clarinet: a wave running down the tube, lit tone holes, a hot bell and a lit rim. */
export const clarinetGlow = defineShape({
  name: 'clarinet-body-glow',
  about: 'Light on the clarinet body: a bright wave front sweeping from mouthpiece to bell, tone-hole discs lighting in a fingering pattern, the bell flaring hot and the silhouette rim glowing.',
  params: { open: 4, heat: 0, front: 0, frontA: 0, bell: 0 },
  thin: '',
  glsl: `${GEOMETRY}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.14085;
  float dBody = clBodySD(q);
  float inside = fill(dBody);
  float heat = clamp(p_heat, 0.0, 1.0);
  float bell = clamp(p_bell, 0.0, 1.0);
  float frA = clamp(p_frontA, 0.0, 1.0);
  float fy = mix(0.62, -0.94, clamp(p_front, 0.0, 1.0));
  float dy = abs(q.y - fy);
  float strength = clamp(max(heat, max(bell, frA)), 0.0, 1.0);
  float throat = 1.0 - smoothstep(-0.90, -0.70, q.y);

  if (EDGE > 0.2) {
    // Soft styles: light painted with soft falloff and see-through washes.
    float rimLine = 1.0 - smoothstep(0.010, 0.030, abs(dBody));
    float rimHalo = halo(max(dBody, 0.0), 0.095);
    float fw = 0.07 + 0.05 * frA;
    float band = 1.0 - smoothstep(0.0, fw, dy);
    float bandHalo = halo(dy, fw * 3.2);
    float belM = (1.0 - smoothstep(-0.68, -0.52, q.y)) * inside;
    float belA = bell * belM;
    vec2 bm = q - vec2(0.0, -0.93);
    float bd = length(bm * vec2(1.0, 2.6)) - 0.30;
    float bh = halo(max(bd, 0.0), 0.17) * bell * smoothstep(-0.97, -0.86, uv.y);

    vec3 rgb = mix(c2, c1, clamp(0.30 + 0.70 * strength, 0.0, 1.0));
    float a = inside * (0.10 + 0.50 * heat);
    rgb = mix(rgb, c0, inside * heat * (1.0 - smoothstep(0.0, 0.085, abs(q.x))) * 0.8);
    vec3 rimRgb = mix(c1, c0, 0.25 + 0.35 * strength);
    rgb = mix(rgb, rimRgb, rimLine * (0.45 + 0.55 * strength));
    a = max(a, rimHalo * (0.10 + 0.40 * strength));
    a = max(a, rimLine * (0.35 + 0.55 * strength));
    rgb = mix(rgb, c0, clamp(band * frA * inside, 0.0, 1.0) * 0.95);
    a = max(a, band * inside * 0.95 * frA + bandHalo * (0.30 + 0.30 * inside) * frA);
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float lit = step(fi + 0.5, p_open) * heat;
      float hd = clHoleSD(q, fi);
      float rr = 0.020 + 0.030 * heat;
      float disc = 1.0 - smoothstep(-0.006, 0.012, hd - (rr - 0.024));
      float holeHalo = halo(max(hd, 0.0), 0.085);
      rgb = mix(rgb, c1, holeHalo * lit * 0.85);
      rgb = mix(rgb, c0, disc * lit);
      a = max(a, (holeHalo * 0.70 + disc) * lit);
    }
    rgb = mix(rgb, mix(c1, c0, throat * 0.9), belA);
    rgb = mix(rgb, c1, bh * 0.55);
    a = max(a, belA);
    a = max(a, bh * 0.55);
    float edgeD = min(1.0 - abs(uv.x), 1.0 - abs(uv.y));
    return vec4(rgb, clamp(a, 0.0, 1.0) * smoothstep(0.0, 0.09, edgeD));
  }

  // Flat styles: solid marks only; the light is drawn as bright shapes that grow with the note.
  float cov = 0.0;
  vec3 rgb = c2;
  float rimW = 0.016 + 0.008 * strength;
  float rim = fill(abs(dBody) - rimW);
  rgb = mix(rgb, mix(c1, c0, 0.20 + 0.45 * strength), rim);
  cov = max(cov, rim);
  float fb = 0.042 + 0.034 * frA;
  float band = fill(max(dy - fb, -dBody)) * step(0.05, frA);
  rgb = mix(rgb, c0, band);
  cov = max(cov, band);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float lit = step(fi + 0.5, p_open) * heat;
    float hd = clHoleSD(q, fi);
    float rr = 0.018 + 0.034 * lit;
    float disc = fill(hd - (rr - 0.024)) * step(0.05, lit);
    float dd = clamp((hd + 0.024) / max(rr, 1e-3), 0.0, 1.0);
    rgb = mix(rgb, mix(c1, c0, 1.0 - smoothstep(0.30, 1.0, dd)), disc);
    cov = max(cov, disc);
  }
  float belM = fill(q.y + 0.55) * inside;
  float bel = step(0.06, p_bell) * belM;
  rgb = mix(rgb, mix(c1, c0, throat), bel);
  cov = max(cov, bel);
  return vec4(rgb, cov);
}`,
});

/** An oval aura behind the clarinet that swells and brightens with each note. */
export const clarinetHalo = defineShape({
  name: 'clarinet-halo',
  about: 'A soft oval aura around an upright instrument: accent through the middle, secondary at the outer rim and primary behind the body; solid with an ink rim in flat styles.',
  params: { rx: 0.52, ry: 0.9 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv / vec2(p_rx, p_ry));
  vec3 paint = mix(c0, c1, smoothstep(0.82, 1.0, r));
  paint = mix(paint, c2, (1.0 - smoothstep(0.0, 0.30, r)) * 0.8);
  if (EDGE > 0.2) {
    return vec4(paint, pow(clamp(1.0 - r, 0.0, 1.0), 1.25));
  }
  float d = (r - 1.0) * min(p_rx, p_ry);
  return vec4(inked(paint, d), fill(d));
}`,
});

/** A sound ripple that spreads out from the clarinet with each note: a bright band, hot inner rim and soft halo. */
export const clarinetRipple = defineShape({
  name: 'clarinet-ripple',
  about: 'A ring ripple that spreads outward with a bright inner rim and a soft outer halo.',
  params: { radius: 0.5, width: 0.12, glow: 1, rx: 0.62, ry: 0.9 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv / vec2(p_rx, p_ry));
  float d = abs(r - p_radius) - p_width * 0.5;
  float edge = clamp((r - p_radius) / max(p_width * 0.5, 1e-4), -1.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(-1.0, -0.25, edge));
  rgb = mix(rgb, c2, smoothstep(0.25, 1.0, edge) * 0.8);
  if (EDGE > 0.2) {
    float band = 1.0 - smoothstep(0.0, 0.55 * p_width, abs(d));
    float haloA = halo(max(d, 0.0), p_width * 2.0 + 0.10) * 0.5 * p_glow;
    float edgeD = min(1.0 - abs(uv.x), 1.0 - abs(uv.y));
    return vec4(rgb, clamp(max(band, haloA), 0.0, 1.0) * smoothstep(0.0, 0.07, edgeD));
  }
  return vec4(rgb, fill(d));
}`,
});

/** A glowing single quaver or a beamed pair of quavers, drawn with room to glow before its quad edge. */
export const clarinetNote = defineShape({
  name: 'clarinet-note',
  about: 'A musical note glyph: one tilted quaver with a curled flag, or two noteheads joined by a beam.',
  params: { pair: 0 },
  thin: '',
  glsl: `float cnCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float cnHead(vec2 p, vec2 c, float tilt) {
  vec2 d = p - c;
  float cs = cos(tilt);
  float sn = sin(tilt);
  vec2 r = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs);
  return (length(r / vec2(0.25, 0.18)) - 1.0) * 0.18;
}
vec4 shape(vec2 uv) {
  float pair = step(0.5, p_pair);
  float tilt = -0.36;
  float h1 = cnHead(uv, vec2(-0.24, -0.40), tilt);
  float s1 = cnCap(uv, vec2(-0.005, -0.36), vec2(-0.005, 0.50), 0.045);
  vec2 fc = uv - vec2(-0.14, 0.20);
  float arcD = abs(length(fc) - 0.36) - 0.045;
  arcD = max(arcD, 0.10 - uv.y);
  arcD = max(arcD, -0.09 - uv.x);
  float single = min(min(h1, s1), arcD);
  float h2 = cnHead(uv, vec2(0.10, -0.30), tilt);
  float s2 = cnCap(uv, vec2(0.34, -0.26), vec2(0.34, 0.50), 0.045);
  float beam = cnCap(uv, vec2(-0.005, 0.475), vec2(0.34, 0.475), 0.05);
  float both = min(min(h1, s1), min(min(h2, s2), beam));
  float d = mix(single, both, pair);

  vec3 paint = mix(c1, c0, clamp(0.62 - uv.y * 0.65, 0.0, 1.0));
  vec2 sh = uv - vec2(-0.30, -0.33);
  float shine = 1.0 - smoothstep(0.2, 1.05, length(sh / vec2(0.11, 0.055)));
  paint = mix(paint, c2, shine * 0.85);
  if (EDGE > 0.2) {
    float haze = EDGE * 0.30 * halo(max(d, 0.0), 0.12);
    return vec4(paint, clamp(max(fillw(d, 0.25), haze), 0.0, 1.0));
  }
  return vec4(paint, fillw(d, 0.25));
}`,
});
