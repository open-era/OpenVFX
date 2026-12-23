// A channel marker buoy rocking on the sea with a swinging chime bell: the buoy, the bell, the running sea,
// the expanding chime rings and the topmark lamp. Every animated number is an input, so the effect decides timing
// and the shapes stay pure functions of their inputs.
import { defineShape } from '../core/define.ts';

/** Shared distance helpers for the buoy's lattice tower. */
const BUOY_FRAME = `
float markerSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float markerLegX(float y) {
  return mix(0.32, 0.10, clamp((y - 0.53) / 0.99, 0.0, 1.0));
}
`;

/** A sea mark buoy: striped float hull, lattice tower, platform and diamond topmark, rocking about the waterline. */
export const markerBuoy = defineShape({
  name: 'rocking-sea-marker-buoy',
  about:
    'A sea mark buoy rocking about the waterline by rock radians: c0 the striped float hull and frame, c1 its shaded ' +
    'side and braces, c2 the white band, topmark and lamp globe.',
  params: { rock: 0 },
  glsl: `${BUOY_FRAME}
vec4 shape(vec2 uv) {
  // The default half-size is (1.15, 1.35) at (0, 1): recover effect coordinates and turn the scene back by the rock.
  vec2 w = vec2(0.0, 1.0) + uv * vec2(1.15, 1.35);
  float cs = cos(p_rock), sn = sin(p_rock);
  vec2 b = vec2(cs * w.x + sn * w.y, cs * w.y - sn * w.x);
  float ax = abs(b.x);

  // Float hull, wider at the deck than under the waterline.
  float hw = mix(0.36, 0.56, clamp((b.y + 0.22) / 0.68, 0.0, 1.0));
  float hullD = max(ax - hw, max(b.y - 0.46, -0.22 - b.y));
  float hullA = fillw(hullD, 0.7);
  float side = clamp(b.x / max(hw, 0.01), -1.0, 1.0);
  // Two-tone striped float: the upper hull in c0 and the lower half in c1.
  float split = (1.0 - smoothstep(0.22, 0.24, b.y));
  vec3 hullCol = mix(c0, c1, split);
  float lit = clamp(0.72 - 0.34 * side + 0.2 * clamp((b.y + 0.22) / 0.68, 0.0, 1.0), 0.0, 1.0);
  hullCol = clamp(hullCol * (0.72 + 0.42 * lit), 0.0, 1.0);
  float shine = exp(-110.0 * pow(abs(b.x + 0.40), 2.0)) * smoothstep(-0.05, 0.14, b.y);
  hullCol = mix(hullCol, c2, 0.38 * shine);
  // White band across the float.
  float bandD = max(ax - hw, max(b.y - 0.37, 0.25 - b.y));
  vec3 bandCol = mix(c2, c1, 0.20 * smoothstep(0.1, 0.9, side));
  hullCol = mix(hullCol, bandCol, fillw(bandD, 0.35));
  // Wet lower edge.
  float wet = (1.0 - smoothstep(-0.22, -0.02, b.y));
  hullCol = mix(hullCol, c1 * 0.62, 0.55 * wet);
  hullCol = inked(hullCol, hullD);

  // Deck plate.
  float deckD = max(ax - 0.37, max(b.y - 0.54, 0.46 - b.y));
  float deckA = fillw(deckD, 0.3);

  // Lattice tower: two legs, three bays of cross bracing and two rungs.
  float legD = markerSeg(vec2(ax, b.y), vec2(0.32, 0.54), vec2(0.10, 1.52)) - 0.034;
  float braceD = 9.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y0 = 0.54 + fi * 0.3267;
    float y1 = y0 + 0.3267;
    float w0 = markerLegX(y0);
    float w1 = markerLegX(y1);
    braceD = min(braceD, markerSeg(b, vec2(w0, y0), vec2(-w1, y1)) - 0.020);
    braceD = min(braceD, markerSeg(b, vec2(-w0, y0), vec2(w1, y1)) - 0.020);
  }
  float rungD = 9.0;
  rungD = min(rungD, max(abs(b.y - 0.87) - 0.020, ax - markerLegX(0.87)));
  rungD = min(rungD, max(abs(b.y - 1.20) - 0.020, ax - markerLegX(1.20)));
  float trussD = min(legD, min(braceD, rungD));
  float trussA = fillw(trussD, 0.07);
  float left = (1.0 - smoothstep(-0.16, 0.16, b.x));
  vec3 trussCol = mix(c1, c0, 0.36 + 0.64 * left);

  // Top platform.
  float platD = max(ax - 0.18, max(b.y - 1.63, 1.50 - b.y));
  float platA = fillw(platD, 0.2);
  vec3 platCol = mix(c1, c0, (1.0 - smoothstep(1.50, 1.63, b.y)));

  // Diamond topmark.
  float diaD = (abs(b.x) / 0.20 + abs(b.y - 1.83) / 0.23 - 1.0) * 0.14;
  float diaA = fillw(diaD, 0.35);
  vec3 diaCol = mix(c2, c1, 0.28 * smoothstep(-0.02, 0.18, b.x + (b.y - 1.83) * 0.4));

  // Lamp post and globe at the tip.
  float postD = max(ax - 0.026, max(b.y - 2.14, 2.04 - b.y));
  float postA = fillw(postD, 0.08);
  float globeD = length(vec2(b.x, b.y - 2.17)) - 0.062;
  float globeA = fillw(globeD, 0.15);

  vec3 col = hullCol;
  float a = hullA;
  col = mix(col, mix(c1, c0, 0.55), deckA); a = max(a, deckA);
  col = mix(col, platCol, platA); a = max(a, platA);
  col = mix(col, trussCol, trussA); a = max(a, trussA);
  col = mix(col, diaCol, diaA); a = max(a, diaA);
  col = mix(col, c1, postA); a = max(a, postA);
  col = mix(col, c2, globeA); a = max(a, globeA);
  return vec4(col, a);
}`,
});

