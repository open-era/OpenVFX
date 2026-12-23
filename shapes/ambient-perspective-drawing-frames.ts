// Custom WGSL-portable fragment shapes for ambient.perspective-drawing-frames:
// the square mitered wooden frame with brass thread pins, the taut vibrating linen thread grid,
// and the raking studio lamplight shaft crossing the interior of the frame.
import { defineShape } from '../core/define.ts';

/**
 * A square wooden perspective-drawing frame with mitered rails, subtle wood grain,
 * brass corner brackets, and evenly spaced thread-tie pins along the inner bevel.
 * c0 is the wooden rail body, c1 the lit inner bevel & grain, c2 the brass corner joints and pins.
 */
export const perspectiveWoodFrame = defineShape({
  name: 'perspective-wood-frame',
  about: 'A square wooden perspective frame with mitered corners, wood grain and evenly spaced brass thread pins.',
  params: {
    outer: 0.88,
    rail: 0.12,
    threads: 4,
    lamp: 1,
    glow: 0.45,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfOuter = p_outer;
  float railW = max(p_rail, 0.0);
  float inner = max(halfOuter - railW, 0.05);
  float live = step(max(0.75 * px, 0.008), railW);

  vec2 a = abs(uv);
  // Signed distance to a square ring: negative inside the wooden rails, positive outside or in the open window.
  vec2 qOut = a - vec2(halfOuter);
  float dOut = length(max(qOut, vec2(0.0))) + min(max(qOut.x, qOut.y), 0.0);
  vec2 qIn = a - vec2(inner);
  float dIn = length(max(qIn, vec2(0.0))) + min(max(qIn.x, qIn.y), 0.0);
  float d = max(dOut, -dIn);

  // Subtle wood grain running lengthwise along each rail, plus crisp miter seam at 45-degree corners.
  float horiz = step(a.x, a.y);
  float along = mix(uv.y, uv.x, horiz);
  float across = mix(a.x, a.y, horiz) - inner;
  float grain = 0.5 + 0.5 * sin(across * 52.0 + sin(along * 9.0) * 0.7);
  float innerBevel = 1.0 - smoothstep(0.0, railW * 0.36, across);
  float miter = 1.0 - smoothstep(0.0, 0.025, abs(a.x - a.y));

  // Corner brass brackets near all four outer corners.
  float cornerBand = step(inner - 0.02, min(a.x, a.y)) * step(d, 0.01);
  // Evenly spaced brass pins seated along the inner rail rim where each linen thread ties off.
  float n = max(floor(p_threads + 0.5), 2.0);
  float span = inner * 2.0;
  float cell = span / (n + 1.0);
  float pinCoord = along + inner;
  float pinIdx = clamp(floor(pinCoord / cell + 0.5), 1.0, n);
  float pinPos = -inner + pinIdx * cell;
  float pinDist = length(vec2(along - pinPos, across - railW * 0.24));
  float pinR = max(railW * 0.17, 0.65 * px);
  float pin = 1.0 - smoothstep(pinR * 0.65, pinR * 1.15, pinDist);

  // Diagonal studio lamplight warmth across the top-left to bottom-right timber.
  float lightGrad = clamp(0.55 + 0.32 * (uv.y - uv.x * 0.7) * clamp(p_lamp, 0.25, 2.0), 0.2, 1.0);

  vec3 wood = mix(c0, c1, clamp(innerBevel * 0.68 + grain * 0.18 + (lightGrad - 0.5) * 0.45, 0.0, 1.0));
  wood = mix(wood, c0 * 0.75, miter * 0.45);
  vec3 col = mix(wood, c2, clamp(pin * 0.92 + cornerBand * 0.65, 0.0, 1.0));

  float inkD = d * max(1.0, 0.12 / max(railW, 1e-3));
  float bodyA = fillw(d, max(railW * 1.3, 0.04)) * live;
  float haloA = EDGE * 0.28 * p_glow * halo(max(d, 0.0), railW * 0.8 + 0.02) * live;
  float alpha = max(bodyA, haloA);
  return vec4(inked(col, inkD), alpha);
}`,
});

/**
 * Taut horizontal and vertical linen threads strung across the interior of the perspective frame.
 * A periodic studio draft wave sweeps across U (0..1), making each thread tremble in a standing-wave hum
 * and bow gently before settling straight again.
 * c0 is the sunlit linen thread, c1 the vibrant hum shimmer, c2 the bright lamplight catch & crossing knots.
 */
export const perspectiveThreadGrid = defineShape({
  name: 'perspective-thread-grid',
  about: 'A grid of taut linen threads that sag gently, tremble in a passing studio draft, and catch the lamplight.',
  params: {
    inner: 0.76,
    threads: 4,
    width: 0.028,
    sag: 0.35,
    tension: 1,
    draft: 1,
    lamp: 1,
    humCycles: 4,
    calm: 0,
    glow: 0.65,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfIn = max(p_inner, 0.1);
  float halfW = p_width * 0.5;
  float live = step(0.003, halfW);
  float drawW = max(halfW, 0.58 * px);

  // Strictly confined to the interior opening of the wooden frame.
  vec2 inDist = abs(uv) - vec2(halfIn);
  float boxD = max(inDist.x, inDist.y);
  float inside = 1.0 - smoothstep(-0.01, 0.015, boxD);

  float n = max(floor(p_threads + 0.5), 2.0);
  float span = halfIn * 2.0;
  float cell = span / (n + 1.0);

  // Normalised position along each thread (-1..1), 0 at frame edges so pinned ends stay fixed!
  float xNorm = clamp(uv.x / halfIn, -1.0, 1.0);
  float yNorm = clamp(uv.y / halfIn, -1.0, 1.0);
  float envX = max(0.0, 1.0 - xNorm * xNorm);
  float envY = max(0.0, 1.0 - yNorm * yNorm);

  // Periodic studio draft wave crossing left-to-right over U = 0.08..0.76, returning to pure straight lines at U = 0 & 1.
  float draftTime = smoothstep(0.05, 0.20, U) * (1.0 - smoothstep(0.66, 0.88, U));
  float draftFront = mix(-1.25, 1.35, clamp((U - 0.06) / 0.72, 0.0, 1.0));
  float humFreq = max(floor(p_humCycles + 0.5), 2.0) * 6.2831853;
  float motionScale = (1.0 - p_calm * 0.82) * p_draft / max(0.42, p_tension);

  // Nearest vertical thread (indexed 1..n along x).
  float vxIdx = clamp(floor((uv.x + halfIn) / cell + 0.5), 1.0, n);
  float vxBase = -halfIn + vxIdx * cell;
  float vNormPos = vxBase / halfIn;
  float vGust = draftTime * exp(-pow(abs((vNormPos - draftFront) * 2.0), 2.0));
  float vBow = 0.038 * p_sag * p_draft * vGust * envY;
  float vTremble = 0.036 * motionScale * vGust * sin(U * humFreq + vxIdx * 1.47 + SEED * 6.283) * envY;
  float dv = abs(uv.x - (vxBase + vBow + vTremble)) - drawW;
  // Subtle standing-wave hum vibration envelope (blurred twin string shimmer when trembling in soft themes).
  float dvHum = abs(uv.x - (vxBase + vBow - vTremble * 0.7)) - drawW * 0.75;

  // Nearest horizontal thread (indexed 1..n along y) with gravity catenary sag + draft tremble.
  float hyIdx = clamp(floor((uv.y + halfIn) / cell + 0.5), 1.0, n);
  float hyBase = -halfIn + hyIdx * cell;
  float hNormPos = hyBase / halfIn;
  float hGust = draftTime * exp(-pow(abs((xNorm - draftFront) * 1.85 + hNormPos * 0.35), 2.0));
  float hSag = -0.105 * p_sag * envX * (1.0 - 0.28 * hGust);
  float hTremble = 0.036 * motionScale * hGust * sin(U * humFreq + hyIdx * 2.13 + SEED * 6.283) * envX;
  float dh = abs(uv.y - (hyBase + hSag + hTremble)) - drawW;
  float dhHum = abs(uv.y - (hyBase + hSag - hTremble * 0.7)) - drawW * 0.75;

  float d = min(dv, dh);
  float dHum = min(dvHum, dhHum);
  // Crisp crossing knot where vertical and horizontal threads intersect.
  float dCross = length(vec2(max(dv, -drawW), max(dh, -drawW))) - drawW * 0.6;
  float crossHit = 1.0 - smoothstep(0.0, drawW * 1.7 + 0.014, dCross);

  // Lamplight catches the threads along a soft diagonal sheen that shifts gently across the breath.
  float lampPhase = 0.22 * sin(U * 6.2831853);
  float lampBand = exp(-pow(abs(((uv.x * 0.65 - uv.y * 0.76) - lampPhase) * 1.55), 2.0));
  float gustAmt = max(vGust, hGust);
  float humBright = clamp(gustAmt * (0.72 + 0.35 * p_tension) * (1.0 - p_calm * 0.6), 0.0, 1.0);
  float lampBoost = clamp(lampBand * 0.72 * p_lamp, 0.0, 1.0);

  vec3 col = mix(c0, c1, clamp(humBright * 0.82 + crossHit * 0.35, 0.0, 1.0));
  col = mix(col, c2, clamp(lampBoost * 0.68 + crossHit * 0.65 + humBright * 0.38, 0.0, 1.0));

  float bodyA = fillw(d, max(drawW * 2.0, 0.025)) * inside * live;
  // Vibrating twin-hum echo only in soft themes so flat/pixel themes stay razor-solid.
  float humGhostA = EDGE * 0.42 * gustAmt * (1.0 - p_calm) * fillw(dHum, max(drawW * 2.4, 0.03)) * inside * live;
  float haloA = EDGE * 0.42 * p_glow * halo(max(d, 0.0), drawW * 2.4 + 0.02) * inside * live;
  float alpha = max(max(bodyA, humGhostA), haloA);
  // Subtle crisp ink edge on flat outlined themes (scaled so thin threads never turn solid black).
  float inkD = d * max(1.0, 0.16 / max(drawW, 1e-3));
  vec3 outCol = mix(col, inked(col, inkD), 0.55 * (1.0 - smoothstep(0.1, 0.3, EDGE)));
  return vec4(outCol, alpha);
}`,
});

