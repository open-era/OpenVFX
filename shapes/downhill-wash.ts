// Shapes for the downhill wash bands: a whole slope of alternating light bands rolling downhill (`washSheet`),
// the bright lifted crest that rides each band's leading edge (`washCrest`), and the glowing pool where the
// washes gather at the foot of the slope (`washPool`).
import { defineShape } from '../core/define.ts';

const TAU = '6.2831853';

/**
 * A broad cascade of alternating sheets of light rolling downhill as one ground-space quad. Even bands are painted
 * with c0, odd bands with c1; each band's hot leading lip blends its body colour toward c2 (accent). Soft styles get
 * glowing scalloped sheets; flat styles get bold stepped ribbons with ink outlines.
 */
export const washSheet = defineShape({
  name: 'downhill-wash-sheet',
  about:
    'A cascade of alternating light bands rolling downhill: c0 even bands, c1 odd bands, c2 hot lip and echo. ' +
    'bands sets how many, tail how long each sheet trails, wave how scalloped the fronts are, solid 1 for flat themes.',
  params: {
    bands: 5,
    tail: 0.62,
    wave: 0.6,
    phase: 0,
    span: 0.94,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 overW(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float K = clamp(floor(p_bands + 0.5), 1.0, 7.0);
  float wv = clamp(p_wave, 0.0, 1.0);
  float ph0 = p_phase;
  float au = U * ${TAU};
  float x = uv.x;
  float yy = uv.y;
  float sway = 0.04 * sin(yy * 4.2 + ph0 + au) + 0.018 * sin(yy * 8.1 - ph0 * 1.3);
  float sx = abs(x + sway) / max(p_span, 0.05);
  vec4 col = vec4(0.0);
  for (int j = 0; j < 8; j++) {
    float fj = float(j);
    if (fj < K - 0.5) {
      float ph = fract(U + fj / K);
      float seedJ = ph0 + fj * 2.399;
      float scallop = wv * (0.045 * sin(x * 4.1 + seedJ + au)
                          + 0.020 * sin(x * 9.3 - seedJ * 1.7 - au * 2.0)
                          + 0.010 * sin(x * 16.0 + seedJ * 2.3 + au * 3.0));
      float front = 0.84 - 1.68 * ph + scallop - 0.04 * wv * x * x;
      float d = yy - front;
      float grow = smoothstep(0.0, 0.14, ph) * (1.0 - smoothstep(0.84, 0.99, ph));
      float tailLen = max(p_tail * mix(0.25, 1.0, grow), 0.04);
      float sideA = 1.0 - smoothstep(0.68, 0.96, sx);
      float visSoft = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.95, 1.0, ph));

      float odd = step(0.5, mod(fj, 2.0));
      vec3 body = mix(c0, c1, odd);
      vec3 lipCol = mix(body, c2, 0.5);

      // Soft light: a translucent scalloped sheet with a hot leading lip and a little light bleeding downhill.
      float inside = clamp(1.0 - max(d, 0.0) / tailLen, 0.0, 1.0);
      float streak = 0.72 + 0.28 * sin(x * 19.0 + seedJ * 2.7 + 1.7 * sin(x * 2.6 + seedJ + yy * 2.2 - au));
      float bodyA = smoothstep(-0.008, 0.055, d) * pow(inside, 1.15) * sideA * streak;
      float lipA = exp(-abs(d - 0.014) / 0.036) * sideA * 0.9;
      float bleed = exp(min(d, 0.0) / 0.065) * (1.0 - smoothstep(-0.01, 0.015, d)) * sideA * 0.22;
      float softA = clamp(bodyA * 0.95 + lipA + bleed, 0.0, 1.0) * visSoft;
      softA *= (1.0 - smoothstep(0.82, 1.0, abs(yy))) * (1.0 - smoothstep(0.86, 1.0, sx));
      float wHot = exp(-max(d, 0.0) / 0.10);
      float wTail = smoothstep(0.38, 1.0, clamp(d / tailLen, 0.0, 1.0));
      vec3 softRgb = mix(mix(body, lipCol, wHot), mix(c2, body, 0.75), wTail * 0.75);

      // Flat themes: one bold opaque ribbon per band, its leading lip hot and its body in the band colour.
      float fp = (1.68 / K) * grow;
      float dx = (sx - 0.94) * 0.5;
      float backWave = 0.05 * fp * sin(x * 6.2 + seedJ + au);
      float dLip = max(max(-d, d - 0.30 * fp), dx);
      float dBody = max(max(-d, d - (0.76 * fp + backWave)), dx);
      dLip = max(dLip, yy - 0.94);
      dBody = max(dBody, yy - 0.94);
      float visFlat = step(0.004, ph) * (1.0 - step(0.996, ph));
      float aLip = fill(dLip) * visFlat;
      float aBody = fill(dBody) * visFlat;
      vec3 flatRgb = mix(body, lipCol, aLip);
      flatRgb = inked(flatRgb, dBody);

      col = overW(vec4(mix(softRgb, flatRgb, S), mix(softA, aBody, S)), col);
    }
  }
  return col;
}`,
});

/**
 * The bright crest of light lifted a little above one band's leading edge. It undulates with the same scallop as the
 * sheet front it rides: c0 outer crest, c1 white-hot core.
 */
export const washCrest = defineShape({
  name: 'downhill-wash-crest',
  about:
    'A bright undulating crest line riding a wash front: c0 outer crest, c1 hot core. index and bands pick its band, ' +
    'phase and wave match the sheet front, scale fits the slope wave into the quad, thick sets its size, solid 1 flat.',
  params: {
    index: 0,
    bands: 5,
    phase: 0,
    wave: 0.6,
    scale: 1,
    thick: 0.13,
    span: 0.94,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float wv = clamp(p_wave, 0.0, 1.0);
  float au = U * ${TAU};
  float x = uv.x;
  float yy = uv.y;
  float seedJ = p_phase;
  float wav = wv * (0.045 * sin(x * 4.1 + seedJ + au)
                  + 0.020 * sin(x * 9.3 - seedJ * 1.7 - au * 2.0)
                  + 0.010 * sin(x * 16.0 + seedJ * 2.3 + au * 3.0));
  float w0 = wv * (0.045 * sin(seedJ + au)
                 + 0.020 * sin(-seedJ * 1.7 - au * 2.0)
                 + 0.010 * sin(seedJ * 2.3 + au * 3.0));
  float yc = p_scale * (wav - w0 - 0.04 * wv * x * x);
  float dy = yy - yc;
  float sway = 0.02 * sin(seedJ * 0.7 + au);
  float sx = abs(x + sway) / max(p_span, 0.05);
  float side = 1.0 - smoothstep(0.66, 0.96, sx);
  float ph = fract(U + p_index / max(p_bands, 1.0));
  float visSoft = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.95, 1.0, ph));
  float visFlat = step(0.02, ph) * (1.0 - step(0.985, ph));
  float arch = sqrt(max(1.0 - 0.94 * x * x, 0.0));
  float t = max(p_thick * (0.40 + 0.60 * arch), 0.012);

  // Soft crest: a glowing undulating line with a white-hot core.
  float glow = exp(-abs(dy) / (t * 0.95)) * side * 0.8;
  float core = exp(-abs(dy) / (t * 0.34)) * side;
  float softA = clamp(glow * 0.42 + core, 0.0, 1.0) * visSoft;
  softA *= (1.0 - smoothstep(0.84, 1.0, abs(yy)));
  vec3 softRgb = mix(c0, c1, clamp(core * 1.1, 0.0, 1.0));

  // Flat themes: a bold wavy ribbon line with an inner hot stripe and an ink outline.
  float dx = (sx - 0.94) * 0.5;
  float tOut = max(t, 0.95 * PIXEL);
  float dOut = max(abs(dy) - tOut, dx);
  float tIn = t * 0.45;
  float dIn = max(abs(dy) - tIn, dx);
  float aOut = fill(dOut) * visFlat;
  float aIn = fill(dIn) * visFlat * step(0.85 * PIXEL, tIn + 0.0001);
  vec3 flatRgb = mix(c0, c1, aIn);
  flatRgb = inked(flatRgb, dOut);

  return vec4(mix(softRgb, flatRgb, S), mix(softA, aOut, S));
}`,
});

