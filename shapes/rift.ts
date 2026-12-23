// Ragged vertical space-tear shapes for portal.rift: `riftTear` draws the dark eye-shaped void interior with a faint
// inner swirl, and `riftEdge` draws the glowing unevenly flickering jagged rim on top so games can restyle each part.
// Every animated term reads U with integer frequencies (never T or SEED), so looping layers wrap seamlessly.
import { defineShape } from '../core/define.ts';

const RIFT_PARAMS = {
  /** Vertical half-length of the slit in uv units (leave margin for tips and glow). */
  len: 0.82,
  /** Horizontal half-width of the eye opening in isotropic uv units (relative to quad height). */
  slit: 0.34,
  /** 0..1 opening multiplier (animate 0..1 on open, 1..0 on close). */
  open: 1,
  /** How ragged and toothed the torn lips are (0 smooth eye, 2 deeply jagged). */
  jag: 1,
  /** 1 for uneven edge flicker & faint inner swirl motion over U, 0 for calm/reduced motion. */
  flicker: 1,
  /** Constant per-play fracture seed in 0..1. */
  phase: 0,
  /** 1 for hard-edged themes (fx.look.solid > 0): opaque crisp silhouette and no soft outer glow. */
  solid: 0,
};

// Shared isotropic SDF for the ragged, angular eye-shaped vertical tear.
const RIFT_SDF_GLSL = `
// Continuous piecewise-linear jagged offset along y: sharp angular fracture vertices, zero discontinuities.
float riftJag(float y, float freq, float sd, float tPhase) {
  float s = y * freq + 10.0;
  float i = floor(s);
  float f = fract(s);
  float v0 = (hash21(vec2(i, sd)) - 0.5) * (0.82 + 0.18 * sin(i * 2.3 + tPhase));
  float v1 = (hash21(vec2(i + 1.0, sd)) - 0.5) * (0.82 + 0.18 * sin((i + 1.0) * 2.3 + tPhase));
  return mix(v0, v1, f);
}
struct RiftSample { float d; float yn; float xRel; float halfW; float flick; };
RiftSample riftSdf(vec2 uv) {
  const float TURN = 6.2831853;
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float L = max(p_len, 1e-4);
  float yn = abs(q.y) / L;
  float ph = p_phase * TURN;
  float sd = fract(p_phase * 17.3) * 37.0 + 3.0;
  float t1 = TURN * U * p_flicker;

  // Angular jagged spine kink so the tear looks ripped through space.
  float spine = riftJag(q.y, 3.2, sd + 1.7, 0.0) * 0.14 * p_jag * (1.0 - 0.6 * clamp(yn, 0.0, 1.0));
  float xRel = q.x - spine;

  // Sharp-tipped vertical eye profile.
  float eye = pow(max(0.0, 1.0 - clamp(yn, 0.0, 1.0) * clamp(yn, 0.0, 1.0)), 1.32) * p_slit * clamp(p_open, 0.0, 1.4);

  // Independent angular torn teeth on left and right lips, blended smoothly across xRel = 0 so SDF has no jump.
  float jagL = (riftJag(q.y, 5.5, sd + 5.1, t1) * 0.72 + riftJag(q.y, 11.0, sd + 11.3, -t1) * 0.35) * p_jag;
  float jagR = (riftJag(q.y, 5.5, sd + 19.7, -t1) * 0.72 + riftJag(q.y, 11.0, sd + 27.9, t1) * 0.35) * p_jag;
  float sideJag = mix(jagL, jagR, smoothstep(-0.04, 0.04, xRel));
  float jagMask = (1.0 - smoothstep(0.45, 1.0, yn)) * clamp(p_open, 0.0, 1.0);
  float halfW = max(0.0, eye + sideJag * 0.14 * jagMask);

  float dx = abs(xRel) - halfW;
  float dy = abs(q.y) - L;
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  // Uneven crackle flicker along the torn edge (1..2 cycles per period, smooth and flash-safe).
  float f1 = 0.5 + 0.5 * sin(q.y * 10.0 + ph * 1.3 + t1);
  float f2 = 0.5 + 0.5 * cos(q.y * 17.0 - ph * 2.1 - t1 * 2.0);
  float flick = mix(1.0, 0.55 + 0.45 * f1 * (0.65 + 0.35 * f2), clamp(p_flicker, 0.0, 1.0));

  RiftSample s;
  s.d = d;
  s.yn = yn;
  s.xRel = xRel;
  s.halfW = halfW;
  s.flick = flick;
  return s;
}`;

