import { defineShape } from '../core/index.ts';

// One quad draws the whole cockpit task list panel. `part` selects which layer of the panel it paints, so every
// piece shares the same seeded layout, timing and per-row dim-out but keeps its own theme colour roles.
export const cockpitTaskList = defineShape({
  name: 'cockpit-task-list',
  about: 'A cockpit task list panel: chamfered frame, header with status pips, checkbox rows, ticks and a dimming cascade.',
  params: {
    part: 0, hw: 2.4, hh: 2.4, pw: 4.4, rh: 0.44, gap: 0.24, rows: 5, bar: 0.8,
    stag: 0.02, dim: 0.03, t0: 0.03, tick: 0.02, dimOff: 0.03, sweep: 0.03, calm: 0,
  },
  glsl: `
float ctlSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0));
}
float ctlBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
// Coverage in design units. Flat styles take crisp stepped edges and shrink geometry instead of fading alpha.
float ctlFill(float d) {
  if (PIXEL > 0.0) return step(d, 0.0);
  float w = max(fwidth(d) * 0.75 + 0.0006, 0.002 + EDGE * 0.010);
  return 1.0 - smoothstep(-w, 0.0, d);
}
float ctlLine(float dist, float halfW) {
  if (PIXEL > 0.0) {
    float px = PIXEL * p_hh;
    return step(dist, max(halfW, 0.62 * px));
  }
  float w = max(fwidth(dist) * 0.75 + 0.0006, 0.002 + EDGE * 0.010);
  return 1.0 - smoothstep(-w, 0.0, dist - halfW);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_hw, p_hh);
  float isFlat = step(EDGE, 0.2);
  float t = U;
  float calm = p_calm;
  float rh = max(p_rh, 0.05);
  float gap = max(p_gap, 0.0);
  float rows = max(p_rows, 1.0);
  float pw = p_pw;
  float headerH = 0.52;
  float pad = 0.24;
  float headerGap = 0.14;
  float listH = rows * rh + (rows - 1.0) * gap;
  float H = headerH + headerGap + listH + 2.0 * pad;
  float listTop = 0.5 * H - pad - headerH - headerGap;
  float xL = -0.5 * pw;
  float xR = 0.5 * pw;
  float headerY = 0.5 * H - pad - 0.5 * headerH;
  float dividerY = 0.5 * H - pad - headerH - 0.5 * headerGap;
  float boxHalf = rh * 0.30;
  float boxCx = xL + pad + boxHalf;
  float barX0 = boxCx + boxHalf + 0.22;
  float barMaxEnd = xR - pad - 0.66;
  float barAvail = max(barMaxEnd - barX0, 0.1);
  float appear = smoothstep(0.0, 0.04, t);
  float tickDur = max(p_tick, 0.004);
  float dimDur = max(p_dim, 0.01);
  float stag = p_stag;
  float lastTick = p_t0 + (rows - 1.0) * stag;
  float prog = clamp((t - p_t0) / max(lastTick - p_t0, 0.001), 0.0, 1.0);
  float best = 0.0;
  vec3 col = c0;

  if (p_part < 0.5) {
    // Chamfered outer frame, edge telemetry ticks, header divider and accent corner bars.
    vec2 q = abs(p);
    float oW = 0.5 * pw + 0.10;
    float oH = 0.5 * H + 0.10;
    float ch = min(0.26, min(oW, oH) * 0.4);
    float dOut = max(max(q.x - oW, q.y - oH), (q.x + q.y - (oW + oH - ch)) * 0.70710678);
    float wf = 0.045 * (0.25 + 0.75 * appear);
    float aFrame = ctlLine(abs(dOut), wf);
    float sp = 0.48;
    float cx = floor(p.x / sp + 0.5) * sp;
    float tx = p.x - cx;
    float ty = abs(p.y) - (oH - 0.135);
    float dTick = max(ctlBox(vec2(tx, ty), vec2(0.02, 0.055)), abs(p.x) - (oW - ch - 0.22));
    float cyc = floor(p.y / sp + 0.5) * sp;
    float tyy = p.y - cyc;
    float txx = abs(p.x) - (oW - 0.135);
    float dSide = max(ctlBox(vec2(tyy, txx), vec2(0.055, 0.02)), abs(p.y) - (oH - ch - 0.16));
    float aTick = max(ctlFill(dTick), ctlFill(dSide)) * smoothstep(0.03, 0.09, t);
    float dx = p.x - 0.5 * (xL + xR);
    float dDiv = max(abs(p.y - dividerY) - 0.018, abs(dx) - (0.5 * pw - pad));
    float aDiv = ctlFill(dDiv) * smoothstep(0.03, 0.09, t);
    if (aFrame > best) { best = aFrame; col = c0; }
    if (aDiv > best) { best = aDiv; col = c0; }
    if (aTick > best) { best = aTick; col = c2; }
    float dSeg = ctlSeg(q, vec2(oW - ch, oH), vec2(oW, oH - ch));
    float aSeg = ctlLine(dSeg, 0.072 * appear);
    col = mix(col, c1, aSeg);
    best = max(best, aSeg);
  } else if (p_part < 1.5) {
    // Header: seeded title and subtitle bars, four pulsing status pips, progress cursor on the divider.
    float th = hash21(vec2(2.3, PLAY * 37.0 + 0.5));
    float titleLen = (0.85 + 0.45 * th) * appear;
    float tx0 = xL + pad;
    float dTitle = ctlBox(vec2(p.x - (tx0 + 0.5 * titleLen), p.y - (headerY + 0.085)), vec2(0.5 * titleLen, 0.08));
    float aTitle = ctlFill(dTitle);
    if (aTitle > best) { best = aTitle; col = c0; }
    float subLen = 0.62 * titleLen;
    float dSub = ctlBox(vec2(p.x - (tx0 + 0.5 * subLen), p.y - (headerY - 0.095)), vec2(0.5 * subLen, 0.034));
    float aSub = ctlFill(dSub);
    if (aSub > best) { best = aSub; col = c0; }
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      float pxk = xR - pad - 0.08 - fk * 0.215;
      float pk = calm > 0.5 ? 0.86 : 0.68 + 0.32 * sin(t * 30.0 - fk * 1.1);
      float dP = ctlBox(vec2(p.x - pxk, p.y - headerY), vec2(0.06, 0.06) * pk * appear);
      float aP = ctlFill(dP);
      if (aP > best) { best = aP; col = c1; }
    }
    float cxr = mix(xL + pad + 0.14, xR - pad - 0.14, calm > 0.5 ? 0.5 : prog);
    float dCur = ctlBox(vec2(p.x - cxr, p.y - dividerY), vec2(0.16, 0.05));
    float aCur = ctlFill(dCur) * smoothstep(0.05, 0.11, t);
    if (aCur > best) { best = aCur; col = c2; }
  } else if (p_part < 2.5) {
    // Task label bars and a status chip on each row, seeded in length.
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < rows - 0.5) {
        float yc = listTop - 0.5 * rh - fi * (rh + gap);
        float tickT = p_t0 + fi * stag;
        float dimP = clamp((t - (tickT + p_dimOff)) / dimDur, 0.0, 1.0);
        float dimFade = 1.0 - smoothstep(0.0, 1.0, dimP);
        float softA = mix(dimFade, 1.0, isFlat);
        float fold = mix(1.0, dimFade, isFlat);
        float rev = smoothstep(0.0, 0.045, t - fi * 0.004);
        float hsh = hash21(vec2(fi * 5.13 + 0.7, PLAY * 43.0 + 1.3));
        float barLen = barAvail * p_bar * (0.56 + 0.40 * hsh);
        float len = barLen * rev * fold;
        float thick = rh * 0.32 * mix(0.88 + 0.12 * dimFade, 1.0, isFlat) * fold;
        float aBar = 0.0;
        if (len > 0.004 && thick > 0.002) {
          float bcx = barX0 + 0.5 * len;
          float d = ctlBox(vec2(p.x - bcx, p.y - (yc + rh * 0.02)), vec2(0.5 * len, 0.5 * thick));
          aBar = ctlFill(d) * softA;
        }
        if (aBar > best) { best = aBar; col = c0; }
        float chipLen = 0.42 * rev * fold;
        float chipT = rh * 0.15 * fold;
        float aChip = 0.0;
        if (chipLen > 0.004 && chipT > 0.002) {
          float ccx = xR - pad - 0.5 * chipLen;
          float dChip = ctlBox(vec2(p.x - ccx, p.y - yc), vec2(0.5 * chipLen, 0.5 * chipT));
          aChip = ctlFill(dChip) * softA;
        }
        if (aChip > best) { best = aChip; col = c1; }
      }
    }
  } else if (p_part < 3.5) {
    // Checkbox outlines with a core flash that fills the box as each task ticks off.
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < rows - 0.5) {
        float yc = listTop - 0.5 * rh - fi * (rh + gap);
        float tickT = p_t0 + fi * stag;
        float dimP = clamp((t - (tickT + p_dimOff)) / dimDur, 0.0, 1.0);
        float dimFade = 1.0 - smoothstep(0.0, 1.0, dimP);
        float softA = mix(dimFade, 1.0, isFlat);
        float fold = mix(1.0, dimFade, isFlat);
        float rev = smoothstep(0.0, 0.045, t - fi * 0.004);
        float hs = boxHalf * fold * rev;
        vec2 c = vec2(p.x - boxCx, p.y - yc);
        float sd = ctlBox(c, vec2(hs));
        float aOut = ctlLine(abs(sd), 0.038 * fold * max(rev, 0.05)) * softA;
        if (aOut > best) { best = aOut; col = c0; }
        float tp = clamp((t - tickT) / tickDur, 0.0, 1.0);
        float env = sin(3.14159265 * tp);
        float inner = (hs - 0.055 * rh / 0.44) * env;
        if (inner > 0.004 && tp > 0.0 && tp < 1.0) {
          float aIn = ctlFill(ctlBox(c, vec2(inner))) * mix(env, 1.0, isFlat) * softA;
          if (aIn > best) { best = aIn; col = c2; }
        }
      }
    }
  } else {
    // Check marks that draw in, and an accent-to-core underline sweeping across each row as it ticks off.
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      if (fi < rows - 0.5) {
        float yc = listTop - 0.5 * rh - fi * (rh + gap);
        float tickT = p_t0 + fi * stag;
        float dimP = clamp((t - (tickT + p_dimOff)) / dimDur, 0.0, 1.0);
        float dimFade = 1.0 - smoothstep(0.0, 1.0, dimP);
        float softA = mix(dimFade, 1.0, isFlat);
        float fold = mix(1.0, dimFade, isFlat);
        float rev = smoothstep(0.0, 0.045, t - fi * 0.004);
        float tp = clamp((t - tickT) / tickDur, 0.0, 1.0);
        if (tp > 0.0 && fold > 0.001) {
          float s = boxHalf * rev * fold;
          vec2 q = p - vec2(boxCx, yc);
          vec2 p0 = vec2(-0.62, 0.08) * s;
          vec2 p1 = vec2(-0.12, -0.46) * s;
          vec2 p2 = vec2(0.72, 0.60) * s;
          float pa = clamp(tp / 0.38, 0.0, 1.0);
          float pb = clamp((tp - 0.38) / 0.62, 0.0, 1.0);
          float d1 = ctlSeg(q, p0, mix(p0, p1, pa));
          float d2 = ctlSeg(q, p1, mix(p1, p2, pb));
          float dTick = pb > 0.0 ? min(d1, d2) : d1;
          float aT = ctlLine(dTick, 0.052 * rh / 0.44 * fold) * softA;
          if (aT > best) { best = aT; col = c0; }
        }
        if (calm < 0.5) {
          float sweepDur = max(p_sweep, 0.004);
          float sp = clamp((t - tickT) / sweepDur, 0.0, 1.0);
          if (sp > 0.0 && sp < 1.0) {
            float grow = smoothstep(0.0, 0.5, sp);
            float shrink = 1.0 - smoothstep(0.5, 1.0, sp);
            float hsh = hash21(vec2(fi * 5.13 + 0.7, PLAY * 43.0 + 1.3));
            float barLen = barAvail * p_bar * (0.56 + 0.40 * hsh);
            float len = barLen * grow;
            float ht = rh * 0.095 * shrink;
            float aSw = 0.0;
            vec3 swc = c1;
            if (len > 0.004 && ht > 0.002) {
              float bcx = barX0 + 0.5 * len;
              float dSw = ctlBox(vec2(p.x - bcx, p.y - (yc - rh * 0.30)), vec2(0.5 * len, 0.5 * ht));
              aSw = ctlFill(dSw) * mix(shrink, 1.0, isFlat);
              float g = clamp((p.x - barX0) / max(len, 0.001), 0.0, 1.0);
              swc = mix(c1, c0, g);
            }
            if (aSw > best) { best = aSw; col = swc; }
          }
        }
      }
    }
  }
  if (best < 0.002) return vec4(0.0);
  return vec4(col, best);
}
`,
});
