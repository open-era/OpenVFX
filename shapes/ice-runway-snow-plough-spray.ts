// Shapes for ice.runway-snow-plough-spray: a tilted curved steel snow-plough blade scraping a runway strip
// and rolling a heavy curling lip of snow into a tall clean ridge beside the lane.
import { defineShape } from '../core/define.ts';

/** Cleared runway tarmac strip with scrolling centreline paint marks and undisturbed snow ahead of the blade. */
export const ploughRunwayStrip = defineShape({
  name: 'plough-runway-strip',
  about: 'A runway tarmac strip with scrolling dashed lane markers and a bright snow blanket ahead of the plough.',
  params: {
    scroll: 0.0,
    open: 1.0,
  },
  glsl: `
float sdPillR(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.001) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y) / max(op, 0.08);
  float halfW = ASPECT - 0.24;
  float halfH = 0.44;
  float dSlab = sdPillR(p, vec2(max(halfW, 0.2), halfH), 0.14);
  float body = fillw(dSlab * op, 0.38);

  // Scrolling runway dashed centreline marks running left as the plough drives forward (+x).
  float dashPhase = fract((p.x + p_scroll) * 0.45);
  float dashBar = smoothstep(0.10, 0.16, dashPhase) * (1.0 - smoothstep(0.58, 0.64, dashPhase));
  float dashRow = (1.0 - smoothstep(0.0, 0.09, abs(p.y + 0.04))) * dashBar * body;

  // Undisturbed crisp snow blanket lying ahead of the blade on the right half (p.x > 0.15).
  float snowFront = smoothstep(-0.08, 0.42, p.x) * smoothstep(-0.26, 0.18, p.y) * body;
  // Bright scraped ice sheen left directly behind the steel blade on the cleared left half.
  float iceSheen = (1.0 - smoothstep(-0.20, 0.25, p.x)) * smoothstep(0.06, 0.36, p.y) * body;
  float topGrad = smoothstep(-halfH, halfH, p.y);

  // Vivid runway tarmac in c0 (secondary), painted dashed lane markers in c1 (accent), snow/ice sheen in c2 (core).
  vec3 tarmac = c0 * (0.56 + 0.28 * topGrad);
  vec3 col = mix(tarmac, c1 * 0.96, dashRow * 0.85);
  col = mix(col, mix(c2, c1, 0.22), snowFront * 0.78);
  col = mix(col, c2, iceSheen * 0.48);

  float haloA = EDGE * 0.16 * op * halo(max(dSlab * op, 0.0), 0.09)
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.82, 0.99, abs(uv.y)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c0, inked(col, dSlab * op), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Heavy curved concave steel snow-plough moldboard blade with high-visibility safety stripes and scraper edge. */
export const ploughSteelBlade = defineShape({
  name: 'plough-steel-blade',
  about: 'A heavy curved steel snow-plough moldboard blade with structural ribs, safety stripe trim and cutting edge.',
  params: {
    open: 1.0,
  },
  glsl: `
float sdBoxB(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.001) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y) / max(op, 0.08);

  // Curved C-shaped concave snow-plough moldboard facing +x: sweeps forward at top lip & bottom scraper edge.
  float ny = clamp(p.y / 0.72, -1.0, 1.0);
  float curveX = 0.24 * ny * ny + 0.08 * ny;
  vec2 mp = vec2(p.x - curveX, p.y);
  float dMold = sdBoxB(mp - vec2(0.08, 0.0), vec2(0.24, 0.70), 0.10);

  // Heavy rear push-frame strut bracket on the left side (-x) anchoring the blade to the plough truck.
  float dStrut = sdBoxB(p - vec2(-0.34, -0.14), vec2(0.32, 0.18), 0.06);
  // Polished bottom steel cutting edge flange scraping along the runway surface.
  float dEdge = sdBoxB(p - vec2(0.36, -0.60), vec2(0.18, 0.095), 0.04);

  float dBlade = min(min(dMold, dStrut), dEdge);
  float body = fillw(dBlade * op, 0.36);
  float moldMask = fillw(dMold * op, 0.34) * body;
  float edgeMask = fillw(dEdge * op, 0.28) * body;
  float strutMask = clamp(body - moldMask, 0.0, 1.0);

  // Diagonal high-visibility safety hazard chevrons along the upper moldboard face.
  float chevron = 0.5 + 0.5 * sin((mp.x * 7.5 + mp.y * 6.5) * 1.4);
  float stripeBand = smoothstep(0.05, 0.58, p.y) * moldMask;
  float ribLine = (1.0 - smoothstep(0.0, 0.06, abs(mp.x + 0.04))) * moldMask;
  float lightGrad = clamp(0.45 + 0.45 * ny + 0.22 * mp.x, 0.0, 1.0);

  // High-visibility painted blade face in c0 (accent), heavy steel backing/strut in c1 (secondary), scraper sheen in c2 (core).
  vec3 col = mix(c1 * 0.74, c0 * (0.72 + 0.30 * lightGrad), moldMask);
  col = mix(col, c1 * 0.58, stripeBand * step(0.54, chevron) * 0.52);
  col = mix(col, c1 * 0.60, ribLine * 0.55);
  col = mix(col, c1 * (0.58 + 0.22 * lightGrad), strutMask * 0.85);
  col = mix(col, c2, edgeMask * 0.86);
  // Crisp bright highlight along the curled top steel lip.
  float topLip = smoothstep(0.52, 0.70, p.y) * moldMask;
  col = mix(col, c2, topLip * 0.55);

  float haloA = EDGE * 0.18 * op * halo(max(dBlade * op, 0.0), 0.09)
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c0, inked(col, dBlade * op), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Heavy curling lip and rolling barrel ridge of snow lifted off the runway ahead of the plough blade. */
export const ploughSnowWindrow = defineShape({
  name: 'plough-snow-windrow',
  about: 'A heavy rolling lip of packed snow curling forward over itself into a clean sculpted ridge.',
  params: {
    height: 1.0,
    curl: 1.0,
    roll: 0.0,
    open: 1.0,
  },
  glsl: `
float sminS(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.001) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y) / max(op, 0.08);
  float h = clamp(p_height, 0.55, 1.55);
  float c = clamp(p_curl, 0.40, 1.70);

  // Smooth tapered snow ridge resting flush along the runway base (y = -0.76) and feathering gently down to the right (+x).
  float bankH = 0.54 * h;
  float slopeX = clamp((p.x + 0.84) / 1.80, 0.0, 1.0);
  // Smooth S-curve taper so the front of the ridge merges naturally into the runway snow blanket (zero boxy step!).
  float ridgeProfile = pow(max(0.0, 1.0 - slopeX), 1.35);
  float ridgeTop = -0.76 + 0.14 + bankH * 0.96 * ridgeProfile + 0.045 * sin(p.x * 4.6 - p_roll * 6.28318) * (1.0 - slopeX);
  float dBank = max(p.y - ridgeTop, max(-0.76 - p.y, abs(p.x - 0.02) - 0.94));

  // Heavy towering snow wave barrel rising up off the concave steel blade (-x) and rolling forward (+x).
  vec2 barrelPos = vec2(-0.36 + 0.14 * c, -0.76 + bankH * 1.08);
  float barrelR = 0.34 + 0.15 * h;
  float dBarrel = length(p - barrelPos) - barrelR;

  // Forward-curling overhanging snow lip cresting forward and slightly downward over the sloped front ridge.
  vec2 lipPos = barrelPos + vec2(barrelR * (0.72 + 0.24 * c), -barrelR * (0.04 + 0.16 * c));
  float dLip = length(p - lipPos) - barrelR * (0.48 + 0.10 * c);

  // One continuous, sculpted curling snow-wave silhouette with zero holes and zero boxy shelves.
  float dSnow = sminS(dBank, sminS(dBarrel, dLip, 0.20), 0.24);
  dSnow = max(dSnow, -0.76 - p.y);
  float body = fillw(dSnow * op, 0.36);

  // Continuous rolling snow-spiral shear layers turning smoothly inside the barrel as the plough advances!
  vec2 bp = p - barrelPos;
  float bang = atan(bp.y, bp.x);
  float br = length(bp);
  float spiral = 0.5 + 0.5 * sin(bang * 2.0 + br * (8.5 + 4.5 * c) - p_roll * 6.28318);
  float barrelMask = smoothstep(barrelR * 1.42, barrelR * 0.18, br) * body;

  // Soft 3D sculpted concave trough shadow tucked underneath the overhanging curling snow lip (pure shading, no hole!).
  vec2 troughPos = barrelPos + vec2(barrelR * (0.58 + 0.18 * c), -barrelR * 0.62);
  float troughDist = length(p - troughPos) / max(barrelR * (0.56 + 0.10 * c), 0.1);
  float troughShade = (1.0 - smoothstep(0.20, 1.15, troughDist)) * body;
  float topLight = smoothstep(-0.70, -0.76 + bankH * 1.45, p.y);
  float crestEdge = (1.0 - smoothstep(0.0, 0.13, abs(dSnow))) * topLight * body;

  // Packed icy snow body in c0 (primary), dazzling sunlit ridge crest in c1 (core), cool shaded curl trough in c2 (secondary).
  vec3 col = mix(c2 * 0.72, c0 * (0.80 + 0.22 * topLight), 0.34 + 0.66 * topLight);
  col = mix(col, c2 * 0.54, troughShade * 0.64);
  col = mix(col, mix(c0, c1, 0.72), barrelMask * spiral * 0.48);
  col = mix(col, c1, crestEdge * 0.88);

  if (EDGE < 0.2) {
    col = mix(c2 * 0.74, c0, step(0.26, topLight));
    col = mix(col, c2 * 0.56, step(0.45, troughShade));
    col = mix(col, c1, step(0.48, crestEdge + barrelMask * spiral * 0.45));
  }

  float haloA = EDGE * 0.20 * op * halo(max(dSnow * op, 0.0), 0.10)
    * (1.0 - smoothstep(0.86, 0.99, abs(uv.x)))
    * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c0, inked(col, dSnow * op), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
