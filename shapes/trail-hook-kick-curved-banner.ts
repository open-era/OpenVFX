// Custom WGSL-portable shapes for trail.hook-kick-curved-banner:
// a swept pale flagstone courtyard floor, slanting morning sunbeams, and a curved heel-light glint.
import { defineShape } from '../core/define.ts';

/**
 * A perspective slab of swept pale courtyard flagstones beneath the student's hook kick:
 * tapered isometric/trapezoid courtyard floor with staggered stone mortar joints and
 * a warm dawn light wash slanting across the swept stone faces.
 */
export const courtyardStones = defineShape({
  name: 'courtyard-stones',
  about: 'A swept flagstone courtyard slab with staggered stone joints catching slanting morning sun.',
  thin: '',
  params: {
    angle: 0.48,
    glow: 1,
    bloom: 0.45,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Tapered perspective courtyard floor diamond/trapezoid strictly inside quad edges.
  float halfW = ASPECT * 0.86;
  float halfH = 0.54;
  // Perspective foreshortening: narrower at far back edge (+y), wider at near front edge (-y).
  float yNorm = clamp((q.y + halfH) / max(2.0 * halfH, 0.1), 0.0, 1.0);
  float rowW = mix(halfW, halfW * 0.68, yNorm);
  float dFloor = max(abs(q.x) - rowW, abs(q.y) - halfH);
  // Gently round corners of the swept courtyard patch.
  vec2 corner = max(vec2(abs(q.x) - (rowW - 0.12), abs(q.y) - (halfH - 0.10)), vec2(0.0));
  dFloor = max(dFloor, length(corner) - 0.14);

  // Perspective-projected flagstone grid: 3 rows of staggered pale stone pavers.
  float px = q.x / max(rowW, 0.1) * 3.4;
  float py = yNorm * 3.2;
  float rowId = floor(py);
  float pxStag = px + mod(rowId, 2.0) * 0.5;
  float gx = abs(fract(pxStag) - 0.5);
  float gy = abs(fract(py) - 0.5);
  float seamW = mix(0.055, 0.075, flatStyle);
  float mortar = 1.0 - smoothstep(0.45 - seamW, 0.49 - seamW * 0.4, max(gx, gy));

  // Subtle per-flagstone tone variation + slanting dawn sunlight wash across the courtyard.
  vec2 tileId = vec2(floor(pxStag), rowId);
  float tileTone = hash21(mod(tileId + 17.0, 32.0));
  float sunShift = clamp(p_angle * 0.85, -0.75, 0.75);
  float sunBand = exp(-abs(q.x / max(halfW, 0.1) - sunShift * 0.55) * 1.45) * clamp(0.6 + 0.4 * p_glow, 0.3, 1.35);

  // Stone faces in c0 (primary) & c1 (secondary), mortar joints deep c1, warm dawn catch in c2 (accent).
  vec3 stoneCol = mix(c1, c0, 0.42 + 0.34 * tileTone + 0.24 * sunBand);
  stoneCol = mix(stoneCol, c2, clamp(sunBand * (0.36 + 0.28 * (1.0 - yNorm)), 0.0, 0.82));
  vec3 rgb = mix(c1, stoneCol, mortar);

  // Crisp bright highlight edge along the front lip of sunlit flagstones.
  float edgeHi = (1.0 - smoothstep(0.0, 0.08, abs(fract(py) - 0.08))) * sunBand;
  rgb = mix(rgb, c2, clamp(edgeHi * 0.55, 0.0, 0.75));

  float cov = fillw(dFloor, 0.45) * step(abs(uv.x), 0.92) * step(abs(uv.y), 0.90);
  float edgeFade = (1.0 - smoothstep(0.80, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.78, 0.96, abs(uv.y)));
  float softGlow = EDGE * 0.24 * p_bloom * sunBand * halo(max(dFloor, 0.0), 0.16) * edgeFade;
  float a = max(cov, softGlow);
  if (flatStyle > 0.5) {
    rgb = inked(rgb, dFloor);
    a = cov;
  }
  return vec4(rgb, a);
}`,
});

/**
 * First morning sun slanting diagonally across the swept courtyard onto the curved kick arc.
 * Soft themes draw warm feathered morning shafts; flat themes draw clean un-inked diagonal cel rays.
 */
export const dawnCourtyardRay = defineShape({
  name: 'dawn-courtyard-ray',
  about: 'Slanting first-sun rays crossing a swept practice courtyard.',
  thin: 'width',
  params: {
    angle: 0.48,
    width: 0.46,
    bloom: 0.72,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  vec2 p = rot2(p_angle) * q;
  float wMain = max(0.05, p_width * 0.44);
  float wSub = wMain * 0.46;

  float endFade = (1.0 - smoothstep(0.32, 0.96, abs(uv.y))) * (1.0 - smoothstep(0.46, 0.96, abs(uv.x)));
  float c1Beam = (1.0 - smoothstep(-wMain * 0.15, wMain * 0.92, abs(p.x + 0.10))) * 0.46;
  float c2Beam = (1.0 - smoothstep(-wSub * 0.15, wSub * 0.95, abs(p.x - wMain * 1.45))) * 0.30;
  float softA = clamp(c1Beam + c2Beam, 0.0, 0.90) * endFade * p_bloom;

  vec3 rgb = mix(c1, c0, smoothstep(-0.55, 0.65, p.y));
  if (flatStyle > 0.5) {
    float w1 = max(0.05, p_width * 0.15);
    float h1 = 0.46;
    vec2 a1 = abs(p - vec2(-0.14, 0.16));
    float dF1 = (a1.x / w1 + a1.y / h1 - 1.0) * w1;

    float w2 = max(0.036, p_width * 0.10);
    float h2 = 0.34;
    vec2 a2 = abs(p - vec2(0.28, 0.24));
    float dF2 = (a2.x / w2 + a2.y / h2 - 1.0) * w2;

    float dF = min(dF1, dF2);
    float cF = fillw(dF, 0.35) * step(abs(uv.x), 0.88) * step(abs(uv.y), 0.88);
    return vec4(rgb, cF);
  }
  return vec4(rgb, softA);
}`,
});

