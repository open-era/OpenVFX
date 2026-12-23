// Custom shapes for tech.logic-analyser-bit-stripes: scrolling stacked square-wave bit lanes and an instrument time-grid bezel.
import { defineShape } from '../core/define.ts';

/**
 * Stacked horizontal square-wave logic analyser lanes scrolling smoothly left.
 * Uses an 8-cell periodic pattern so any integer multiple of 8 in `p_scroll` wraps with zero seam.
 * All geometry and glow stay inside [-0.78..0.78] so quad borders never clip.
 */
export const bitLanes = defineShape({
  name: 'bit-lanes',
  about: 'Stacked horizontal square-wave probe lanes scrolling smoothly left with glowing rising/falling edges. c0 even lanes, c1 edge corners & clock, c2 odd lanes.',
  params: { lanes: 8, gap: 0.22, scroll: 0, thick: 0.028, cells: 8, bloom: 0.82 },
  glsl: `float bitAt(float c, float lane, float topLane) {
  float cm = mod(mod(c, 8.0) + 8.0, 8.0);
  // Top lane: steady reference clock; second lane: half-rate clock; lower lanes: deterministic bus data.
  float isTop = step(topLane - 0.5, lane);
  float isSecond = step(topLane - 1.5, lane) * (1.0 - isTop);
  float clk1 = step(0.5, mod(cm, 2.0));
  float clk2 = step(0.5, mod(floor(cm * 0.5), 2.0));
  float bus = step(0.46, hash21(vec2(cm, lane * 3.17 + floor(SEED * 29.0))));
  return mix(mix(bus, clk2, isSecond), clk1, isTop);
}

vec4 shape(vec2 uv) {
  float L = clamp(floor(p_lanes + 0.5), 2.0, 10.0);
  float topLane = L - 1.0;
  float halfW = 0.74;
  float halfH = 0.70;

  // Map uv.y inside [-halfH, halfH] onto lane index 0..L-1.
  float ly = (uv.y + halfH) / (2.0 * halfH) * L;
  float li = clamp(floor(ly), 0.0, topLane);
  float fy = ly - (li + 0.5);
  float laneH = (2.0 * halfH) / L;

  // Square-wave amplitude shrinks as laneGap widens, with extra breathing room in art-pixel themes.
  float ampBase = clamp(0.40 - p_gap * 0.56, 0.14, 0.38);
  float amp = mix(ampBase, ampBase * 0.80, step(0.001, PIXEL));
  float cells = max(4.0, p_cells);
  float cellW = (2.0 * halfW) / cells;
  float bx = (uv.x + halfW) / cellW + p_scroll;
  float ci = floor(bx);
  float fx = fract(bx);

  float b0 = bitAt(ci, li, topLane);
  float bL = bitAt(ci - 1.0, li, topLane);
  float bR = bitAt(ci + 1.0, li, topLane);

  float yCur = mix(-amp, amp, b0);
  float dHoriz = abs(fy - yCur) * laneH;

  float dxL = fx * cellW;
  float dxR = (1.0 - fx) * cellW;
  float dySpan = max(abs(fy) - amp, 0.0) * laneH;
  float hasL = step(0.5, abs(b0 - bL));
  float hasR = step(0.5, abs(b0 - bR));
  float dEdgeL = mix(10.0, length(vec2(dxL, dySpan)), hasL);
  float dEdgeR = mix(10.0, length(vec2(dxR, dySpan)), hasR);

  float thick = max(p_thick, 0.68 * PIXEL);
  float dTrace = min(dHoriz, min(dEdgeL, dEdgeR)) - thick;

  // Crisp high-bit shaded bar tucked gently under HIGH plateaus so bits read cleanly at small sizes.
  float inHighSpan = step(0.5, b0) * step(-amp, fy) * step(fy, amp);
  float dHighFill = max(abs(fy) - amp, 0.0) * laneH;

  // Clip cleanly to the active screen rectangle.
  float dBox = max(abs(uv.x) - halfW, abs(uv.y) - halfH);
  float d = max(dTrace, dBox);

  // Soft edge mask near left/right scroll boundaries so entering/leaving edges glide cleanly.
  float edgeMask = mix(1.0, smoothstep(0.0, 0.06, halfW - abs(uv.x)), step(0.2, EDGE));

  float traceA = fillw(d, 0.14);
  float haloA = EDGE * 0.52 * p_bloom * halo(max(d, 0.0), thick * 2.2 + 0.03);
  float fillSoft = inHighSpan * step(dBox, 0.0) * 0.24 * smoothstep(0.0, 0.04, halfW - abs(uv.x));
  float a = mix(traceA, max(max(traceA, haloA), fillSoft) * edgeMask, step(0.2, EDGE));

  // Cycle lanes cleanly across c0 (primary), c1 (secondary) and c2 (accent) so adjacent channels never share a hue.
  float band = mod(li, 3.0);
  float isBand1 = step(0.5, band) * step(band, 1.5);
  float isBand2 = step(1.5, band);
  float nearEdge = smoothstep(thick * 2.4 + 0.03, 0.0, min(dEdgeL, dEdgeR));
  vec3 laneCol = mix(mix(c0, c1, isBand1), c2, isBand2);
  // Subtle edge-corner emphasis toward the bright channel accent/primary without using any fixed colour.
  laneCol = mix(laneCol, c2, nearEdge * 0.25 * (1.0 - isBand2));
  float inkD = d * max(1.0, 0.09 / max(thick, 0.01));
  return vec4(inked(laneCol, inkD), a);
}`,
});

