// Custom shapes for water.deep-dive-pressure-creak: a bowed steel hull plate under crushing depth pressure,
// its flexing riveted seam, and concentric displacement ripples rolling outward across the plate.
import { defineShape } from '../core/define.ts';

/**
 * Bowed steel hull plate compression arcs: paired upper and lower curved hull-frame stress bands that pinch
 * inward toward the horizontal rivet seam under hydrostatic load, leaving the sides open so the silhouette reads
 * as bowed steel ribbing rather than competing with the circular displacement ripples. c0 is the deep steel contour
 * body, c1 the strained inner pressure ridge, c2 the bowed tension crest highlight.
 */
export const pressurePlate = defineShape({
  name: 'pressure-plate',
  about: 'Paired bowed steel hull plate stress arcs that flex inward above and below the rivet seam.',
  params: { flex: 0.45, bands: 3, width: 0.052, phase: 0, wash: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  // Horizontal span along the hull plate: arcs bow inward near x = 0 and taper cleanly near the side edges.
  float span = 0.84;
  float xNorm = clamp(uv.x / span, -1.0, 1.0);
  float mid = cos(xNorm * 1.5707963);
  float ay = abs(uv.y);
  // Subtle rounded end cap distance outside |x| > span so arcs end smoothly with no sharp clip.
  float overX = max(abs(uv.x) - span, 0.0);

  float count = clamp(floor(p_bands + 0.5), 1.0, 4.0);
  float hw = w * 0.5;
  float minD = 9.0;
  float bandTone = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = count > 1.5 ? fi / (count - 1.0) : 0.6;
      // Bowed upper/lower stress contour height: pinches inward at x = 0 under p_flex and breathes with p_phase.
      float baseY = mix(0.32, 0.84, frac) - p_phase * 0.05 * (1.0 - 0.3 * frac);
      float bowIn = p_flex * 0.2 * mid * mix(0.85, 1.15, frac);
      float curveY = baseY - bowIn + (1.0 - mid) * 0.09;
      float bandSpan = span * mix(0.82, 1.0, frac);
      float dx = max(abs(uv.x) - bandSpan, 0.0);
      float dy = ay - curveY;
      // Taper band thickness smoothly toward the ends of each bowed arc.
      float endTaper = (1.0 - smoothstep(0.72, 1.0, abs(uv.x) / max(bandSpan, 0.05)));
      float bandW = hw * mix(1.15, 0.85, frac) * (0.35 + 0.65 * endTaper);
      float d = length(vec2(dx, dy)) - bandW;
      if (d < minD) {
        minD = d;
        bandTone = 1.0 - frac;
      }
    }
  }

  float soft = step(0.2, EDGE);
  float halfDraw = soft > 0.5 ? hw : max(hw, 0.75 * PIXEL);
  float lineA = soft > 0.5
    ? max(fill(minD), EDGE * 0.44 * halo(max(minD, 0.0), w * 1.7 + 0.02))
    : fill(minD) * step(0.75 * px, halfDraw);

  // Soft-theme hydrostatic stress wash across the bowed steel panel; omitted on flat themes.
  float panelR = length(vec2(uv.x / 0.88, uv.y / 0.76)) + overX;
  float fieldA = soft * p_wash * (1.0 - smoothstep(0.2, 0.92, panelR)) * (0.45 + 0.55 * mid);
  float a = clamp(max(lineA, fieldA), 0.0, 1.0);

  vec3 col = mix(c0, c1, bandTone * 0.72);
  col = mix(col, c2, clamp(mid * bandTone * 0.58, 0.0, 1.0));
  float inkD = minD * max(1.0, 0.11 / max(w, 1e-4));
  vec3 shaded = soft > 0.5 ? col : inked(col, inkD);
  return vec4(shaded, a);
}`,
});

/**
 * A flexing horizontal steel hull seam studded with distinct bolted rivet heads. A stress pulse travels outward
 * from the centre bolt along the rivet line as each groan builds. c0 is the seam and bolt metal, c1 the rivet
 * strain collars and bevel, c2 the hot pressure glint running along the bolts.
 */
export const rivetSeam = defineShape({
  name: 'rivet-seam',
  about: 'A flexing steel hull seam studded with bolted rivet heads and a travelling pressure strain glint.',
  params: { rivets: 5, flex: 0.2, strain: 0, width: 0.042, rivetSize: 0.098, span: 0.84 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_width <= 0.0005 && p_rivetSize <= 0.0005) return vec4(0.0);
  float span = clamp(p_span, 0.25, 0.88);
  float cx = clamp(uv.x, -span, span);
  float arch = cos((cx / span) * 1.5707963);
  float seamY = -p_flex * 0.28 * arch;
  float seamW = p_width > 0.0 ? max(p_width, PIXEL > 0.0 ? PIXEL * 0.85 : 0.0) : 0.0;
  float dSeam = length(uv - vec2(cx, seamY)) - seamW * 0.5;

  // Fine twin bevel line just above the flexing seam in soft themes.
  float grooveY = seamY + seamW * 1.15 + 0.03;
  float dGroove = length(uv - vec2(cx, grooveY)) - seamW * 0.28;

  float count = clamp(floor(p_rivets + 0.5), 2.0, 7.0);
  float rSize = p_rivetSize > 0.0 ? max(p_rivetSize, PIXEL > 0.0 ? PIXEL * 1.35 : 0.0) : 0.0;
  float dRivet = 9.0;
  float dCollar = 9.0;
  float dCap = 9.0;
  float hotMask = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < count) {
      float t = count > 1.5 ? (fi / (count - 1.0)) * 2.0 - 1.0 : 0.0;
      float rx = t * (span * 0.88);
      float ry = -p_flex * 0.28 * cos((rx / span) * 1.5707963);
      float dist = length(uv - vec2(rx, ry));
      float dr = dist - rSize;
      float wave = clamp(1.0 - abs(abs(t) - p_strain * 1.15) * 2.0, 0.0, 1.0);
      float dc = abs(dist - (rSize * 1.44 + wave * 0.035)) - max(rSize * 0.2, PIXEL > 0.0 ? PIXEL * 0.5 : 0.013);
      float dcap = dist - rSize * 0.44;
      if (dr < dRivet) {
        dRivet = dr;
        hotMask = max(hotMask, (0.28 + 0.72 * wave) * smoothstep(rSize * 0.92, 0.0, dist));
      }
      if (dc < dCollar) dCollar = dc;
      if (dcap < dCap) dCap = dcap;
    }
  }

  float dBody = min(dSeam, dRivet);
  float soft = step(0.2, EDGE);
  float bodyA = fill(dBody);
  float collarA = fillw(dCollar, 0.22) * (soft > 0.5 ? 0.9 : 1.0);
  float grooveA = soft > 0.5 ? fillw(dGroove, 0.16) * 0.55 : 0.0;
  float glowA = soft * EDGE * 0.45 * halo(max(dBody, 0.0), 0.14);

  float minVis = soft > 0.5 ? 1.0 : step(0.75 * px, max(seamW * 0.5, rSize));
  float a = clamp(max(max(bodyA, collarA), max(grooveA, glowA)), 0.0, 1.0) * minVis;

  // Seam and rivet collars in c0/c1, bolt centre caps popped in c2 so every rivet reads clearly in all themes.
  float collarMix = (1.0 - smoothstep(-0.02, 0.02, dCollar)) * (1.0 - smoothstep(-0.01, 0.02, -dRivet));
  float grooveMix = (1.0 - smoothstep(-0.01, 0.02, dGroove)) * (1.0 - bodyA);
  vec3 col = mix(c0, c1, clamp(max(collarMix, grooveMix * 0.85), 0.0, 1.0));
  float capMix = (1.0 - smoothstep(-0.015, 0.015, dCap));
  float seamHot = clamp(1.0 - abs(abs(uv.x / span) - p_strain * 1.15) * 2.4, 0.0, 1.0) * (1.0 - smoothstep(0.0, seamW * 0.95, abs(uv.y - seamY)));
  col = mix(col, c2, clamp(max(max(hotMask, capMix * 0.76), seamHot * 0.62), 0.0, 1.0));

  float inkD = dBody * max(1.0, 0.1 / max(seamW, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Rolling concentric hull displacement ripples that peel off the riveted seam (elliptical near birth, rounding out
 * as they cross the steel plate) with a primary compression crest, a trailing harmonic echo ring, and subtle
 * structural steel vibration along the perimeter. c0 is the leading wave crest, c1 the trailing harmonic ripple,
 * c2 the refractive inner caustic edge.
 */
export const creakRipple = defineShape({
  name: 'creak-ripple',
  about: 'An expanding hull displacement wave with a primary crest, trailing harmonic echo and steel vibration.',
  params: { radius: 0.5, width: 0.08, echo: 0.7, wobble: 0.02, oval: 0.2, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.0);
  if (w <= 0.0005) return vec4(0.0);

  // Elliptical compression perpendicular to the horizontal rivet line that relaxes toward a circle as the ripple expands.
  // Keeping x unscaled ensures the horizontal crest stays strictly inside the quad at every ovality.
  float ov = clamp(p_oval, 0.0, 0.55);
  vec2 q = vec2(uv.x, uv.y * (1.0 + ov * 0.65));
  float r = length(q);
  float ang = atan(q.y, q.x);
  // Low-order periodic acoustic steel-plate vibration (integer harmonics in ang and U = zero seam, exact loop wrap).
  float phase = U * 6.2831853;
  float vib = p_wobble * (0.65 * sin(ang * 4.0 + phase + PLAY * 6.2831853) + 0.35 * cos(ang * 6.0 - phase));

  float r1 = p_radius + vib;
  float hw1 = w * 0.5;
  float d1 = abs(r - r1) - hw1;

  // Trailing harmonic echo ripple just inside the leading crest.
  float r2 = max(0.06, p_radius - w * 2.2 - 0.08) + vib * 0.65;
  float hw2 = w * 0.32 * clamp(p_echo, 0.0, 1.0);
  float d2 = abs(r - r2) - hw2;
  float echoOn = step(0.001, hw2) * smoothstep(0.16, 0.26, p_radius);

  float soft = step(0.2, EDGE);
  float a1 = soft > 0.5
    ? max(fill(d1), EDGE * 0.55 * p_bloom * halo(max(d1, 0.0), w * 1.6 + 0.02))
    : stroke(r - r1, max(hw1, 0.75 * PIXEL)) * step(0.75 * px, hw1);
  float a2 = soft > 0.5
    ? echoOn * max(fill(d2), EDGE * 0.42 * p_bloom * halo(max(d2, 0.0), w * 1.2 + 0.015)) * 0.88
    : echoOn * stroke(r - r2, max(hw2, 0.75 * PIXEL)) * step(0.75 * px, hw2);

  float a = clamp(max(a1, a2), 0.0, 1.0);
  // Leading crest: hot inner caustic edge (c2) to primary wave body (c0). Trailing echo: accent (c1).
  float edgeT = clamp((r - r1) / max(w, 0.001) + 0.5, 0.0, 1.0);
  vec3 crestCol = mix(c2, c0, smoothstep(0.22, 0.75, edgeT));
  vec3 col = a2 > a1 * 0.9 ? c1 : crestCol;

  float dMin = echoOn > 0.5 ? min(d1, d2) : d1;
  float inkD = dMin * max(1.0, 0.12 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
