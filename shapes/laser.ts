// A straight laser beam drawn in effect units inside an oriented quad, split into three aligned layers that share
// one PLAY seed and whole-cycle U scroll so every part can be styled or toggled independently:
//   layer 0: main flickering/rippling body + outer soft halo / toon ink outline (c0 primary, c1 secondary)
//   layer 1: narrow white-hot inner core line (c0 core, c1 primary)
//   layer 2: faint traveling energy shimmer bands gliding from emitter to target (c0 core, c1 accent, c2 primary)
import { defineShape } from '../core/define.ts';

export const laserBeam = defineShape({
  name: 'laser-beam',
  about:
    'A straight laser band along +x from -len/2 to +len/2 in effect units, with flickering rippling edges, rounded ' +
    'caps and a soft halo. layer 0 draws the outer body, layer 1 the hot core line, layer 2 the traveling shimmer.',
  params: {
    /** Full beam length in effect units, from emitter (-len/2) to target (+len/2). */
    len: 5,
    /** Full beam body width in effect units. Take to 0 to thin and vanish cleanly. */
    width: 0.34,
    /** Share of the beam extended from emitter to target, 0..1 (animate 0 -> 1 for the 0.1 s opening). */
    reach: 1,
    /** Edge ripple and thickness flicker strength, 0..1.5 (0 for a calm, steady bar). */
    flicker: 0.65,
    /** Traveling shimmer intensity along the band, 0..2.5 (used by layer 2). */
    shimmer: 1,
    /** Width of the hot inner core as a share of the beam body (used by layer 1). */
    core: 0.38,
    /** Soft outer halo strength in glowing themes, 0..1.5. */
    halo: 1,
    /** Phase offset added to U for a zero-jump hand-off from the opening copy to the looping copy. */
    scroll: 0,
    /** 0: main body; 1: hot core line; 2: traveling shimmer bands along the beam. */
    layer: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  vec2 p = uv * SIZE;
  float len = max(p_len, 0.05);
  float reach = clamp(p_reach, 0.0, 1.0);
  float x0 = -len * 0.5;
  float x1 = x0 + len * reach;
  // Exact distance to the active segment from emitter x0 to current tip x1, in effect units.
  float segX = clamp(p.x, x0, x1);
  float dist = length(p - vec2(segX, 0.0));
  float along = clamp(p.x - x0, 0.0, len);
  float cyc = U + p_scroll;
  float pxU = PIXEL * SIZE.y;
  // Smooth fade before the quad border so soft glows never clip against the quad edge.
  float edgeMask = (1.0 - smoothstep(0.85, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.78, 1.0, abs(uv.y)));
  // Subtle taper at the moving head only while the beam is extending outward.
  float tipTaper = reach < 0.999 ? mix(1.0, 0.62, smoothstep(0.72, 1.0, along / max(len * reach, 0.05))) : 1.0;

  if (p_layer >= 1.5) {
    // Layer 2: faint traveling shimmer pulses gliding smoothly along the band from emitter to target.
    float shOn = step(0.01, p_shimmer) * step(0.014, p_width) * step(0.005, reach);
    float bandHalf = p_width * 0.44 * tipTaper;
    float dBand = (dist - max(bandHalf, 0.55 * pxU)) / max(SIZE.y, 1e-4);
    float inBand = fillw(dBand, clamp(p_width / max(SIZE.y, 0.1), 0.10, 0.35));
    // Fade near both ends so shimmer sits cleanly along the shaft between emitter and impact.
    float shaft = smoothstep(0.04, 0.16, along / len) * (1.0 - smoothstep(0.84, 0.96, along / len));
    float w1 = pow(0.5 + 0.5 * cos(along * 2.5 - TAU * 3.0 * cyc + PLAY * 11.0), 4.0);
    float w2 = pow(0.5 + 0.5 * cos(along * 5.8 - TAU * 5.0 * cyc + PLAY * 37.0), 6.0);
    float crest = clamp((0.6 * w1 + 0.55 * w2) * p_shimmer, 0.0, 1.4);
    // Flat themes draw crisp luminous highlight bands (avoiding low-alpha pixel dither); soft themes glow gently.
    float flatPulse = smoothstep(0.52, 0.76, crest) * (PIXEL > 0.0 ? 0.85 : 0.72);
    float softPulse = clamp(crest * 0.5, 0.0, 0.8);
    float a = mix(flatPulse, softPulse, EDGE) * inBand * shaft * edgeMask * shOn;
    vec3 rgb = mix(c1, c0, clamp(0.45 + 0.55 * crest, 0.0, 1.0));
    return vec4(rgb, a);
  }

  if (p_layer >= 0.5) {
    // Layer 1: hot inner core line — dead-straight, intense, fluttering gently with flicker; never inked.
    float flutter = 1.0 + p_flicker * (0.12 * sin(along * 12.0 - TAU * 5.0 * cyc + PLAY * 17.0)
      + 0.09 * sin(TAU * 7.0 * cyc + PLAY * 29.0));
    float coreHalf = p_width * p_core * 0.5 * flutter * tipTaper;
    float cut = PIXEL > 0.0 ? 0.014 : 0.004;
    float on = step(cut, coreHalf) * step(0.005, reach);
    float halfC = max(coreHalf, 0.52 * pxU);
    float dCore = (dist - halfC) / max(SIZE.y, 1e-4);
    float coreA = fillw(dCore, clamp(coreHalf * 2.5 / max(SIZE.y, 0.1), 0.06, 0.30)) * on;
    float bloomR = (coreHalf * 3.2 + 0.06) / max(SIZE.y, 1e-4);
    float bloomA = EDGE * p_halo * 0.6 * halo(max(dCore, 0.0), bloomR) * edgeMask * on;
    float a = coreA + bloomA * (1.0 - coreA);
    vec3 rgb = (c0 * coreA + mix(c1, c0, 0.55) * bloomA * (1.0 - coreA)) / max(a, 1e-4);
    return vec4(rgb, a);
  }

  // Layer 0: main beam body — visibly rippling, flickering outer walls + soft outer halo / toon ink outline.
  float side = p.y / (abs(p.y) + 0.06);
  float wave = 0.58 * sin(along * 6.8 - TAU * 4.0 * cyc + side * 1.5 + PLAY * 23.0)
    + 0.42 * sin(along * 16.5 - TAU * 8.0 * cyc - side * 2.2 + PLAY * 41.0);
  float pulseW = 1.0 + p_flicker * (0.16 * sin(TAU * 5.0 * cyc + PLAY * 13.0)
    + 0.10 * sin(TAU * 9.0 * cyc + PLAY * 31.0));
  float bodyHalf = p_width * 0.5 * pulseW * (1.0 + p_flicker * 0.34 * wave) * tipTaper;
  float cutB = PIXEL > 0.0 ? 0.02 : 0.007;
  float on = step(cutB, p_width) * step(0.005, reach);
  float halfW = max(bodyHalf, 0.65 * pxU);
  float dBody = (dist - halfW) / max(SIZE.y, 1e-4);
  float bodyA = fillw(dBody, clamp(p_width / max(SIZE.y, 0.1), 0.10, 0.40)) * on;

  float edgeFrac = clamp(dist / max(halfW, 1e-4), 0.0, 1.0);
  vec3 bodyCol = mix(c0, c1, smoothstep(0.42, 0.98, edgeFrac));

  // Crisp ink outline in flat themes, proportional so thin beams keep their vivid body colour.
  float halfUv = halfW / max(SIZE.y, 1e-4);
  float inkD = dBody * max(1.0, 0.12 / max(halfUv, 1e-4));
  vec3 inkedBody = inked(bodyCol, inkD);

  // Outer glow halo in soft themes, rippling subtly in brightness with the waves.
  float haloR = (p_width * 1.55 + 0.15) / max(SIZE.y, 1e-4);
  float haloWave = 0.88 + 0.18 * p_flicker * (0.5 + 0.5 * wave);
  float haloA = EDGE * p_halo * 0.78 * haloWave * halo(max(dBody, 0.0), haloR) * edgeMask * on;
  float a = bodyA + haloA * (1.0 - bodyA);
  vec3 haloCol = mix(c1, c0, clamp(haloA * 1.45, 0.0, 1.0));
  vec3 rgb = (inkedBody * bodyA + haloCol * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
