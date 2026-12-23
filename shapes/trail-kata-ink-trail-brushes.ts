// Shapes for trail.kata-ink-trail-brushes: drying sumi mat brushstroke wash and sweeping brush-tip nib.
import { defineShape } from '../core/define.ts';

/**
 * A calligraphic ink wash spreading horizontally across the dojo mat where the bowing ribbon lands and unrolls.
 * c0 is the main wash body, c1 the wet brush ridges, c2 the outer touch-down accent ring.
 */
export const inkMatWash = defineShape({
  name: 'ink-mat-wash',
  about: 'Calligraphic sumi brushstroke and touch-down wash spreading across the dojo mat: c0 body, c1 wet ridges, c2 accent ring.',
  params: { spread: 0.66, thick: 0.34, dry: 1, ring: 0.44 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfL = max(p_spread, 0.0);
  float halfT = max(p_thick, 0.0);
  if (halfL <= 0.01 || halfT <= 0.008 || p_dry <= 0.005) return vec4(0.0);

  float seedOff = fract(PLAY * 19.73) * 6.2831853;
  // Calligraphic horizontal floor brushstroke: bold where the ribbon kisses the mat (left-mid), tapering smoothly
  // into a fine drying bristle tail toward +x.
  float nx = clamp(uv.x / max(halfL, 0.01), -1.0, 1.0);
  float leftRound = smoothstep(-1.02, -0.58, nx);
  float rightTaper = mix(1.0, 0.24, smoothstep(-0.22, 1.0, nx));
  float profile = leftRound * rightTaper * sqrt(max(0.0, 1.0 - nx * nx * 0.86));
  float bristleWarp = (vnoise(vec2(uv.x * 3.8 + seedOff, uv.y * 7.5 + seedOff * 0.5)) - 0.5) * 0.1;
  float localT = max(halfT * profile + bristleWarp * halfT, 0.004);

  // Smooth horizontal brushstroke SDF.
  float dx = abs(uv.x) - max(halfL - localT * 0.45, 0.001);
  float dy = abs(uv.y) - localT;
  float dStroke = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - localT * 0.14;

  // Expressive dry-brush bristle striations sweeping along x.
  float bristle = 0.5 + 0.5 * cos(uv.y * 24.0 + vnoise(vec2(uv.x * 2.8 + seedOff, uv.y * 3.6)) * 2.8);
  float ridge = smoothstep(0.28, 0.78, bristle);

  // Touch-down accent ripple ring centred where the bowing ribbon first meets the mat.
  vec2 rq = vec2((uv.x + halfL * 0.28) * 0.92, uv.y * 1.32);
  float rr = length(rq);
  float ringW = max(halfT * 0.34, 0.032);
  float dRing = abs(rr - p_ring) - ringW * 0.5;

  float edgeGuard = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));

  // Three-role calligraphy wash: c0 deep wash, c1 luminous wet ridges, c2 touch-down accent ring.
  vec3 strokeCol = mix(c0, c1, clamp(ridge * 0.75 + (1.0 - abs(nx)) * 0.25, 0.0, 1.0));
  vec3 ringCol = mix(c2, c1, clamp(0.5 - dRing / max(ringW, 0.01), 0.0, 1.0) * 0.42);

  if (EDGE < 0.2) {
    float strokeVis = fill(dStroke) * step(max(0.75 * px, 0.02), halfT);
    float ringVis = p_ring > 0.04 ? fill(dRing) * step(max(0.75 * px, 0.02), ringW * 0.5) : 0.0;
    float vis = max(strokeVis, ringVis);
    if (vis <= 0.001) return vec4(0.0);
    vec3 flatStroke = mix(c0, c1, step(0.45, ridge));
    vec3 col = ringVis > strokeVis ? c2 : flatStroke;
    float dMain = ringVis > strokeVis ? dRing : dStroke;
    float inkScale = max(1.0, 0.12 / max(ringVis > strokeVis ? ringW * 0.5 : halfT, 1e-4));
    return vec4(inked(col, dMain * inkScale), vis);
  }

  float strokeA = max(
    fill(dStroke) * mix(0.54, 0.96, ridge) * p_dry,
    EDGE * 0.44 * halo(max(dStroke, 0.0), 0.14) * p_dry * edgeGuard
  );
  float ringA = p_ring > 0.04
    ? max(fill(dRing) * 0.86 * p_dry, EDGE * 0.46 * halo(max(dRing, 0.0), 0.12) * p_dry * edgeGuard)
    : 0.0;
  float a = clamp(max(strokeA, ringA), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  // Blend ring and stroke smoothly where they intersect so the brush tail flows unbroken through the ripple.
  float ringShare = clamp(ringA / max(strokeA + ringA, 0.001), 0.0, 1.0);
  vec3 col = mix(strokeCol, ringCol, smoothstep(0.32, 0.72, ringShare));
  float dMain = min(dStroke, dRing);
  return vec4(inked(col, dMain), a);
}`,
});

/**
 * Calligraphic brush-tip nib riding the exact leading tip of the unrolling bow ribbon (+x is forward).
 * c0 is the splayed brush belly, c1 the luminous tip core, c2 the trailing ink ferrule.
 */
export const bowBrushTip = defineShape({
  name: 'bow-brush-tip',
  about: 'Tapered sumi brush nib riding the leading edge of the bow stroke along +x: c0 belly, c1 hot tip, c2 trailing ink.',
  params: { scale: 0.64, splay: 0.44, glow: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = max(p_scale, 0.0);
  if (sc <= 0.015) return vec4(0.0);

  vec2 q = uv / max(sc, 0.01);
  // Sleek calligraphy brush-tip teardrop pointing along +x, fuller behind the tip and tapering cleanly to a fine nib.
  float xNorm = clamp((q.x + 0.85) / 1.7, 0.0, 1.0);
  float profile = sin(xNorm * 3.14159265) * mix(1.0, 0.46, xNorm * xNorm) * p_splay;
  float dx = abs(q.x) - 0.85;
  float dy = abs(q.y) - max(profile, 0.01);
  float dTip = (length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0)) * sc;

  float bristles = 0.5 + 0.5 * cos(q.y * 18.0 + q.x * 2.5);
  float coreSpot = clamp(1.0 - length(vec2((q.x - 0.16) * 1.4, q.y * 2.2)), 0.0, 1.0);

  vec3 col = mix(c2, c0, clamp(xNorm * 0.85 + bristles * 0.25, 0.0, 1.0));
  col = mix(col, c1, smoothstep(0.28, 0.85, coreSpot));

  float edgeGuard = (1.0 - smoothstep(0.8, 0.98, max(abs(uv.x), abs(uv.y))));

  if (EDGE < 0.2) {
    float vis = fill(dTip) * step(max(0.75 * px, 0.02), sc * p_splay);
    vec3 flatCol = mix(c2, c0, step(0.35, xNorm));
    flatCol = mix(flatCol, c1, step(0.55, coreSpot));
    float inkScale = max(1.0, 0.12 / max(sc * p_splay, 1e-4));
    return vec4(inked(flatCol, dTip * inkScale), vis);
  }

  float bodyA = fill(dTip);
  float haloA = EDGE * 0.52 * clamp(p_glow, 0.4, 1.6) * halo(max(dTip, 0.0), 0.18) * edgeGuard;
  float a = clamp(max(bodyA, haloA), 0.0, 1.0);
  return vec4(inked(col, dTip), a);
}`,
});
