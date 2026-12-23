// Optical lens-flare shapes: an origin star glow, a horizontal anamorphic streak, a clean optical iris halo,
// and a screen-space ghost chain mirrored about the centre of the screen. All colours come from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/**
 * Bright N-pointed optical star glow at the light source.
 * Uses an exact polar-folded star SDF plus a soft radial corona on soft themes and crisp inked rays on flat themes.
 */
export const lensStar = defineShape({
  name: 'lens-star',
  about: 'A bright optical star glow with crisp diffraction spikes and a soft corona at the light source.',
  params: {
    /** Outer reach of the diffraction spikes as a share of the quad half-size; leaves room for the soft corona. */
    radius: 0.78,
    /** Inner waist as a share of radius; fuller on flat themes so rays stay readable. */
    inner: 0.16,
    /** Number of main diffraction spikes (4..10). */
    rays: 6,
    /** Soft corona brightness in soft-edged themes. */
    bloom: 1,
    /** Subtle shimmer pulse multiplier (0.7..1.12). */
    pulse: 1,
  },
  glsl: `float lensStarSdf(vec2 uv, float R, float inner, float n) {
  float sector = 6.2831853 / n;
  float halfSec = sector * 0.5;
  float ang = mod(atan(uv.y, uv.x) + halfSec, sector) - halfSec;
  vec2 q = vec2(cos(abs(ang)), sin(abs(ang))) * length(uv);
  vec2 a = vec2(R, 0.0);
  vec2 b = vec2(cos(halfSec), sin(halfSec)) * (R * inner);
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dist = length(pa - ba * h);
  float sgn = (ba.x * pa.y - ba.y * pa.x) >= 0.0 ? -1.0 : 1.0;
  return dist * sgn;
}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float n = clamp(floor(p_rays + 0.5), 4.0, 10.0);
  float R = p_radius * clamp(p_pulse, 0.6, 1.12);
  float waist = max(p_inner, PIXEL * 0.9 / max(R, 0.1));
  float dStar = lensStarSdf(uv, R, waist, n);
  float dCore = r - R * max(waist * 1.35, 0.2);
  float d = min(dStar, dCore);
  float body = fillw(d, 0.45);
  // Soft radial corona faded strictly to zero before the quad border.
  float border = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float corona = EDGE * p_bloom * border * max(0.72 * halo(max(d, 0.0), 0.2), 0.62 * halo(r, 0.9));
  float a = max(body, corona);
  float coreMix = smoothstep(R * 0.46, 0.0, r);
  float tipMix = smoothstep(R * 0.24, R * 0.78, r);
  vec3 col = mix(c0, c2, tipMix * 0.62);
  col = mix(col, c1, coreMix);
  return vec4(inked(col, d), a);
}`,
});

/**
 * Horizontal anamorphic lens streak: razor-bright at the centre, tapering smoothly to fine filaments at both ends.
 * Fades strictly to zero before all four quad borders so it never clips.
 */
export const lensStreak = defineShape({
  name: 'lens-streak',
  about: 'A long horizontal anamorphic lens flare streak, hottest at the centre and tapering to fine points.',
  params: {
    /** Vertical half-thickness at the centre as a share of the quad half-height. */
    thick: 0.44,
    /** Soft vertical bloom in soft-edged themes. */
    bloom: 1,
    /** Subtle pulse multiplier (0.7..1.15). */
    pulse: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  // Taper cleanly from full thickness at x=0 down to sharp needle tips before x=0.92.
  float xEnv = pow(clamp(1.0 - ax / 0.92, 0.0, 1.0), 1.85);
  float halfH = max(p_thick * p_pulse * xEnv, PIXEL * 0.55 * step(ax, 0.68));
  float d = ay - halfH;
  float body = fillw(d, 0.32) * (1.0 - smoothstep(0.78, 0.94, ax));
  float border = (1.0 - smoothstep(0.74, 0.98, ax)) * (1.0 - smoothstep(0.55, 0.98, ay));
  float glowA = EDGE * p_bloom * border * 0.78 * halo(max(d, 0.0), 0.5) * pow(clamp(1.0 - ax / 0.94, 0.0, 1.0), 1.25);
  float a = max(body, glowA);
  // Hot white core at the source, transitioning cleanly through primary into secondary along the anamorphic wings.
  float coreMix = (1.0 - smoothstep(0.0, 0.42, ax)) * smoothstep(max(halfH * 0.85, 0.06), 0.0, ay);
  vec3 col = mix(c0, c2, smoothstep(0.14, 0.68, ax) * 0.88);
  col = mix(col, c1, coreMix * 0.86);
  // Thin optical filament has no heavy cartoon ink outline so it never turns dark in toon.
  return vec4(col, a);
}`,
});

/**
 * Clean un-inked optical iris halo ring around the light source (avoids dark ink target lines in toon).
 */
export const lensHalo = defineShape({
  name: 'lens-halo',
  about: 'A delicate un-inked optical ring around a bright light source, glowing in neon and crisp in flat themes.',
  params: {
    radius: 0.72,
    width: 0.06,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float line = stroke(d, p_width * 0.5);
  float border = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));
  float glowA = EDGE * p_bloom * border * 0.65 * halo(abs(d), p_width * 2.4 + 0.04);
  float a = max(line, glowA);
  vec3 col = mix(c0, c1, smoothstep(p_radius - p_width, p_radius + p_width, r) * 0.38);
  return vec4(col, a);
}`,
});