/**
 * Logic analyser screen bezel with corner brackets, subtle vertical time-division grid rules and channel ticks.
 * All geometry stays inside [-0.78..0.78] so quad borders never clip.
 */
export const analyserFrame = defineShape({
  name: 'analyser-frame',
  about: 'A bench logic analyser display bezel with dotted vertical time-division rules and channel markers. c0 bezel & grid, c1 highlight ticks, c2 accent corners.',
  params: { lanes: 8, divs: 6, border: 0.026, bloom: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float halfW = 0.76;
  float halfH = 0.72;
  float bw = max(p_border, 0.8 * PIXEL);

  // Outer rectangular display bezel.
  vec2 q = abs(uv) - vec2(halfW, halfH);
  float dRect = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  float dBorder = abs(dRect) - bw * 0.5;

  // Bold corner brackets accenting the four corners of the instrument frame.
  float cornerCut = max(halfW - 0.22 - abs(uv.x), halfH - 0.22 - abs(uv.y));
  float dCorner = max(abs(dRect) - bw * 1.25, cornerCut);

  // Subtle vertical time-division rules inside the screen.
  float divs = max(2.0, floor(p_divs + 0.5));
  float gx = (uv.x + halfW) / (2.0 * halfW) * divs;
  float dxGrid = abs(fract(gx + 0.5) - 0.5) * (2.0 * halfW / divs);
  float dash = step(0.35, fract((uv.y + halfH) * 9.0));
  float inside = step(abs(uv.x), halfW - bw) * step(abs(uv.y), halfH - bw);
  float gridW = max(0.008, 0.65 * PIXEL);
  float dGrid = mix(10.0, dxGrid - gridW, inside * dash);

  // Left-margin probe channel LED ticks aligned with each lane.
  float L = clamp(floor(p_lanes + 0.5), 2.0, 10.0);
  float ly = (uv.y + 0.70) / 1.40 * L;
  float fy = (fract(ly) - 0.5) * (1.40 / L);
  vec2 tickP = vec2(uv.x + halfW - 0.015, fy);
  float dTick = max(abs(tickP.x) - 0.022, abs(tickP.y) - 0.018);
  dTick = max(dTick, abs(uv.y) - 0.70);

  float dFrame = min(dBorder, min(dCorner, dTick));
  float frameA = fillw(dFrame, 0.14);
  float gridA = fillw(dGrid, 0.14) * mix(0.45, 0.34, step(0.2, EDGE));
  float haloA = EDGE * 0.42 * p_bloom * halo(max(dFrame, 0.0), 0.07);
  float a = max(max(frameA, haloA), gridA);

  float isCorner = (1.0 - smoothstep(-0.01, 0.01, dCorner));
  float isTick = (1.0 - smoothstep(-0.01, 0.01, dTick));
  vec3 col = mix(c0, c2, isCorner * 0.9);
  col = mix(col, c1, isTick * 0.9);
  float inkD = dFrame * max(1.0, 0.09 / max(bw, 0.01));
  return vec4(inked(col, inkD), a);
}`,
});
