// Shapes for tech.conductive-ink-trace-draw: a continuous beaded conductive ink line that thickens where the feed
// slows, an angled dispensing syringe nozzle, and circular circuit contact/lamp pads. All three are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * A continuous conductive ink bead line laid left-to-right from x = -0.82 to x = +0.82 as `progress` advances 0..1.
 * Rounded drops join along the stroke and thicken noticeably at the start, mid-jog slow-down, and advancing tip.
 */
export const conductiveTrace = defineShape({
  name: 'conductive-trace',
  about: 'A continuous beaded conductive ink line in c0/c1 with a glossy wet c2 specular ridge that thickens where feed slows.',
  params: {
    /** Reveal progress 0..1 from the start drop to the far terminal pad. */
    progress: 1,
    /** Base half-width of the ink line in quad half-size units. */
    width: 0.08,
    /** How strongly individual beads and slow-feed dwell points bulge, 0.25..1.9. */
    bead: 1,
    /** Number of joined ink drops along the trace. */
    beads: 9,
    /** Vertical S-jog amplitude in quad half-size units (-0.35..0.35). */
    bend: 0.16,
    /** Wet specular gloss strength 0..1. */
    wet: 1,
    /** Animated shine sweep position 0..1 along the trace once drawn. */
    sheen: 0,
  },
  glsl: `float traceY(float s, float bend) {
  return bend * (smoothstep(0.30, 0.70, s) - 0.5);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.006, p_width) * step(0.005, p_progress);
  // Generous 0.32 margin on both ends so thick beads and soft halos never clip the quad edge.
  float x0 = -0.68;
  float x1 = mix(-0.68, 0.68, clamp(p_progress, 0.0, 1.0));

  // Clamp uv.x to the drawn segment for smooth rounded start and tip beads.
  float xc = clamp(uv.x, x0, x1);
  float sc = clamp((xc - x0) / 1.36, 0.0, 1.0);
  float yc = traceY(sc, p_bend);

  // Continuous rounded bead chain profile + smooth thickening where the nozzle slows (start, mid-jog, end, live tip).
  float bCount = max(3.0, floor(p_beads + 0.5));
  float beadWave = 0.5 + 0.5 * cos(sc * bCount * 6.2831853);
  float slowMid = exp(-14.0 * (sc - 0.5) * (sc - 0.5));
  float slowEnds = exp(-22.0 * sc * sc) + exp(-22.0 * (1.0 - sc) * (1.0 - sc));
  float tipBulge = exp(-60.0 * (sc - p_progress) * (sc - p_progress)) * step(p_progress, 0.98);
  float bulge = 0.78 + 0.28 * p_bead * beadWave + 0.36 * p_bead * (slowMid + 0.60 * slowEnds) + 0.26 * p_bead * tipBulge;
  float hw = max(p_width * bulge, 0.7 * PIXEL);

  vec2 delta = uv - vec2(xc, yc);
  float d = length(delta) - hw;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Drop sub-pixel thin lines cleanly on flat themes so shrinking never leaves a dotted hairline.
  float solidVis = mix(step(1.35 * px, hw) * step(0.018, p_width), smoothstep(0.004, 0.016, p_width), softOn) * vis;
  float bodyA = fill(d) * solidVis;

  // Glossy metallic conductive ink shading: c1 meniscus rim, c0 raised silver body, c2 wet specular ridge.
  float distN = clamp(length(delta) / max(hw, 1e-4), 0.0, 1.0);
  float ny = delta.y / max(hw, 1e-4);
  float rimBand = mix(step(0.60, distN), smoothstep(0.30, 0.84, distN), softOn);
  vec3 baseCol = mix(c0, c1, rimBand * 0.88);

  // Crisp wet specular strip running slightly above the bead centerline, heightened by the sheen sweep.
  float ridgeDist = abs(ny - 0.24);
  float ridge = mix(step(ridgeDist, 0.22), 1.0 - smoothstep(0.06, 0.36, ridgeDist), softOn);
  float waveShine = exp(-14.0 * (sc - p_sheen) * (sc - p_sheen)) * step(0.01, p_sheen) * step(p_sheen, 0.99);
  float gloss = clamp((ridge * (0.55 + 0.35 * beadWave) * p_wet + waveShine * 0.75), 0.0, 1.0);
  vec3 col = mix(baseCol, c2, gloss * 0.88);

  // Smooth uniform halo radius based on p_width (not oscillating hw) shading from c0 to c1 for metallic depth.
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloR = p_width * 1.45 + 0.03;
  float haloA = softOn * 0.44 * halo(max(d, 0.0), haloR) * edgeFade * solidVis;
  float alpha = max(bodyA, haloA);
  float inkD = d * max(1.0, 0.075 / max(hw, 1e-4));
  vec3 haloRgb = mix(c0, c1, smoothstep(0.0, haloR * 0.85, max(d, 0.0)));
  vec3 rgb = mix(haloRgb, inked(col, inkD), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * An angled syringe dispensing nozzle whose fine needle tip sits right at uv = (0, 0), so placing the shape at the
 * advancing trace head pins the needle tip directly onto the fresh ink drop.
 */
export const inkNozzle = defineShape({
  name: 'ink-nozzle',
  about: 'An angled syringe dispensing nozzle with needle tip at the origin, c0 collar/ink window, c1 barrel and c2 metallic highlight.',
  params: {
    /** Overall scale 0..1 inside the quad. */
    scale: 1,
    /** Ink level inside the syringe barrel 0..1. */
    level: 0.8,
  },
  thin: '',
  glsl: `// Box SDF centred at c with half-extents b.
float box2d(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float vis = step(0.08, p_scale);
  float softOn = smoothstep(0.15, 0.35, EDGE);

  // Rotate so the syringe tilts cleanly ~36 degrees up-right from the needle tip at (0, 0).
  vec2 p = (rot2(0.62) * uv) / sc;

  // 1. Fine tapered dispensing needle (y in 0..0.30).
  float nt = clamp(p.y / 0.30, 0.0, 1.0);
  float nw = mix(0.022, 0.048, nt);
  float dNeedle = max(abs(p.x) - nw, max(-p.y, p.y - 0.30));

  // 2. Collar / luer grip (y in 0.28..0.44) in c0 (accent).
  float dCollar = box2d(p, vec2(0.0, 0.36), vec2(0.105, 0.085)) - 0.015;

  // 3. Syringe barrel body (y in 0.44..0.86) in c1 (secondary), with inner conductive ink window in c0 (accent).
  float dBarrel = box2d(p, vec2(0.0, 0.65), vec2(0.125, 0.21)) - 0.02;
  float inkTop = 0.48 + 0.30 * clamp(p_level, 0.15, 1.0);
  float dInk = box2d(p, vec2(0.0, (0.48 + inkTop) * 0.5), vec2(0.068, (inkTop - 0.48) * 0.5));

  // 4. Plunger flange & thumb cap (y in 0.85..0.95) in c0 (accent).
  float dFlange = box2d(p, vec2(0.0, 0.87), vec2(0.18, 0.032)) - 0.01;
  float dCap = box2d(p, vec2(0.0, 0.94), vec2(0.08, 0.038)) - 0.01;

  float dAccentParts = min(min(dCollar, dFlange), dCap);
  float dBody = min(min(dNeedle, dBarrel), dAccentParts);
  float bodyA = fill(dBody) * vis;

  // Colour each mechanical part cleanly.
  vec3 col = c1;
  // Metallic sheen strip down left side of barrel & needle.
  float sheen = (1.0 - smoothstep(-0.08, 0.04, p.x));
  col = mix(col, c2, sheen * 0.35);
  // Needle tip bright metallic core.
  col = mix(col, mix(c1, c2, 0.65), fillw(dNeedle, 0.12));
  // Collar, flange and plunger cap in c0 (accent).
  col = mix(col, mix(c0, c2, sheen * 0.25), fillw(dAccentParts, 0.18));
  // Visible ink column inside barrel in bright c0 + c2 highlight.
  col = mix(col, mix(c0, c2, 0.32), fillw(dInk, 0.16));

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * 0.38 * halo(max(dBody, 0.0), 0.11) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  float inkD = dBody * max(1.0, 0.06 / max(sc * 0.1, 1e-4));
  vec3 rgb = mix(c1, inked(col, inkD), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * Circular circuit terminal pad & LED lamp bead placed at the start and end of the conductive trace.
 * Shows an outer contact collar (c0 = accent), solder bevel (c1 = secondary), and an incandescent lamp core (c2 = core).
 */
export const inkPad = defineShape({
  name: 'ink-pad',
  about: 'A circuit contact pad and terminal lamp bead with c0 accent collar, c1 solder ring and c2 lit core.',
  params: {
    /** Outer pad radius in quad half-size units. */
    radius: 0.62,
    /** Lamp ignition brightness 0..1. */
    lit: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float rad = max(p_radius, 0.001);
  float r = length(uv);
  float rn = r / rad;
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.05, p_radius);

  float d = r - rad;
  float bodyA = fill(d) * vis;

  // Outer accent contact collar, inner metallic solder ring, and bright core LED bead.
  float collar = mix(step(0.58, rn), smoothstep(0.50, 0.66, rn), softOn);
  float coreRad = 0.28 + 0.26 * clamp(p_lit, 0.0, 1.0);
  float coreMask = mix(step(rn, coreRad), 1.0 - smoothstep(coreRad * 0.45, coreRad * 1.25, rn), softOn);
  vec3 col = mix(c1, c0, collar);
  col = mix(col, c2, clamp(coreMask * (0.55 + 0.45 * p_lit), 0.0, 1.0));

  // Luminous lamp halo when lit (soft themes only, zero square clipping).
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float haloR = 0.16 + 0.24 * clamp(p_lit, 0.0, 1.0);
  float haloA = softOn * (0.35 + 0.55 * p_lit) * halo(max(d, 0.0), haloR) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
