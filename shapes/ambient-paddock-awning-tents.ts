// Custom shapes for ambient.paddock-awning-tents: a 3/4 perspective row of striped paddock awning canvas
// whose stripes and scalloped valance ripple smoothly from front edge to back seam in a travelling wind gust
// before settling flat again, plus a swaying paddock bunting string.
import { defineShape } from '../core/define.ts';

/**
 * A 3/4 perspective striped race-paddock awning canopy row with scalloped front valance, shaded underside,
 * and slender aluminium frame poles. A travelling wind gust rolls smoothly from the front hem (-y) to the
 * back seam (+y) at `cycles` whole gusts per period (read from U so the loop is exact), bending the
 * alternating stripes and catching a sunlit crest before the canvas settles flat again.
 * c0 and c1 are the alternating stripe colours; c2 is the contrasting scalloped valance, trim, poles & crest highlight.
 */
export const stripedAwning = defineShape({
  name: 'ambient-striped-awning',
  about: 'A striped paddock awning canvas with scalloped front valance, frame poles and a travelling wind ripple.',
  thin: '',
  params: {
    stripes: 7,
    contrast: 1,
    cycles: 2,
    freq: 5.5,
    amp: 0.095,
    bloom: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Normalised depth along the roof from front valance edge (0) to back ridge seam (1).
  float ny = clamp((uv.y + 0.30) / 0.74, 0.0, 1.0);
  float cyc = floor(p_cycles + 0.5);

  // Travelling gust packet rolling from front edge (-0.38) across the canvas to the back seam (+1.38)
  // so the stripes bend dramatically as the gust passes and settle flat again before the next gust.
  float wave = 0.0;
  float slope = 0.0;
  if (cyc >= 0.5) {
    float gPhase = fract(U * cyc);
    float gustFront = mix(-0.38, 1.38, gPhase) - uv.x * 0.14;
    float dist = ny - gustFront;
    float wWidth = clamp(2.2 / max(p_freq, 1.0), 0.16, 0.58);
    float packet = exp(-(dist * dist) / (wWidth * wWidth));
    float k = dist * p_freq * 1.15;
    float env = (1.0 - 0.38 * ny * ny) * (1.0 - smoothstep(0.84, 1.06, ny));
    wave = (sin(k) + 0.45 * cos(k * 0.5)) * packet * p_amp * env;
    slope = (cos(k) * 1.15 - 0.35 * sin(k)) * packet * p_amp * env;
  } else {
    // Reduced-motion calm contour: a gentle static breeze swell with no rapid movement.
    float calmK = ny * p_freq * 0.85 + uv.x * 0.55;
    float env = (1.0 - 0.45 * ny * ny) * (1.0 - smoothstep(0.84, 1.06, ny));
    wave = sin(calmK) * p_amp * env;
    slope = cos(calmK) * p_amp * env;
  }

  // Perspective trapezoidal roof outline (wider at front hem, narrower at back ridge), lifted by the gust.
  float yShifted = uv.y - wave;
  float roofT = clamp((yShifted + 0.24) / 0.68, 0.0, 1.0);
  float halfW = mix(0.88, 0.68, roofT);

  // Scalloped front valance fringe hanging below y = -0.22, fluttering as the gust enters the front edge.
  float nStripes = max(3.0, floor(p_stripes + 0.5));
  float uRoof = uv.x / max(halfW, 0.2);
  float scallop = 0.052 * abs(sin((uRoof * 0.5 + 0.5) * nStripes * 3.1415926));
  float bottomY = -0.35 - scallop + wave * 0.85;
  float topY = 0.44 + wave * 0.30;

  float dX = abs(uv.x) - halfW;
  float dY = max(bottomY - uv.y, uv.y - topY);
  float dRoof = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.014;

  // Slender aluminium corner and mid-bay paddock poles supporting the awning row.
  vec2 pL = abs(uv - vec2(-0.82, -0.56)) - vec2(0.030, 0.28);
  vec2 pR = abs(uv - vec2(0.82, -0.56)) - vec2(0.030, 0.28);
  vec2 pM = abs(uv - vec2(0.0, -0.52)) - vec2(0.020, 0.23);
  float dOuterPoles = min(
    length(max(pL, 0.0)) + min(max(pL.x, pL.y), 0.0),
    length(max(pR, 0.0)) + min(max(pR.x, pR.y), 0.0)
  ) - 0.008;
  float dMidPole = length(max(pM, 0.0)) + min(max(pM.x, pM.y), 0.0) - 0.006;
  float dPoles = min(dOuterPoles, dMidPole);

  float d = min(dRoof, dPoles);
  float onRoof = (1.0 - smoothstep(-0.014, 0.014, dRoof - dPoles));

  // Alternating canopy stripes that visibly bend laterally as the gust ripple rolls front-to-back.
  float bendU = uRoof + slope * 0.88 * (1.0 - 0.25 * roofT);
  float stripePos = (bendU * 0.5 + 0.5) * nStripes;
  float stripeMix = smoothstep(0.45, 0.55, fract(stripePos));
  float ctr = clamp(p_contrast, 0.2, 1.8);
  vec3 cLo = mix(mix(c0, c1, 0.34), c1, clamp(ctr * 0.78, 0.18, 1.0));
  vec3 cHi = mix(mix(c0, c1, 0.14), c0, clamp(ctr * 0.78, 0.18, 1.0));
  vec3 canvasCol = mix(cHi, cLo, stripeMix);

  // Contrasting team-accent scalloped front valance apron below y = -0.17 + wave for crisp 3/4 paddock livery.
  float onValance = (1.0 - smoothstep(-0.19, -0.14, yShifted));
  vec3 valanceCol = mix(c2, canvasCol * 0.82, 0.22);
  canvasCol = mix(canvasCol, valanceCol, onValance);

  // Directional ripple shading: luminous crest highlight and shaded trough travelling with the gust.
  float crest = clamp(slope * 5.8, -1.0, 1.0);
  canvasCol = mix(canvasCol * 0.74, canvasCol * 1.06, 0.5 + 0.5 * crest);
  canvasCol = mix(canvasCol, c2, clamp(crest, 0.0, 1.0) * (0.38 + 0.30 * clamp(ctr, 0.3, 1.5)));

  // Crisp stitched back ridge piping, valance trim band, and subtle centre bay seam in accent colour.
  float ridgeSeam = (1.0 - smoothstep(0.01, 0.055, abs(yShifted - 0.40))) * 0.88
    + (1.0 - smoothstep(0.005, 0.036, abs(yShifted + 0.165))) * 0.85
    + (1.0 - smoothstep(0.0, 0.024, abs(uv.x))) * 0.35 * smoothstep(-0.18, 0.1, yShifted);
  canvasCol = mix(canvasCol, c2, clamp(ridgeSeam * 0.78, 0.0, 0.90));

  // Frame poles painted in contrasting accent colour; mid pole sits slightly deeper in shadow.
  float isMidPole = (1.0 - smoothstep(-0.01, 0.01, dMidPole - dOuterPoles));
  vec3 poleCol = mix(c2 * 0.82, c2, 0.55 * smoothstep(-0.02, 0.02, abs(uv.x) - 0.82));
  poleCol *= mix(1.0, 0.76, isMidPole);
  vec3 col = mix(poleCol, canvasCol, onRoof);

  float bodyA = fillw(d, 0.38);
  float rimGlow = EDGE * p_bloom * 0.44 * halo(max(d, 0.0), 0.13)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A catenary string of triangular paddock bunting pennants draped across the front bay of the awning,
 * swaying smoothly in sync with the passing wind gusts.
 * c0 is the primary pennant colour, c1 the alternating pennant shade, and c2 the string & sunlit tip highlight.
 */
export const paddockBunting = defineShape({
  name: 'ambient-paddock-bunting',
  about: 'A catenary string of triangular paddock bunting pennants swaying smoothly in the wind.',
  thin: '',
  params: {
    flags: 7,
    cycles: 2,
    sway: 0.09,
    bloom: 0.55,
  },
  glsl: `vec4 shape(vec2 uv) {
  float span = 0.86;
  float cyc = floor(p_cycles + 0.5);
  float nx = clamp(uv.x / span, -1.0, 1.0);
  // Gentle two-bay catenary drape dipping gently between the outer poles and centre strut.
  float gust = cyc >= 0.5
    ? sin(nx * 3.6 - cyc * U * 6.2831853) * p_sway
    : sin(nx * 3.6) * p_sway * 0.5;
  float arch = abs(nx) * 2.0 - 1.0;
  float cordY = -0.10 + 0.16 * (0.45 * nx * nx + 0.55 * arch * arch) + gust * 0.45;

  // Thin bunting cord line spanning [-span, +span].
  float dxCord = max(abs(uv.x) - span, 0.0);
  float dCord = length(vec2(dxCord, uv.y - cordY)) - 0.017;

  // Repeating triangular pennants hanging beneath the cord.
  float n = max(4.0, floor(p_flags + 0.5));
  float cellW = (2.0 * span) / n;
  float idx = clamp(floor((uv.x + span) / cellW), 0.0, n - 1.0);
  float cx = -span + (idx + 0.5) * cellW;
  float flagWave = cyc >= 0.5
    ? sin((idx * 0.95) - cyc * U * 6.2831853) * p_sway * 1.65
    : sin(idx * 0.95) * p_sway * 0.5;
  vec2 fq = uv - vec2(cx, cordY);
  float fy = -fq.y;
  float h = 0.25;
  float t = clamp(fy / h, 0.0, 1.0);
  float halfBase = cellW * 0.42 * (1.0 - t);
  float sx = fq.x - flagWave * t * 1.45;
  float dFlag = max(abs(sx) - halfBase, max(-fy, fy - h)) - 0.008;
  dFlag = max(dFlag, abs(uv.x) - (span - 0.02));

  float d = min(dCord, dFlag);
  float onFlag = (1.0 - smoothstep(-0.012, 0.012, dFlag - dCord));
  float alt = step(0.5, fract(idx * 0.5));
  vec3 flagCol = mix(c0, c1, alt * 0.65);
  flagCol = mix(flagCol, c2, 0.36 * smoothstep(0.58, 1.0, t));
  vec3 col = mix(c2, flagCol, onFlag);

  float bodyA = fillw(d, 0.34);
  float rimGlow = EDGE * p_bloom * 0.46 * halo(max(d, 0.0), 0.11)
    * (1.0 - smoothstep(0.85, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(c0, inked(col, d * 1.4), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