export const riftTear = defineShape({
  name: 'rift-tear',
  about:
    'The dark void interior of a vertical space tear: deep c2 darkness with a faint c1/c0 swirl inside a ragged ' +
    'eye-shaped slit. Put riftEdge on top for the glowing crackling rim.',
  params: { ...RIFT_PARAMS },
  glsl: `${RIFT_SDF_GLSL}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_len < 0.015 || p_open < 0.015) return vec4(0.0);

  RiftSample s = riftSdf(uv);
  float body = fill(s.d);
  if (body < 0.001) return vec4(0.0);

  // Faint slow vortex swirl inside the dark abyss, stretched along the vertical slit.
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 stretched = vec2(s.xRel / max(p_slit, 0.08), q.y / max(p_len, 0.1));
  float rr = length(stretched);
  float ang = atan(stretched.y, stretched.x);
  float t1 = TURN * U * p_flicker;
  float spiral = 0.5 + 0.5 * cos(2.0 * ang - t1 + 4.2 * log(max(rr, 0.06)));
  float n = fbm(rot2(t1 * 0.25) * stretched * 2.4 + vec2(3.1, 1.7));

  // Deep void darkness in the core, rich coloured swirl bands mid-void, brightening slightly near the torn lip.
  vec3 voidDark = c2 * mix(0.2, 0.24, S);
  float swirlMask = smoothstep(0.12, 0.78, rr) * (1.0 - smoothstep(0.56, 1.06, rr));
  float band = smoothstep(0.32, 0.85, spiral) * (0.55 + 0.45 * n) * swirlMask;
  vec3 col = mix(voidDark, c1, clamp(band * mix(0.76, 0.72, S) + smoothstep(0.25, 0.95, rr) * mix(0.22, 0.16, S), 0.0, 0.88));
  float nearLip = 1.0 - smoothstep(-0.1, -0.005, s.d);
  col = mix(col, c0, (1.0 - nearLip) * 0.22 * s.flick);

  return vec4(col, body);
}`,
});

export const riftEdge = defineShape({
  name: 'rift-edge',
  about:
    'The glowing, unevenly flickering crackling rim around a vertical space tear: c0 energy edge, hot c1 filament ' +
    'and soft c2 outer halo on glowing themes. Shares the same geometry parameters as riftTear.',
  params: {
    ...RIFT_PARAMS,
    /** Base thickness of the glowing rim band in isotropic uv units. */
    rim: 0.058,
  },
  glsl: `${RIFT_SDF_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_len < 0.015 || p_open < 0.015 || p_rim < mix(1e-4, 0.6 * px, S)) return vec4(0.0);

  RiftSample s = riftSdf(uv);
  // Uneven rim thickness that thickens at hot crackle knots and tapers cleanly toward the sharp tips.
  float tipMask = 0.58 + 0.42 * (1.0 - smoothstep(0.42, 1.05, s.yn));
  float rw = max(p_rim * (0.72 + 0.48 * s.flick) * tipMask, S * 0.85 * PIXEL);
  float dRim = abs(s.d) - rw * 0.5;

  float band = fillw(dRim, max(rw * 2.2, 0.08));
  float hotW = max(rw * mix(0.26, 0.23, S) * (0.7 + 0.45 * s.flick), S * 0.65 * PIXEL);
  float hot = max(stroke(s.d, hotW), (1.0 - S) * EDGE * 0.72 * halo(abs(s.d), rw * 0.92));

  // Soft outer energy halo on glowing themes, tapering before the quad edges so it never clips.
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.86, 1.0, abs(uv.y)));
  float outer = (1.0 - S) * EDGE * (0.45 + 0.35 * s.flick) * halo(max(dRim, 0.0), rw * 2.8 + 0.09) * edgeFade;

  float cover = max(band, outer);
  if (cover < 0.001) return vec4(0.0);

  float hotMix = mix(clamp(hot * (0.62 + 0.38 * s.flick), 0.0, 1.0), smoothstep(0.35, 0.65, hot) * 0.96, S);
  vec3 rimRgb = mix(c0, c1, hotMix);
  // Keep toon's ink outline only as a crisp outer contour on the rim so the glowing rim colour reads bold and bright.
  float outerInkD = (s.d - rw * 0.5) * 1.4;
  vec3 solidRgb = inked(rimRgb, outerInkD);
  float haloT = clamp(0.32 + 0.68 * smoothstep(0.0, rw * 2.0 + 0.05, max(dRim, 0.0)), 0.0, 1.0);
  vec3 haloCol = mix(c0, c2, haloT);
  vec3 outCol = mix(haloCol, solidRgb, clamp(band / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
