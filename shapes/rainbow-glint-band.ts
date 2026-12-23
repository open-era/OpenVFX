// Shapes for the rainbow glint band: an iridescent tapered ribbon (`rainbowGlintStrip`), a sliding prismatic
// star glint with a horizontal spectral fan (`rainbowGlintFlare`), and the rainbow pool it casts on the floor
// (`rainbowGlintPool`). Every colour comes from the layer's c0, c1 and c2 roles.
import { defineShape } from '../core/define.ts';

/**
 * An iridescent band: a long tapered ribbon with a gentle arch across its length. Each layer paints one slice of
 * the band's thickness (`sliceA`..`sliceB`) with its three roles as a rainbow; `gloss = 1` paints the bright
 * highlight stripe along it instead.
 */
export const rainbowGlintStrip = defineShape({
  name: 'rainbow-glint-strip',
  about:
    'A long tapered iridescent band: c0, c1, c2 lay out as a rainbow across its thickness slice (sliceA..sliceB), ' +
    'and gloss = 1 draws its bright highlight stripe (c0 hot, c1 edge). Animate open 0..1..0 to open and close it.',
  params: {
    /** Half-length of the band inside the quad, as a share of the quad half-width. */
    span: 0.95,
    /** Half-thickness of the band at its middle, in quad half-height units. */
    halfW: 0.36,
    /** Arch height: the middle rises by bend * 0.5 and the ends drop by bend * 0.5, in quad half-height units. */
    bend: 0.18,
    /** 0..1 reveal of the band's length from the middle outward (for crisp flat-theme openings). */
    open: 1,
    /** 1 draws only the bright highlight stripe; 0 draws the rainbow body slice. */
    gloss: 0,
    /** 1 for flat/pixel themes with no see-through paint; 0 for soft glowing themes. */
    solid: 0,
    /** Start of this layer's slice of the band's thickness, 0 at the top edge and 1 at the bottom edge. */
    sliceA: 0,
    /** End of this layer's slice of the band's thickness (0 top .. 1 bottom). */
    sliceB: 1,
    /** Flat themes: which edges ink: 0 both, 1 top edge only, 2 bottom edge only, 3 none. */
    inkSide: 0,
    /** How many times the three-colour pattern repeats across the thickness slice. */
    bands: 1,
    /** Prominence of the bright gloss stripe (0..1). */
    shine: 0.6,
  },
  thin: 'halfW',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(c0, 0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float span = p_span * op;
  float xN = uv.x / max(span, 1e-4);
  if (abs(xN) >= 1.0) return vec4(c0, 0.0);
  float prof = pow(max(1.0 - xN * xN, 0.0), 0.34);
  float halfT = p_halfW * prof;
  if (halfT < 0.004) return vec4(c0, 0.0);
  float cy = p_bend * (0.5 - xN * xN);
  float dy = uv.y - cy;
  float d = abs(dy) - halfT;

  // Gloss pass: a bright curved highlight stripe near the upper third of the band.
  if (p_gloss > 0.5) {
    float tip = (1.0 - smoothstep(0.62, 1.0, abs(xN)));
    if (tip <= 0.001) return vec4(c0, 0.0);
    float gy = dy + halfT * (0.30 + 0.10 * p_shine);
    float gw = halfT * (0.07 + 0.16 * p_shine);
    float dg = abs(gy) - gw;
    vec3 grgb = mix(c0, c1, clamp(dy / (2.0 * halfT) + 0.5, 0.0, 1.0) * 0.55);
    if (S > 0.5) return vec4(inked(grgb, dg * 2.6), fill(dg) * tip);
    float a = max(fill(dg) * 0.85, EDGE * (0.3 + 0.2 * p_shine) * halo(max(dg, 0.0), gw * 2.2 + 0.02)) * tip;
    return vec4(grgb, clamp(a, 0.0, 1.0));
  }

  // Rainbow body: this layer paints the thickness slice [sliceA, sliceB] with c0 -> c1 -> c2.
  float across = clamp(0.5 - dy / (2.0 * halfT), 0.0, 1.0);
  float sb = max(p_sliceB - p_sliceA, 1e-4);
  float t = clamp((across - p_sliceA) / sb, 0.0, 1.0);
  float fw = PIXEL > 0.0 ? 0.0 : max(fwidth(across) * 0.75 + 0.0005, 0.0015);
  float mask = PIXEL > 0.0
    ? step(p_sliceA, across) * step(across, p_sliceB)
    : smoothstep(p_sliceA - fw, p_sliceA + fw, across) * (1.0 - smoothstep(p_sliceB - fw, p_sliceB + fw, across));
  float tt = fract(t * max(p_bands, 0.5) + 0.0001);
  vec3 rgb;
  if (S > 0.5) {
    float q = floor(tt * 3.0);
    rgb = q < 0.5 ? c0 : (q < 1.5 ? c1 : c2);
    rgb *= 0.84 + 0.16 * sin(3.14159265 * t);
  } else {
    float q = tt * 2.0;
    rgb = mix(c0, c1, clamp(q, 0.0, 1.0));
    rgb = mix(rgb, c2, clamp(q - 1.0, 0.0, 1.0));
    rgb *= 0.66 + 0.34 * sin(3.14159265 * t);
  }
  float cov = fill(d) * mask;
  if (S > 0.5) {
    float dInk = d;
    if (p_inkSide > 2.5) dInk = 2.0;
    else if (p_inkSide > 1.5) dInk = -dy - halfT;
    else if (p_inkSide > 0.5) dInk = dy - halfT;
    float inkD = dInk * clamp(1.0 + 0.3 * p_halfW / max(halfT, 0.02), 1.0, 10.0);
    return vec4(inked(rgb, inkD), cov);
  }
  float a = max(cov, EDGE * 0.28 * halo(max(d, 0.0), p_halfW * 0.9 + 0.02) * (1.0 - smoothstep(0.5, 1.0, abs(xN))) * mask);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * A sliding prismatic glint: a four-point star with a hot core and a horizontal anamorphic streak split into
 * c0 (hot), c1 (upper) and c2 (lower) spectral edges, plus two fainter spectral echoes above and below.
 */
export const rainbowGlintFlare = defineShape({
  name: 'rainbow-glint-flare',
  about:
    'A sliding prismatic glint: c0 hot star core and centre streak, c1 upper spectral edge and echo, c2 lower edge ' +
    'and echo. Scale its quad down to 0 and fade it for a clean finish.',
  params: {
    /** Spread of the prismatic fan: wider, longer spectral lenses and echoes (0.1..1). */
    spread: 0.55,
    /** Length of the vertical star spikes (0.5..1.25). */
    spike: 1,
    /** Brightness of the soft bloom around the core (0..1). */
    shine: 0.6,
    /** 1 for flat/pixel themes with crisp inked lenses and star; 0 for soft glowing themes. */
    solid: 0,
  },
  glsl: `vec4 glintOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float sp = clamp(p_spread, 0.1, 1.0);
  float sk = clamp(p_spike, 0.5, 1.25);
  float sh = clamp(p_shine, 0.0, 1.0);
  vec2 q = uv;

  if (S > 0.5) {
    // Flat themes: stacked horizontal spectrum lenses under a crisp four-point star, each with an ink rim.
    float Lu = 0.66 + 0.18 * sp;
    float Hu = 0.10 + 0.06 * sp;
    float off = 0.20 + 0.14 * sp;
    float Lm = 0.86;
    float Hm = 0.16 + 0.08 * sp;
    vec4 col = vec4(c2, 0.0);
    float dl = (length(vec2(q.x / (Lu * 0.86), (q.y + off * 0.86) / Hu)) - 1.0) * min(Lu * 0.86, Hu);
    col = glintOver(vec4(inked(c2, dl * 2.2), fill(dl)), col);
    float du = (length(vec2(q.x / Lu, (q.y - off) / Hu)) - 1.0) * min(Lu, Hu);
    col = glintOver(vec4(inked(c1, du * 2.2), fill(du)), col);
    float dm = (length(vec2(q.x / Lm, q.y / Hm)) - 1.0) * min(Lm, Hm);
    col = glintOver(vec4(inked(c0, dm * 2.2), fill(dm)), col);
    float Ly = 0.84 * min(sk, 1.0);
    float Wx = 0.13 + 0.05 * sp;
    float Wy = 0.11 + 0.04 * sp;
    float dV = (abs(q.x) / Wx + abs(q.y) / Ly - 1.0) * (Wx * Ly / length(vec2(Ly, Wx)));
    float dH = (abs(q.x) / Lm + abs(q.y) / Wy - 1.0) * (Lm * Wy / length(vec2(Wy, Lm)));
    float dst = min(dV, dH);
    col = glintOver(vec4(inked(c0, dst * 2.2), fill(dst)), col);
    return col;
  }

  // Soft themes: anamorphic prism streak with a spectral split, twin echoes, a spiked star and a hot core.
  float r = length(q);
  float Ly = 0.15 + 0.20 * sp;
  float lens = exp(-pow(abs(abs(q.y) / Ly), 2.0)) * exp(-pow(abs(q.x) / 0.84, 2.6));
  float split = clamp(q.y / (Ly * 1.9) + 0.5, 0.0, 1.0);
  vec3 fan = mix(c2, c1, split);
  fan = mix(fan, c0, clamp(exp(-pow(abs(q.y / (Ly * 0.24)), 2.0)) * (0.55 + 0.35 * sh), 0.0, 1.0));
  float off = 0.24 + 0.20 * sp;
  float ew = 0.055 + 0.035 * sp;
  float eLen = 0.58 + 0.16 * sp;
  float echoU = exp(-pow(abs((q.y - off) / ew), 2.0)) * exp(-pow(abs(q.x) / eLen, 2.0));
  float echoL = exp(-pow(abs((q.y + off) / ew), 2.0)) * exp(-pow(abs(q.x) / eLen, 2.0));
  float wvec = exp(-pow(abs(abs(q.y) / (Ly * 2.1)), 2.0)) * exp(-pow(abs(q.x) / 0.84, 2.0));
  float wv = 0.030 + 0.012 * sp;
  float wh = 0.028 + 0.012 * sp;
  float vSpike = exp(-pow(abs(q.x) / wv, 1.5)) * pow(max(0.0, 1.0 - abs(q.y) / (0.82 * min(sk, 1.02))), 2.0);
  float hSpike = exp(-pow(abs(q.y) / wh, 1.5)) * pow(max(0.0, 1.0 - abs(q.x) / 0.86), 2.0);
  float core = exp(-r * r * 120.0);
  float bloom = exp(-r * r * 18.0);
  vec4 col = vec4(c2, clamp(echoL * 0.95 + wvec * 0.26, 0.0, 1.0));
  col = glintOver(vec4(c1, clamp(echoU * 0.95, 0.0, 1.0)), col);
  col = glintOver(vec4(fan, clamp(lens * 0.95, 0.0, 1.0)), col);
  vec3 sparkCol = mix(c0, c1, 0.35 * clamp(abs(q.x) / 0.5, 0.0, 1.0));
  sparkCol = mix(sparkCol, c2, 0.30 * clamp(abs(q.y) / 0.5, 0.0, 1.0));
  col = glintOver(vec4(sparkCol, clamp(max(vSpike, hSpike) * 0.98, 0.0, 1.0)), col);
  col = glintOver(vec4(c0, clamp(core + bloom * (0.25 + 0.2 * sh), 0.0, 1.0)), col);
  float lim = 1.0 - smoothstep(0.70, 0.88, max(abs(q.x), abs(q.y)));
  return vec4(col.rgb, clamp(col.a, 0.0, 1.0) * lim);
}`,
});

/**
 * The rainbow pool the sliding glint casts on the ground: a wide soft spectral streak with a bright hot centre at
 * `glide`, fading out cleanly inside the quad. Flat themes draw a crisp inked ellipse that shrinks with open.
 */
export const rainbowGlintPool = defineShape({
  name: 'rainbow-glint-pool',
  about:
    'A ground pool of rainbow light under a sliding glint: c0, c1, c2 cycle along the band, c0 is the hot core at ' +
    'glide. Animate glide -1..1 to slide the pool and open 0..1 to fade or shrink it away.',
  params: {
    /** Half-span of the band in quad half-width units, so glide and the pool measure in band coordinates. */
    span: 0.9,
    /** Slide of the pool's centre along the band, -1..1 (0 is the middle). */
    glide: 0,
    /** 0..1 reveal of the pool (smooth cover in soft themes, size in flat ones). */
    open: 1,
    /** Size and strength of the pool (0..1). */
    pool: 0.6,
    /** Hue phase offset along the band, in turns. */
    phase: 0.05,
    /** 1 for flat/pixel themes with opaque crisp paint; 0 for soft glowing themes. */
    solid: 0,
  },
  thin: 'pool',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(c0, 0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float span = max(p_span, 1e-4);
  float xN = uv.x / span;
  float gl = clamp(p_glide, -0.9, 0.9);
  float dx = xN - gl;
  float pool = clamp(p_pool, 0.0, 1.0);
  float pw = 0.22 + 0.22 * pool;
  float ax = p_span * SIZE.x / max(SIZE.y, 1e-3);
  float qx = dx * ax;
  float h = fract(0.5 + xN * 0.55 + p_phase);
  float h3 = h * 3.0;
  vec3 rgb = mix(c0, c1, clamp(h3, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(h3 - 1.0, 0.0, 1.0));
  rgb = mix(rgb, c0, clamp(h3 - 2.0, 0.0, 1.0));

  if (S > 0.5) {
    float w = max(pw * op, 0.01);
    float hgt = 0.86 * pow(op, 0.8);
    float pwU = w * ax;
    float d = (length(vec2(qx / max(pwU, 0.01), uv.y / max(hgt, 0.01))) - 1.0) * min(pwU, hgt);
    float di = (length(vec2(qx / max(pwU * 0.5, 0.01), uv.y / max(hgt * 0.5, 0.01))) - 1.0) * min(pwU * 0.5, hgt * 0.5);
    vec3 c = mix(rgb, c1, fill(di) * 0.75);
    c = mix(c, c0, fill(di * 0.5) * 0.45);
    return vec4(inked(c, d * 1.4), fill(d));
  }

  float pwU = pw * ax;
  float a = exp(-pow(abs(qx) / max(pwU, 0.01), 2.0)) * exp(-pow(abs(uv.y) / 0.52, 2.0));
  float broad = exp(-pow(abs(uv.y) / 0.16, 2.0)) * (1.0 - smoothstep(0.7, 1.0, abs(xN))) * 0.22;
  float cov = clamp((a * 0.72 + broad) * (0.3 + 0.7 * pool), 0.0, 1.0) * op;
  cov *= (1.0 - smoothstep(1.02, 1.16, abs(xN)));
  rgb = mix(rgb, c1, clamp(a * 0.45, 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