/**
 * Raking studio lamplight falling diagonally across the interior of the perspective frame.
 * Soft themes draw a warm luminous diagonal veil; flat themes draw refined upper-corner sunlit glint accents
 * so toon and pixel never show a heavy bar cutting across the thread grid or a dithered ghost.
 * c0 is the main lamp hue, c1 the deeper window tint, c2 the bright raking edge highlight.
 */
export const perspectiveLampVeil = defineShape({
  name: 'perspective-lamp-veil',
  about: 'Diagonal studio lamplight raking across the interior of the wooden frame.',
  params: {
    inner: 0.75,
    width: 0.42,
    strength: 1,
    calm: 0,
    glow: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfIn = max(p_inner, 0.1);
  float bandW = max(p_width, 0.0);
  float live = step(max(0.8 * px, 0.012), bandW);

  vec2 inDist = abs(uv) - vec2(halfIn);
  float boxD = max(inDist.x, inDist.y);
  float inside = 1.0 - smoothstep(-0.02, 0.015, boxD);

  // Diagonal coordinate sweeping gently over U = 0..1 (exact periodic sin so U=0 matches U=1).
  float sway = (1.0 - p_calm) * 0.18 * sin(U * 6.2831853);
  float diag = (uv.x * 0.66 - uv.y * 0.75) - sway;

  float softTheme = smoothstep(0.15, 0.35, EDGE);

  // Soft themes: warm translucent diagonal studio lamp shaft + delicate companion ray.
  float softShaft = exp(-pow(abs(diag / max(bandW * 0.85, 0.05)), 2.0)) * 0.42 + exp(-pow(abs((diag - bandW * 0.78) / max(bandW * 0.3, 0.04)), 2.0)) * 0.22;
  float softA = clamp(softShaft * p_strength, 0.0, 0.56) * inside * live;

  // Flat themes: sleek short diagonal catch-glints tucked cleanly into the sunlit upper-left corner
  // so they read as raking light without cutting across the middle of the thread grid.
  float cornerDist = length(uv - vec2(-halfIn * 0.62, halfIn * 0.62));
  float inCorner = step(cornerDist, halfIn * (0.48 + 0.18 * clamp(p_strength, 0.25, 2.0)));
  float dBar1 = abs((uv.x + uv.y) - (0.04 + sway * 0.45)) - max(bandW * 0.065, 0.6 * px);
  float dBar2 = abs((uv.x + uv.y) - (0.28 + sway * 0.45)) - max(bandW * 0.04, 0.5 * px);
  float flatD = min(dBar1, dBar2);
  float flatA = fillw(flatD, max(bandW * 0.14, 0.025)) * inCorner * inside * live;

  float a = mix(flatA, softA, softTheme);
  float edgeSpark = 1.0 - smoothstep(0.0, max(bandW * 0.35, 0.04), abs(diag));
  vec3 col = mix(c1, c0, clamp(0.48 + 0.44 * edgeSpark, 0.0, 1.0));
  col = mix(col, c2, clamp(edgeSpark * 0.65, 0.0, 1.0));
  return vec4(col, a);
}`,
});