/** The chime bell hanging from the top platform, swinging by rock plus lag around its attachment point. */
export const markerBell = defineShape({
  name: 'rocking-sea-marker-bell',
  about:
    'A small brass chime bell hung under a sea mark: set off the buoy by rock and lag, turning about its hanger; ' +
    'c0 the casting, c1 its shaded side and clapper, c2 the rim and glints.',
  params: { rock: 0, lag: 0, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The default half-size is (1.55, 0.85) at (0, 1.35): recover effect coordinates.
  vec2 w = vec2(0.0, 1.35) + uv * vec2(1.55, 0.85);
  float cr = cos(p_rock), sr = sin(p_rock);
  vec2 attach = vec2(-1.60 * sr, 1.60 * cr);
  float ang = p_rock + p_lag;
  float ca = cos(ang), sa = sin(ang);
  vec2 d = w - attach;
  vec2 b = vec2(ca * d.x + sa * d.y, ca * d.y - sa * d.x);
  // Enlarge the bell casting about its attachment point.
  vec2 g = b / 1.32;
  float yy = -g.y;
  float bx = g.x;

  // Hanger rod.
  float stemD = max(abs(bx) - 0.028, max(g.y, -0.12 - g.y));
  float stemA = fillw(stemD, 0.1);

  // Flared casting with a rounded crown.
  float t = clamp((yy - 0.10) / 0.34, 0.0, 1.0);
  float bw = 0.055 + 0.165 * pow(t, 1.8) + 0.040 * pow(t, 5.0);
  float bodyD = max(abs(bx) - bw, max(yy - 0.45, 0.09 - yy));
  float capD = length(vec2(bx, yy - 0.095)) - 0.075;
  bodyD = min(bodyD, capD);
  float bodyA = fillw(bodyD, 0.4);
  float side = clamp(bx / max(bw, 0.04), -1.0, 1.0);
  float lit = 0.55 - 0.46 * side + 0.25 * (1.0 - t);
  vec3 bellCol = mix(c1, c0, clamp(lit, 0.0, 1.0));
  float gleam = exp(-90.0 * pow(abs(bx + 0.36 * bw), 2.0));
  float shine = 0.34 * gleam + 0.5 * p_glint * exp(-18.0 * pow(abs(bx + 0.18 * bw), 2.0));
  bellCol = mix(bellCol, c2, clamp(shine, 0.0, 0.9));
  bellCol = inked(bellCol, bodyD);

  // Mouth rim and loose clapper.
  float rimD = max(abs(bx) - 0.285, abs(yy - 0.445) - 0.030);
  float rimA = fillw(rimD, 0.2);
  vec3 rimCol = mix(c2, c1, 0.35 * smoothstep(-0.1, 0.2, bx));
  float clapD = length(vec2(bx + 0.02, yy - 0.525)) - 0.052;
  float clapA = fillw(clapD, 0.2);

  vec3 col = mix(c1, c0, 0.4);
  float a = stemA;
  col = mix(col, bellCol, bodyA); a = max(a, bodyA);
  col = mix(col, rimCol, rimA); a = max(a, rimA);
  col = mix(col, mix(c1, c2, 0.45), clapA); a = max(a, clapA);
  return vec4(col, a);
}`,
});

/** The running sea around the marker: rolling swell body, deeper shade and broken foam crests. */
export const markerSea = defineShape({
  name: 'rocking-sea-surface',
  about:
    'A stylised patch of running sea: c0 deep water, c1 the lit swell, c2 broken foam crests. swell raises the ' +
    'waves and phase turns the loop.',
  params: { swell: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The default half-size is (1.90, 0.75) at (0, -0.1): recover effect coordinates.
  vec2 w = vec2(0.0, -0.1) + uv * vec2(1.90, 0.75);
  float ph = 6.2831853 * U + p_phase;
  float sw = max(0.1, p_swell);
  float wave = 0.088 * sw * sin(1.55 * w.x + 2.0 * ph)
             + 0.042 * sw * sin(3.30 * w.x - 3.0 * ph + 1.2)
             + 0.022 * sw * sin(5.60 * w.x + 4.0 * ph + 0.4);
  float surface = 0.02 + wave;
  float span = clamp(1.0 - pow(abs(w.x) / 1.72, 2.1), 0.0, 1.0);
  float bottom = -0.10 - (0.36 + 0.14 * sw) * pow(span, 0.52);
  float bodyD = max(w.y - surface, bottom - w.y);
  float bodyA = fillw(bodyD, 0.45) * step(0.002, span);
  float depth = clamp((surface - w.y) / max(0.32, 0.16 + 0.22 * sw), 0.0, 1.0);
  vec3 water = c0 * (0.80 + 0.20 * (1.0 - depth));
  // Two deep shadow troughs below the crest, in c1.
  float trough = abs(w.y - (surface - 0.16 - 0.09 * sw)) - (0.018 + 0.013 * sw);
  float trough2 = abs(w.y - (surface - 0.34 - 0.15 * sw)) - (0.016 + 0.011 * sw);
  float deep = fillw(trough, 0.12);
  deep = max(deep, fillw(trough2, 0.10));
  water = mix(water, c1 * (0.9 + 0.1 * (1.0 - depth)), deep);
  // Foam crests that ride the top of the swell.
  float thick = (0.018 + 0.014 * sw) * (0.45 + 0.55 * pow(0.5 + 0.5 * sin(2.8 * w.x - 2.0 * ph + 0.7), 2.0));
  float crestD = abs(w.y - (surface - 0.030 - 0.016 * sw)) - thick;
  float crestA = fillw(crestD, 0.15);
  float lineD = abs(w.y - (surface - 0.085 - 0.03 * sw)) - (0.010 + 0.006 * sw) * (0.4 + 0.6 * pow(0.5 + 0.5 * sin(3.4 * w.x + 3.0 * ph + 2.1), 2.0));
  float lineA = fillw(lineD, 0.1);
  vec3 col = inked(water, bodyD);
  col = mix(col, c2, max(crestA, lineA));
  return vec4(col, bodyA);
}`,
});

