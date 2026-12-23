// Shapes for a cinema marquee over a wet rainy street: the sign board, chasing bulbs, light cone and street glints.
import { defineShape } from '../core/define.ts';

/**
 * A retro cinema marquee board seen from the front: stepped Art Deco frame, recessed backlit panel, letter rails and
 * blocky title glyphs. Uses PLAY for glyph variation so loops stay seamless while seeds vary.
 */
export const marqueeBoard = defineShape({
  name: 'marquee-board',
  about: 'A cinema marquee sign housing: c0 the frame and dark panel, c1 the inner trim and backlight, c2 the blocky lettering.',
  params: { letters: 6, bevel: 0.14, shimmer: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float invS = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec2 q = uv * SIZE;
  vec2 hs = SIZE * vec2(0.8, 0.62);
  vec2 absQ = abs(q);
  float corner = (absQ.x - (hs.x - 0.12)) + (absQ.y - (hs.y - 0.12));
  float mainBox = max(max(absQ.x - hs.x, absQ.y - hs.y), corner * 0.7071);
  // Stepped Art Deco crown crest centred atop the marquee housing, well inside the quad edge
  vec2 crestC = vec2(0.0, hs.y + SIZE.y * 0.045);
  vec2 crestH = vec2(hs.x * 0.38, SIZE.y * 0.09);
  vec2 cq = abs(q - crestC);
  float crest = max(max(cq.x - crestH.x, cq.y - crestH.y), ((cq.x - (crestH.x - 0.08)) + (cq.y - (crestH.y - 0.05))) * 0.7071);
  float outerW = min(mainBox, crest);
  float outerUv = outerW * invS;

  vec2 inner = max(hs - vec2(p_bevel + 0.16, p_bevel + 0.1), vec2(0.18, 0.1));
  float panelW = max(absQ.x - inner.x, absQ.y - inner.y);
  float panelUv = panelW * invS;

  float trimW = abs(panelW - 0.036) - 0.015;
  float trimCov = fillw(trimW * invS, 0.12);

  float rail1 = abs(q.y - inner.y * 0.44) - 0.012;
  float rail2 = abs(q.y + inner.y * 0.44) - 0.012;
  float railCov = fillw(min(rail1, rail2) * invS, 0.08) * step(panelW, 0.0);

  float lc = max(floor(p_letters + 0.5), 1.0);
  float span = max((inner.x - 0.1) * 2.0, 0.25);
  float pitch = span / lc;
  float li = floor((q.x + span * 0.5) / pitch);
  float lx = (fract((q.x + span * 0.5) / pitch) - 0.5) * pitch;
  float inRow = step(0.0, li) * step(li, lc - 1.0);
  float gw = pitch * 0.35;
  float gh = inner.y * 0.58;
  float glyph = max(abs(lx) - gw, abs(q.y) - gh);
  float seedOff = floor(PLAY * 29.0) * 0.37;
  float h = hash21(vec2(li + seedOff, 4.1));
  float notchY = h < 0.33 ? gh : (h < 0.66 ? -gh : 0.0);
  float notch = max(abs(lx) - gw * 0.46, abs(q.y - notchY) - gh * 0.32);
  float dLetter = mix(10.0, max(glyph, -notch), inRow);
  float letterCov = fillw(dLetter * invS, 0.12) * step(panelW, -0.02);

  float hum = 1.0 - p_shimmer * (0.06 + 0.06 * sin(U * 12.56637 + li * 1.1));
  vec3 panelCol = mix(c0 * 0.26, c1 * 0.42, 0.28 + 0.24 * (1.0 - abs(q.y) / max(inner.y, 0.01)));
  vec3 col = mix(c0, panelCol, fillw(panelUv, 0.15));
  // Bright accent stripe inside the Art Deco crown crest
  float crestBand = fillw(max(cq.x - crestH.x * 0.72, cq.y - crestH.y * 0.35) * invS, 0.1) * step(hs.y - 0.02, q.y);
  col = mix(col, c1, max(trimCov * 0.85, crestBand * 0.9));
  col = mix(col, c0 * 0.58, railCov * 0.6);
  col = mix(col, c2 * hum, letterCov);

  float body = fillw(outerUv, 0.25);
  float edgeTaper = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float outerGlow = EDGE * 0.26 * halo(max(outerUv, 0.0), 0.12) * edgeTaper;
  float a = max(body, outerGlow);
  vec3 outCol = mix(c1, inked(col, outerUv), body);
  return vec4(outCol, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The chasing border of marquee bulbs: a closed rectangle of lamps where every third bulb lights and chases around
 * the perimeter `chase` times per period. Coordinates scale with SIZE so loop rise and release stay locked to the sign.
 */
export const marqueeBulbs = defineShape({
  name: 'marquee-bulbs',
  about: 'A chasing rectangle of cinema marquee bulbs: c0 hot filament core, c1 lit bulb glow, c2 unlit bulb glass.',
  params: { bulbs: 18, chase: 2, rx: 0.76, ry: 0.62, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float invS = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec2 q = uv * SIZE;
  vec2 box = max(SIZE * vec2(p_rx, p_ry), vec2(0.05, 0.04));
  float perim = 4.0 * (box.x + box.y);
  vec2 clamped = clamp(q, -box, box);
  float t;
  if (abs(q.x) - box.x > abs(q.y) - box.y) {
    t = q.x >= 0.0
      ? 2.0 * box.x + (box.y - clamped.y)
      : 4.0 * box.x + 2.0 * box.y + (clamped.y + box.y);
  } else {
    t = q.y >= 0.0
      ? clamped.x + box.x
      : 2.0 * box.x + 2.0 * box.y + (box.x - clamped.x);
  }
  float n = max(6.0, floor(p_bulbs / 3.0 + 0.5) * 3.0);
  float gap = perim / n;
  float cell = floor(mod(t, perim) / gap);
  float tc = (cell + 0.5) * gap;
  vec2 bPos;
  if (tc < 2.0 * box.x) {
    bPos = vec2(-box.x + tc, box.y);
  } else if (tc < 2.0 * box.x + 2.0 * box.y) {
    bPos = vec2(box.x, box.y - (tc - 2.0 * box.x));
  } else if (tc < 4.0 * box.x + 2.0 * box.y) {
    bPos = vec2(box.x - (tc - 2.0 * box.x - 2.0 * box.y), -box.y);
  } else {
    bPos = vec2(-box.x, -box.y + (tc - 4.0 * box.x - 2.0 * box.y));
  }
  float distW = length(q - bPos);
  float steps = max(1.0, floor(p_chase + 0.5));
  float phase = U * steps * 3.0;
  float stepIdx = floor(phase);
  float m = mod(cell - stepIdx + 300.0, 3.0);
  float lit = m < 0.5 ? 1.0 : 0.0;
  float trail = (m > 1.5 && m < 2.5) ? (1.0 - fract(phase)) * smoothstep(0.15, 0.5, EDGE) * 0.45 : 0.0;
  float on = max(lit, trail);

  float baseR = clamp(gap * 0.25, 0.05, 0.11);
  float r = baseR * mix(0.84, 1.22, lit);
  float rUv = max(r * invS, PIXEL * 0.9);
  float dUv = distW * invS - rUv;

  float body = fillw(dUv, 0.12);
  float haloR = min(rUv * 2.2 + 0.04, gap * 0.44 * invS);
  float glowA = EDGE * p_bloom * on * 0.85 * halo(max(dUv, 0.0), haloR);
  float a = max(body, glowA);

  vec3 unlitCol = c2 * 0.72;
  vec3 litCol = mix(c0, c1, smoothstep(0.0, rUv * 0.95, distW * invS));
  vec3 bulbCol = mix(unlitCol, litCol, on);
  vec3 col = mix(c1, inked(bulbCol, dUv * 1.4), body);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * The downward cone of light under the marquee: velvety volumetric light with subtle shimmer shafts in soft themes,
 * and crisp stylized beam edges and inner rays in flat themes with no semi-transparent dither.
 */
export const lightCone = defineShape({
  name: 'light-cone',
  about: 'A cone of marquee light widening downward: c0 the beam body, c1 the hot soffit core, c2 the outer shafts and edge rays.',
  params: { topRatio: 0.62, spreadRatio: 0.32, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float invS = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec2 q = uv * SIZE;
  float t = clamp((SIZE.y - q.y) / max(2.0 * SIZE.y, 0.001), 0.0, 1.0);
  float hw = (p_topRatio + p_spreadRatio * t) * SIZE.x;
  float c = abs(q.x) / max(hw, 0.01);
  float isSoft = smoothstep(0.08, 0.28, EDGE);

  float angleX = q.x / max(hw, 0.01);
  float shafts = 0.5 + 0.5 * sin(angleX * 9.42477 + sin(U * 6.2831853) * 0.6);

  float edgeFade = 1.0 - smoothstep(0.42, 1.02, c);
  float vertFade = pow(1.0 - t, 1.25) * smoothstep(0.0, 0.1, t);
  float soft = EDGE * p_glow * 0.64 * edgeFade * vertFade * (0.78 + 0.22 * shafts);

  float dEdge = abs(q.x) - hw;
  float lineW = max(0.048 * invS, PIXEL * 0.95);
  float cutEnds = step(0.03, t) * step(t, 0.92);
  float outerLines = fillw(abs(dEdge) * invS - lineW, 0.08) * cutEnds;
  float dInner = abs(abs(q.x) - hw * 0.46);
  float innerCut = step(0.05, t) * step(t, 0.72);
  float innerLines = fillw(dInner * invS - lineW * 0.7, 0.08) * innerCut;
  float flatBeam = max(outerLines, innerLines) * step(0.05, p_glow);

  float softEnds = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.78, 1.0, t));
  float softLines = stroke(dEdge * invS, 0.05) * softEnds * 0.22 * step(0.05, p_glow);

  float a = mix(flatBeam, max(soft, softLines), isSoft);
  vec3 col = mix(c0, c2, 0.35 * shafts + 0.45 * smoothstep(0.55, 1.0, c));
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.65, c)) * pow(1.0 - t, 1.6));
  col = mix(col, c2, mix(outerLines, softLines, isSoft) * 0.55);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Wet street glints lying on the ground under the marquee: shimmering pavement reflection and up to eight expanding
 * raindrop ripples broken into colourful arcs, seamless over the loop and varied per PLAY seed.
 */
export const streetGlints = defineShape({
  name: 'street-glints',
  about: 'Wet pavement reflections and raindrop ripples under a marquee: c0, c1 and c2 reflect the sign colours.',
  params: { count: 6, cycles: 2, size: 0.48 },
  glsl: `vec4 shape(vec2 uv) {
  float invS = 1.0 / max(min(SIZE.x, SIZE.y), 0.001);
  vec2 q = uv * SIZE;
  float isSoft = smoothstep(0.08, 0.28, EDGE);
  float best = 0.0;
  vec3 col = c0;

  float poolR = length(uv);
  float shimmerWave = 0.5 + 0.5 * sin(q.x * 5.0 + U * 6.2831853 + PLAY * 6.2831853);
  float softPool = isSoft * (1.0 - smoothstep(0.25, 0.95, poolR)) * (0.24 + 0.14 * shimmerWave) * step(0.5, p_count);
  vec3 poolCol = mix(c1, c2, 0.5 + 0.5 * sin(uv.x * 3.14159 + U * 6.2831853));
  best = softPool;
  col = poolCol;

  float seedOff = floor(PLAY * 29.0) * 0.43;
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float maxR = min(p_size, min(SIZE.x, SIZE.y) * 0.72);
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float on = step(fk + 0.5, p_count);
    float off = hash21(vec2(fk + seedOff, 1.7));
    float ph = U * cyc + off;
    float age = fract(ph);
    float idx = mod(floor(ph), cyc);
    vec2 h = vec2(hash21(vec2(fk * 3.1 + idx + seedOff, 5.3)), hash21(vec2(fk * 1.3 + idx * 7.0 + seedOff, 9.1)));
    vec2 room = max(SIZE - vec2(maxR * 1.1), vec2(0.02));
    vec2 c = (h * 2.0 - 1.0) * room;
    vec2 d = q - c;
    float r = maxR * (1.0 - (1.0 - age) * (1.0 - age));
    float w = max((0.036 + 0.06 * (1.0 - age)) * invS, PIXEL * 0.9);
    float ang = atan(d.y, d.x);
    float arcs = step(-0.25, sin(ang * 4.0 + age * 10.0 + fk * 2.1));
    float ringD = abs(length(d) * invS - r * invS) - w;
    float ringBody = fillw(ringD, 0.12) * arcs * step(0.05, 1.0 - age);
    float ringGlow = isSoft * 0.5 * halo(max(ringD, 0.0), 0.14) * arcs * (1.0 - age);
    float ringCov = max(ringBody * mix(1.0, 1.0 - age * 0.75, isSoft), ringGlow);
    float flashR = max(0.095 * (1.0 - age / 0.34) * invS, PIXEL * 0.8);
    float flashCov = fillw(length(d) * invS - flashR, 0.12) * step(age, 0.34);
    float cov = max(ringCov, flashCov) * on;
    float pick = floor(hash21(vec2(fk + seedOff, idx + 2.3)) * 3.0);
    vec3 cc = pick < 0.5 ? c0 : (pick < 1.5 ? c1 : c2);
    if (cov > best) {
      col = cc;
      best = cov;
    }
  }
  return vec4(col, clamp(best, 0.0, 1.0));
}`,
});