/**
 * The sharp bright heel-glint star riding at the leading heel edge through the hook-kick arc:
 * sleek directional diamond blade + 4-point morning sparkle that flares brightly at the hook apex.
 */
export const hookHeelGlint = defineShape({
  name: 'hook-heel-glint',
  about: 'A directional four-point heel-light flare riding the leading edge of a curved kick.',
  thin: '',
  params: {
    flash: 0.9,
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);
  float fl = clamp(p_flash, 0.0, 1.35);
  if (fl < 0.03) return vec4(c0, 0.0);

  vec2 ap = abs(q);
  float rLong = min(0.76, 0.32 + 0.36 * fl) * ASPECT;
  float rShort = min(0.68, 0.24 + 0.30 * fl);
  float tW = max(0.055, (0.085 + 0.065 * fl) * mix(1.0, 1.25, flatStyle));

  float dH = (ap.x / max(rLong, 0.08) + ap.y / tW - 1.0) * tW;
  float dV = (ap.x / tW + ap.y / max(rShort, 0.08) - 1.0) * tW;
  float dCore = length(q) - max(0.08, 0.14 * fl);
  float dStar = min(min(dH, dV), dCore);

  float rNorm = clamp(length(vec2(ap.x / max(rLong, 0.08), ap.y / max(rShort, 0.08))), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.16, 0.78, rNorm));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.95, rNorm) * 0.65);

  float cov = fillw(dStar, 0.38);
  float edgeFade = (1.0 - smoothstep(0.74, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.96, abs(uv.y)));
  float softGlow = EDGE * 0.56 * p_bloom * fl * halo(max(dStar, 0.0), 0.24) * edgeFade;
  float a = max(cov, softGlow);
  if (flatStyle > 0.5) {
    rgb = inked(rgb, dStar);
    a = cov;
  }
  return vec4(rgb, a * mix(clamp(fl * 1.2, 0.0, 1.0), 1.0, flatStyle));
}`,
});
