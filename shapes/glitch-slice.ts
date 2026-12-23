import { defineShape } from '../core/define.ts';

/**
 * Horizontal glitch tear strips with left/right chromatic split edges.
 * c0 = primary (left split), c1 = accent (right split), c2 = secondary (body data bar).
 * `cut = 0` draws bold displaced backing tear strips; `cut = 1` draws sparse razor-thin tear streaks over the word.
 * Stays well inside the quad and draws crisp solid bars with binary alpha in flat themes.
 */
export const glitchSlices = defineShape({
  name: 'glitch-slices-2',
  about: 'Horizontal displaced glitch slices with chromatic split edges across a word band.',
  params: { slices: 6, jitter: 1, split: 1, rate: 16, power: 1, lock: 0, invert: 0, cut: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float isCut = step(0.5, p_cut);
  float inY = step(abs(uv.y), 0.76);
  float bandCount = max(2.0, floor(p_slices + 0.5));
  float normY = clamp((uv.y + 0.76) / 1.52, 0.0, 0.9999);
  float band = floor(normY * bandCount);
  float localY = fract(normY * bandCount) - 0.5;
  float beat = floor(T * max(4.0, p_rate) + fract(SEED) * 29.0);
  float bMod = mod(beat, 97.0);
  float sSeed = fract(SEED * 7.31 + PLAY * 3.17 + isCut * 0.43);

  float rShow = hash21(vec2(band + 1.3 + isCut * 9.0, bMod + sSeed * 19.0));
  float rJump = hash21(vec2(band + 11.7 + isCut * 5.0, bMod * 1.37 + sSeed * 23.0)) - 0.5;
  float rSpan = hash21(vec2(band + 23.1, bMod * 0.73 + sSeed * 31.0));
  float rThick = hash21(vec2(band + 37.9, bMod * 1.13 + sSeed * 11.0));

  float baseThresh = mix(
    1.0 - clamp(0.36 + 0.56 * p_power, 0.0, 0.92),
    1.0 - clamp((0.18 + 0.38 * p_power) * (1.0 - 0.42 * hard), 0.0, 0.58),
    isCut
  );
  float onSlice = step(baseThresh, rShow) * inY * step(0.02, p_power);

  // Horizontal window: follows the left-to-right decode boundary while allowing full-word cross-tears.
  float boundary = mix(-0.76, 0.76, clamp(p_lock, 0.0, 1.0));
  float spanL = mix(-0.80, boundary - 0.12, step(p_invert, 0.5) * step(0.28, rSpan));
  float spanR = mix(boundary + 0.12, 0.80, step(0.5, p_invert) * step(0.28, rSpan));
  float midX = 0.5 * (spanL + spanR) + rJump * (0.38 + 0.12 * isCut) * p_jitter * p_power;
  float halfW = max(0.16, 0.5 * (spanR - spanL) * (0.48 + 0.52 * rSpan));
  float scaleY = 1.52 / bandCount;
  float minH = (px * 1.15) / max(scaleY, 0.05);
  float halfH = max(mix(0.14 + 0.24 * rThick, 0.055 + 0.075 * rThick, isCut), minH);

  // Chopped digital data notches along the slice so it reads as corrupted glyph segments.
  float segX = uv.x - midX;
  float cellX = floor((segX + 1.0) * (6.0 + floor(rSpan * 5.0)));
  float segKeep = step(mix(0.22, 0.34, isCut), hash21(vec2(cellX + band * 5.0, bMod + sSeed * 13.0)));

  float sep = (0.055 + 0.085 * p_split) * (0.45 + 0.55 * p_power);
  float dy = abs(localY) - halfH;
  float dxC = abs(uv.x - midX) - halfW;
  float dxL = abs(uv.x - (midX - sep)) - halfW * 0.90;
  float dxR = abs(uv.x - (midX + sep)) - halfW * 0.90;

  float dC = max(dxC, dy * scaleY);
  float dL = max(dxL, (dy - 0.03) * scaleY);
  float dR = max(dxR, (dy + 0.03) * scaleY);

  float maskEdge = hard > 0.5
    ? step(abs(uv.x), 0.92) * step(abs(uv.y), 0.84)
    : (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.90, abs(uv.y)));

  float fC = (hard > 0.5 ? step(dC, 0.0) : fillw(dC, 0.32)) * segKeep;
  float fL = (hard > 0.5 ? step(dL, 0.0) : fillw(dL, 0.32)) * segKeep;
  float fR = (hard > 0.5 ? step(dR, 0.0) : fillw(dR, 0.32)) * segKeep;

  // Razor front cuts emphasize pure primary/accent chromatic strips; back slices include bold secondary bars.
  float body = fC * (1.0 - 0.65 * isCut);
  float edgeL = clamp(fL - body * 0.65, 0.0, 1.0);
  float edgeR = clamp(fR - body * 0.65, 0.0, 1.0);
  float cov = clamp(max(body, max(fL, fR)), 0.0, 1.0) * onSlice * maskEdge;

  float haloSoft = (1.0 - hard) * EDGE * 0.30 * halo(max(min(dC, min(dL, dR)), 0.0), 0.08) * onSlice * maskEdge * segKeep;
  float alpha = hard > 0.5 ? step(0.5, cov) : clamp(max(cov * 0.94, haloSoft), 0.0, 1.0);

  vec3 col = c2 * body + c0 * edgeL + c1 * edgeR;
  float wSum = max(0.001, body + edgeL + edgeR);
  col /= wSum;
  vec3 haloCol = mix(c0, c1, step(0.0, uv.x - midX));
  col = mix(haloCol, col, clamp(cov, 0.0, 1.0));

  float dMin = min(dC, min(dL, dR));
  // Keep front razor cuts bright without heavy ink outline overwhelming thin strips.
  float inkScale = max(1.0, 0.14 / max(halfH * scaleY, 0.01));
  col = mix(inked(col, dMin * inkScale), col, isCut * 0.65);
  return vec4(col, alpha);
}`,
});

/**
 * Open terminal corner brackets and segmented telemetry rails framing the word.
 * c0 = secondary (brackets & rails), c1 = primary (lock-in pulse), c2 = accent (inner corner ticks).
 */
export const glitchPlate = defineShape({
  name: 'glitch-plate',
  about: 'Open sci-fi corner L-brackets and segmented top/bottom rails framing glitch text.',
  params: { thick: 0.055, bracket: 0.32, pulse: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float span = clamp(p_open, 0.0, 1.0);
  float halfX = 0.85 * span;
  float halfY = 0.75;
  float t = max(p_thick, px * 1.15);
  float armX = min(halfX * 0.56, max(0.16, p_bracket * span));
  float armY = max(0.18, p_bracket * 0.82);

  float ax = abs(uv.x);
  float ay = abs(uv.y);

  // Horizontal bracket arms at the four corners (leaves the middle open so it reads as sleek HUD brackets).
  float hArmCenter = halfX - armX * 0.5;
  float dArmH = max(abs(ax - hArmCenter) - armX * 0.5, abs(ay - halfY) - t * 0.5);
  // Vertical corner legs.
  float vLegCenter = halfY - armY * 0.5;
  float dArmV = max(abs(ax - halfX) - t * 0.55, abs(ay - vLegCenter) - armY * 0.5);
  // Slim bottom center telemetry bar so secondary colour anchors the word cleanly.
  float botW = max(0.08, halfX * 0.42);
  float dBot = max(ax - botW, abs(uv.y + halfY) - t * 0.38);

  // Accent corner ticks tucked just inside each bracket, plus a subtle top center accent pip.
  float tickX = halfX - t * 2.1;
  float tickY = halfY - t * 1.9;
  float dTick = max(abs(ax - tickX) - max(0.08, t * 1.35), abs(ay - tickY) - max(0.036, t * 0.62));
  float dTopAccent = max(ax - max(0.12, halfX * 0.28), abs(uv.y - halfY) - t * 0.42);
  dTick = min(dTick, dTopAccent);

  float dFrame = min(min(dArmH, dArmV), dBot);
  float mask = step(0.18, span) * (hard > 0.5
    ? step(ax, 0.94) * step(ay, 0.90)
    : (1.0 - smoothstep(0.88, 0.98, ax)) * (1.0 - smoothstep(0.84, 0.94, ay)));

  float fFrame = (hard > 0.5 ? step(dFrame, 0.0) : fillw(dFrame, 0.28)) * mask;
  float fTick = (hard > 0.5 ? step(dTick, 0.0) : fillw(dTick, 0.24)) * mask;

  float softGlow = (1.0 - hard) * EDGE * (0.28 + 0.42 * p_pulse) * halo(max(dFrame, 0.0), 0.13) * mask;
  float cov = clamp(max(fFrame, fTick), 0.0, 1.0);
  float alpha = hard > 0.5 ? step(0.5, cov) : clamp(max(cov, softGlow), 0.0, 1.0);

  vec3 railCol = mix(c0, c1, clamp(p_pulse * 0.88, 0.0, 1.0));
  vec3 col = mix(railCol, c2, step(0.5, fTick) * (1.0 - step(0.5, fFrame)));
  col = mix(railCol, col, clamp(cov, 0.0, 1.0));

  float dMin = min(dFrame, dTick);
  float inkScale = max(1.0, 0.20 / max(t, 0.01));
  col = inked(col, dMin * inkScale);
  return vec4(col, alpha);
}`,
});