/** Sound rings expanding from the chime bell: a fresh bright ring and fading echoes behind it. */
export const markerChime = defineShape({
  name: 'rocking-sea-chime-rings',
  about:
    'Concentric sound rings spreading from the bell: c0 the main rings fading with distance, c1 the echo rings, c2 ' +
    'the hot new ring. pulses chimes per loop, echoes extra rings, lag the gap between echoes.',
  params: { pulses: 4, echoes: 2, lag: 0.16, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float drops = max(0.0, floor(p_echoes + 0.5));
  float tt = U * pulses + p_phase;
  float rr = length(uv);
  float ang = atan(uv.y, uv.x);
  vec3 col = vec3(0.0);
  float best = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi <= drops + 0.5) {
      float age = fract(tt - fi * p_lag);
      float live = age / 0.93;
      if (live < 0.999) {
        float r = 0.90 * pow(max(live, 0.0), 0.62) + 0.008 * sin(5.0 * ang + 6.0 * age + fi);
        float w = 0.048 * (1.0 - live) * (1.0 - 0.10 * fi);
        float d = abs(rr - r) - w;
        float a = fillw(d, 0.10);
        if (a > best) {
          best = a;
          vec3 rc = fi < 0.5 ? mix(c2, c0, smoothstep(0.0, 0.25, live)) : mix(c1, c0, smoothstep(0.15, 0.95, live));
          col = rc;
        }
      }
    }
  }
  return vec4(col, best);
}`,
});

/** The topmark lamp: a pulsing star of light with a soft halo in soft themes and a crisp star in flat ones. */
export const markerBeacon = defineShape({
  name: 'rocking-sea-marker-beacon',
  about:
    'The lamp at the marker top: c0 the hot core diamond, c1 the rays, c2 the pulsing ring. pulses/chime sync ' +
    'the flash; soft themes also draw a halo.',
  params: { pulses: 4, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pulses = max(1.0, floor(p_pulses + 0.5));
  float p = 0.5 + 0.5 * cos(6.2831853 * (U * pulses + p_phase));
  p = 0.35 + 0.65 * p * p;
  float r = length(uv);
  float ext = 0.62 + 0.26 * p;
  float hRay = max(abs(uv.x) - ext, abs(uv.y) - 0.048);
  float vRay = max(abs(uv.y) - ext, abs(uv.x) - 0.048);
  float rayA = fillw(min(hRay, vRay) * 0.8, 0.1);
  float ringD = abs(r - (0.56 + 0.10 * p)) - 0.042;
  float ringA = fillw(ringD, 0.12);
  float diaD = (abs(uv.x) + abs(uv.y) - (0.24 + 0.12 * p)) * 0.7;
  float diaA = fillw(diaD, 0.22);
  vec3 col = vec3(0.0);
  float a = 0.0;
  col = mix(col, c1, rayA); a = max(a, rayA);
  col = mix(col, c2, ringA); a = max(a, ringA);
  col = mix(col, c0, diaA); a = max(a, diaA);
  if (EDGE > 0.2) {
    float g1 = halo(max(r - 0.20, 0.0), 0.78) * (0.35 + 0.35 * p);
    float aa = a + g1 * (1.0 - a);
    vec3 gc = mix(c1, c0, 0.55);
    if (aa > 1e-4) col = (col * a + gc * g1 * (1.0 - a)) / aa;
    a = aa;
  }
  return vec4(col, a);
}`,
});