/**
 * Whole-screen optical lens ghost chain (for fx.post with anchored: true).
 * Places up to 6 hollow-edged hexagonal bokeh discs and/or concentric rings along the line from ANCHOR through the
 * screen centre (0, 0), mirroring dynamically as the light source moves. Near screen centre (including centred
 * previews), smoothly adopts a diagonal lens axis so the ghost chain stays readable with no collapse.
 */
export const lensGhosts = defineShape({
  name: 'lens-ghosts',
  about: 'A chain of hollow-edged hexagonal lens bokeh discs and rings mirrored across the screen centre from the anchor.',
  params: {
    /** Number of ghosts drawn along the lens axis (2..6). */
    count: 5,
    /** Size multiplier for the ghost discs and rings. */
    scale: 1,
    /** Diagonal span used when the anchor sits near screen centre (0.25..0.9). */
    span: 0.58,
    /** Diagonal fallback angle in radians when the anchor sits near screen centre. */
    axisAngle: -0.52,
    /** 1 to draw optical bokeh discs, 0 to skip them (lets discs and rings be separate named parts). */
    discs: 1,
    /** 1 to draw crisp lens rings, 0 to skip them. */
    rings: 1,
    /** Theme art-pixel size (fx.look.theme.pixel) so pixel themes render crisp stepped shapes. */
    px: 0,
    /** Subtle breathing shimmer factor (0.7..1.2). */
    pulse: 1,
  },
  glsl: `float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.57735027);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 a = ANCHOR * vec2(ASPECT, 1.0);
  float aLen = length(a);
  float tilt = p_axisAngle + (PLAY - 0.5) * 0.24;
  vec2 fallback = vec2(cos(tilt), sin(tilt)) * p_span;
  // Off-centre sources mirror strictly about screen centre (0,0); near centre smoothly hold a diagonal optical axis.
  vec2 axis = mix(fallback, a, smoothstep(0.04, 0.22, aLen));

  // Mirror positions along the optical line through screen centre: none lands on the source itself.
  float factors[6] = float[6](0.46, -0.36, -0.78, -1.2, 0.84, -1.52);
  float radii[6]   = float[6](0.088, 0.14, 0.072, 0.17, 0.056, 0.118);
  float tones[6]   = float[6](0.18, 0.82, 0.35, 0.9, 0.65, 0.25);
  // Mix of hollow bokeh discs vs pure aperture rings so the chain looks like real multi-element optics.
  float discShare[6] = float[6](1.0, 0.82, 1.0, 0.65, 1.0, 0.78);
  float ringShare[6] = float[6](0.25, 0.88, 0.2, 0.95, 0.45, 0.85);

  float n = clamp(floor(p_count + 0.5), 2.0, 6.0);
  float hard = step(0.5, p_px);
  float flatTheme = step(EDGE, 0.2);

  vec3 accumCol = vec3(0.0);
  float accumA = 0.0;

  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, n);
    float fi = float(i);
    float jitter = (hash21(vec2(fi + 1.3, PLAY * 37.0)) - 0.5) * 0.08;
    vec2 gPos = axis * (factors[i] + jitter);
    float r = radii[i] * p_scale * (0.92 + 0.16 * hash21(vec2(fi + 5.7, PLAY * 19.0))) * p_pulse;
    vec2 dp = p - gPos;
    vec3 gCol = mix(c0, c1, tones[i]);

    // Hollow-edged hexagonal lens bokeh disc: translucent in the middle, brighter along its optical bevel rim.
    if (p_discs > 0.5) {
      float dHex = sdHex(rot2(tilt + fi * 0.35) * dp, r);
      float fillSoft = 1.0 - smoothstep(-r * 0.18, r * 0.28, dHex);
      float fillHard = mix(fillw(dHex, 0.35), step(dHex, 0.0), hard);
      float discCov = mix(fillSoft, fillHard, max(flatTheme, hard));
      // Hollow diaphragm falloff on soft themes: gossamer centre rising to a luminous outer rim.
      float radial = clamp(length(dp) / max(r, 0.01), 0.0, 1.0);
      float hollow = mix(0.38 + 0.62 * pow(radial, 1.4), 0.85, flatTheme);
      float rim = 1.0 - smoothstep(0.0, max(r * 0.24, 0.014), abs(dHex + r * 0.1));
      vec3 dCol = mix(gCol, c2, rim * 0.55);
      float w = on * discCov * hollow * discShare[i] * mix(0.42, 0.44, flatTheme);
      accumCol += dCol * w;
      accumA = max(accumA, w);
    }

    // Crisp concentric optical aperture rings (predominantly on the larger ghosts).
    if (p_rings > 0.5) {
      float dCircle = length(dp) - r * 1.15;
      float ringW = max(0.01 * p_scale, r * 0.11);
      float rSoft = halo(abs(dCircle), ringW * 2.1) * 0.78;
      float rHard = mix(stroke(dCircle, ringW * 0.82), step(abs(dCircle), max(ringW, 0.014)), hard);
      float ringCov = mix(rSoft, rHard, max(flatTheme, hard));
      vec3 rCol = mix(c1, c0, tones[i]);
      rCol = mix(rCol, c2, 0.32);
      float w = on * ringCov * ringShare[i] * 0.54;
      accumCol += rCol * w;
      accumA = max(accumA, w);
    }
  }

  float outA = clamp(accumA, 0.0, 0.82);
  vec3 outRgb = accumCol / max(accumA, 1e-4);
  return vec4(outRgb, outA);
}`,
});