/**
 * Vertical left-to-right decode sweep bar with upper/lower cursor caps.
 * c0 = primary (beam body), c1 = core (hot center), c2 = accent (cursor caps & trail edge).
 */
export const glitchScanbar = defineShape({
  name: 'glitch-scanbar',
  about: 'A sharp vertical decode cursor bar that sweeps across a word as characters lock in.',
  params: { pos: 0, width: 0.05, height: 0.74, trail: 0.24 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, px * 1.2);
  float h = clamp(p_height, 0.0, 0.84);
  float dx = uv.x - p_pos;
  float ay = abs(uv.y);

  float dBar = max(abs(dx) - w * 0.5, ay - h);
  float dCap = max(abs(dx) - w * 2.0, abs(ay - h) - max(0.038, w * 0.7));
  float dAll = min(dBar, dCap);

  float mask = step(0.04, h) * (hard > 0.5
    ? step(abs(uv.x), 0.94) * step(ay, 0.92)
    : (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.96, ay)));

  float fBar = (hard > 0.5 ? step(dBar, 0.0) : fillw(dBar, 0.28)) * mask;
  float fCap = (hard > 0.5 ? step(dCap, 0.0) : fillw(dCap, 0.28)) * mask;

  float trailLen = max(0.05, p_trail);
  float behind = clamp(1.0 + dx / trailLen, 0.0, 1.0) * step(dx, 0.0) * step(-trailLen, dx);
  float wakeY = smoothstep(h + 0.05, h - 0.10, ay);
  float wake = (1.0 - hard) * EDGE * 0.44 * behind * behind * wakeY * mask;
  float glowOut = (1.0 - hard) * EDGE * 0.42 * halo(max(dAll, 0.0), 0.14) * mask;

  float cov = clamp(max(fBar, fCap), 0.0, 1.0);
  float alpha = hard > 0.5 ? step(0.5, cov) : clamp(max(cov, max(wake, glowOut)), 0.0, 1.0);

  vec3 barCol = mix(c0, c1, clamp(1.0 - abs(dx) / max(w * 0.6, 0.005), 0.0, 1.0));
  vec3 col = mix(barCol, c2, clamp(fCap - fBar * 0.4, 0.0, 1.0));
  vec3 wakeCol = mix(c2, c0, behind);
  col = mix(wakeCol, col, clamp(cov, 0.0, 1.0));

  float inkScale = max(1.0, 0.20 / max(w, 0.01));
  col = inked(col, dAll * inkScale);
  return vec4(col, alpha);
}`,
});
