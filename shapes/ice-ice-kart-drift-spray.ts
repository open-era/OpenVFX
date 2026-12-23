// Shapes for ice.ice-kart-drift-spray: curved studded kart tyre tracks scratching dotted frost lines onto
// an ice glaze that slowly refill behind the wheel, plus a crisp frost-bite contact flash under the rear tyre.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Curved rear-tyre drift track on the ice glaze: parallel rows of metal studs bite in turn, leaving crisp
 * pale dashes that scroll smoothly backward along -x and slowly fill back in as the frost settles.
 * On soft themes draws a subtle scraped glaze wash beneath the dashes; on flat themes draws crisp solid
 * curved dotted scratch tracks with zero translucent rectangle slabs or checkerboards.
 * c0 is secondary scraped glaze / dark groove shade, c1 is primary pale stud scratches, c2 is core fresh bite tips.
 */
export const studTrack = defineShape({
  name: 'stud-track',
  about: 'Parallel rows of dashed metal-stud ice scratches trailing behind a drifting wheel and refilling with frost.',
  params: {
    studs: 4,
    refill: 1,
    dashLen: 1,
    curve: 0.26,
    cycles: 6,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  // Distance behind the rear tyre contact: 0 right at the tyre (uv.x = +0.86), 1 at the healed tail (uv.x = -0.86).
  float back = clamp((0.86 - uv.x) / 1.72, 0.0, 1.0);
  float maxBack = clamp(p_open, 0.0, 1.0);
  if (uv.x > 0.9 || uv.x < -0.92 || back > maxBack + 0.06) return vec4(c0, 0.0);

  // Graceful drift curve bending the track sideways as it trails behind the wheel.
  float bendY = p_curve * back * back * 1.1;
  float ty = uv.y - bendY;
  // Frost gradually refills the scratch behind the wheel at p_refill rate.
  float refillFade = clamp(1.0 - pow(back, 1.0 / max(p_refill, 0.3)), 0.0, 1.0);
  float revealMask = smoothstep(maxBack + 0.05, maxBack - 0.05, back) * (1.0 - smoothstep(0.82, 0.9, uv.x));
  float env = refillFade * revealMask;
  if (env <= 0.005) return vec4(c0, 0.0);

  // Soft-theme-only scraped glaze band (flat themes keep bedA = 0 so zero beige rectangles or pixel checkerboards).
  float halfTyre = 0.46 * (0.62 + 0.38 * env);
  float dBed = abs(ty) - halfTyre;
  float bedA = isSoft * fill(dBed) * 0.28 * env;

  // Parallel rows of metal stud bites scrolling seamlessly backward over U (integer cycles per period).
  float nStuds = clamp(floor(p_studs + 0.5), 2.0, 6.0);
  int nInt = int(nStuds);
  float cyc = floor(p_cycles + 0.5);
  float bestScratch = 0.0;
  float bestHot = 0.0;
  float bestShade = 0.0;

  for (int i = 0; i < 6; i++) {
    if (i < nInt) {
      float fi = float(i);
      float rowNorm = (fi + 0.5) / nStuds * 2.0 - 1.0;
      float rowY = rowNorm * 0.38;
      // Stagger each stud row's bite phase so metal studs bite in turn, creating a lively dotted pattern.
      float phase = back * 6.8 - U * cyc + fi * 0.37 + PLAY;
      float cell = fract(phase);
      // Individual pale scratch dash length controlled by p_dashLen, narrowing cleanly as frost settles.
      float dashSpan = clamp(0.46 * p_dashLen * (0.32 + 0.68 * refillFade), 0.1, 0.84);
      float flatDash = step(abs(cell - 0.5), dashSpan * 0.5) * step(0.24, env);
      float softDash = smoothstep(dashSpan * 0.5 + 0.09, dashSpan * 0.5 - 0.04, abs(cell - 0.5)) * env;
      float inDash = mix(flatDash, softDash, isSoft);

      float lineW = max(0.052 * (0.45 + 0.55 * refillFade), PIXEL * 0.95 * step(0.24, env));
      float dy = abs(ty - rowY) - lineW * 0.5;
      float sCov = fillw(dy, max(lineW * 2.0, 0.04)) * inDash;
      float haloA = isSoft * 0.36 * halo(max(dy, 0.0), lineW * 2.4 + 0.03) * inDash;
      float covHere = max(sCov, haloA);
      // Fresh bright frost-bite tips right behind the rear tyre contact (back < 0.28).
      float hot = sCov * (1.0 - smoothstep(0.0, 0.32, back));
      // Alternate subtle secondary/primary tint across outer vs inner stud rows for crisp readability.
      float shade = abs(rowNorm) * 0.45;

      bestScratch = max(bestScratch, covHere);
      bestHot = max(bestHot, hot);
      bestShade = max(bestShade, sCov * shade);
    }
  }

  float quadFade = 1.0 - smoothstep(0.9, 0.97, max(abs(uv.x), abs(uv.y)));
  float a = max(bedA, bestScratch) * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);

  vec3 dashCol = mix(c1, c0, clamp(bestShade, 0.0, 0.5));
  vec3 col = mix(c0, dashCol, clamp(bestScratch / max(a, 1e-4), 0.0, 1.0));
  col = mix(col, c2, clamp(bestHot * 0.88, 0.0, 0.95));
  return vec4(col, a);
}`,
});

/**
 * Crisp icy frost-bite glow right under the kart's rear tyre contact patch as studs dig into the glaze.
 * c0 is accent icy bite glow, c1 is core hot metallic bite glint, c2 is primary outer frost scatter.
 */
export const biteFlash = defineShape({
  name: 'bite-flash',
  about: 'A sharp frost-bite contact highlight under a studded tyre skimming across ice.',
  params: {
    pulse: 1,
    width: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  vec2 q = vec2(uv.x / 0.65, uv.y / max(p_width, 0.15));
  float r = length(q);
  float quadFade = 1.0 - smoothstep(0.84, 0.96, length(uv));
  if (quadFade <= 0.001) return vec4(c0, 0.0);

  float ang = atan(uv.y, uv.x);
  float star = 0.8 + 0.2 * cos(ang * 4.0 + PLAY * 6.283);
  float d = r - 0.58 * star;

  float flatA = fill(d) * step(0.25, p_pulse);
  float softA = max(fill(d) * 0.9, EDGE * 0.68 * halo(max(d, 0.0), 0.44)) * clamp(p_pulse, 0.0, 1.4);
  float a = mix(flatA, softA, isSoft) * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);

  float coreMask = (1.0 - smoothstep(0.0, 0.48, r));
  vec3 col = mix(c2, c0, (1.0 - smoothstep(0.25, 0.88, r)));
  col = mix(col, c1, clamp(coreMask * 0.88, 0.0, 0.95));
  return vec4(col, a);
}`,
});