/**
 * The pooling light at the foot of the slope, swelling as washes arrive: soft styles get a breathing radial glow,
 * flat styles a crisp disc with an inner core and a detached ripple ring.
 */
export const washPool = defineShape({
  name: 'downhill-wash-pool',
  about:
    'The pool of washed light at the foot of the slope: c0 outer pool, c1 bright centre, c2 ripple ring. ' +
    'pulse swells it as washes arrive, solid 1 for flat themes.',
  params: {
    pulse: 1,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float pl = clamp(p_pulse, 0.0, 1.0);
  float r = length(uv);
  if (S > 0.5) {
    float dOuter = r - 0.82 * pl;
    float dInner = r - 0.50 * pl;
    float aOuter = fill(dOuter);
    float aInner = fill(dInner);
    vec3 rgb = mix(c0, c1, aInner);
    return vec4(inked(rgb, dOuter), aOuter);
  }
  float x = clamp(1.0 - r, 0.0, 1.0);
  float a = pow(x, 1.45) * (0.62 + 0.38 * pl);
  float rim = exp(-abs(r - 0.62 * pl) / 0.13) * 0.34;
  vec3 rgb = mix(c0, c1, pow(clamp(x * 1.6, 0.0, 1.0), 1.35));
  rgb = mix(rgb, c0, clamp(rim * 1.5, 0.0, 1.0));
  return vec4(rgb, clamp((a + rim * x) * (1.0 - smoothstep(0.88, 1.0, r)), 0.0, 1.0));
}`,
});
