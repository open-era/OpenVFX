import { defineShape } from '../core/define.ts';

// The wrapped parcel: a paper box seen from the front and slightly above.
// The broad front face carries the cross of cords and the bow, and the narrow
// lid face shows the vertical cord running back over the top. Tightening folds
// the waist of both faces inward at the cord lines and leaves the corners proud.
export const parcelBox = defineShape({
  name: 'parcel-box',
  about: 'Paper-wrapped parcel with folded corners, a lid seam and a pinched waist under the cord.',
  params: { squeeze: 0, w: 0.68, bottom: 0.80, top: 0.30, back: 0.78, topW: 0.50, cy: -0.25 },
  glsl: `float parcelSeg(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  float h = clamp(dot(p - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(p - a - v * h);
}
vec4 shape(vec2 uv) {
  float w = p_w;
  float yb = -p_bottom;
  float yt = p_top;
  float ybk = p_back;
  float wt = p_topW;
  float cy = p_cy;
  float sq = p_squeeze;
  float yc = 0.5 * (yb + yt);
  float hf = 0.5 * (yt - yb);

  // Waist pinches where the horizontal and vertical loops pull in.
  float pinchV = exp(-(uv.x * uv.x) / 0.0676);
  float pinchH = exp(-((uv.y - cy) * (uv.y - cy)) / 0.0784);

  // Front face, rounded corners, pinched at both cord lines.
  float px = uv.x * (1.0 + sq * 0.19 * pinchH);
  float py = (uv.y - yc) * (1.0 + sq * 0.11 * pinchV);
  float r = 0.075;
  vec2 fb = abs(vec2(px, py)) - vec2(w - r, hf - r);
  float dF = length(max(fb, 0.0)) + min(max(fb.x, fb.y), 0.0) - r;
  dF /= 1.0 + sq * 0.16;

  // Lid face: a trapezoid whose front edge meets the front face and whose back edge dips at the cord.
  float yFront = yc + hf / (1.0 + sq * 0.11 * pinchV);
  float yBack = ybk - sq * 0.05 * pinchV;
  float eB = yFront - uv.y;
  float eT = uv.y - yBack;
  vec2 s0 = vec2(w, yt);
  vec2 sl = vec2(wt - w, ybk - yt);
  vec2 n = normalize(vec2(sl.y, -sl.x));
  float eS = dot(vec2(abs(uv.x), uv.y) - s0, n);
  float dT = max(max(eB, eT), eS);

  float d = min(dF, dT);
  float topSel = smoothstep(yt - 0.006, yt + 0.006, uv.y);

  // Paper body on the front face: lit from the upper left, shading to the foot.
  float lx = px / w;
  float ly = py / hf;
  float light = clamp(0.52 - 0.42 * lx + 0.22 * ly, 0.0, 1.0);
  vec3 front = mix(c1, c0, 0.30 + 0.70 * light);
  front *= 0.86 + 0.14 * smoothstep(-1.0, 0.4, ly);
  front *= 0.97 + 0.035 * sin(px * 21.0 + py * 15.0 + PLAY * 6.0);

  // Folded paper corners, crisp and accent-toned.
  float fs = (w - abs(px)) + (hf - abs(py));
  float f = 0.22;
  float foldM = 1.0 - smoothstep(f - 0.022, f, fs);
  vec3 foldCol = mix(c1, c2, 0.72 + 0.28 * light);
  front = mix(front, foldCol, foldM);
  front = mix(front, c1, 0.55 * (1.0 - smoothstep(0.0, 0.036, abs(fs - f))) * (1.0 - 0.4 * foldM));

  // Creases squeezed out from the waist and from the top and bottom of the vertical loop.
  vec2 q = vec2(abs(px), py);
  float wr = min(min(parcelSeg(q, vec2(w - 0.08, 0.0), vec2(w - 0.40, hf - 0.06)),
                     parcelSeg(q, vec2(w - 0.08, 0.0), vec2(w - 0.40, 0.06 - hf))),
                 min(parcelSeg(q, vec2(0.06, hf - 0.04), vec2(0.34, hf - 0.22)),
                     parcelSeg(q, vec2(0.06, 0.04 - hf), vec2(0.34, 0.22 - hf))));
  front = mix(front, c1, 0.55 * sq * (1.0 - smoothstep(0.0, 0.040, wr)));
  float stress = sq * pinchH * smoothstep(0.30, 0.62, abs(px));
  front = mix(front, c1, 0.36 * stress);

  // Lid: lighter paper catching the light, with flap seams and a valley under the vertical cord.
  float t = clamp((uv.y - yFront) / max(0.02, yBack - yFront), 0.0, 1.0);
  float topLight = clamp(0.42 + 0.46 * (-uv.x / max(wt, 0.05)) + 0.16 * (1.0 - t), 0.0, 1.0);
  vec3 top = mix(c0, c2, 0.58 - 0.14 * t);
  top *= 0.84 + 0.16 * topLight;
  top = mix(top, c1, 0.24 * t);
  float seam = 1.0 - smoothstep(0.0, 0.034, abs(t - 0.52));
  top = mix(top, c1, 0.48 * seam);
  float valley = sq * exp(-(uv.x * uv.x) / 0.0100);
  top = mix(top, c1, 0.42 * valley);
  float edgeT = smoothstep(wt * 0.78, wt, abs(uv.x));
  top = mix(top, c1, 0.20 * edgeT);

  vec3 col = mix(front, top, topSel);
  col = mix(col, c1, 0.55 * (1.0 - smoothstep(0.0, 0.017, abs(uv.y - yFront))));
  float under = (1.0 - smoothstep(0.0, 0.09, yFront - uv.y)) * step(0.0, yFront - uv.y) * (1.0 - topSel);
  col = mix(col, c1, 0.16 * under);
  return vec4(inked(col, d * 1.7), fill(d));
}`,
});

// A braided cord looped round the parcel. Horizontal: across the front face,
// dipping in a loose sag. Vertical: down the front, over the lid and back.
// The same shader draws both; sag bows the loose loop off the box and the
// caller passes the pinched spans so the cord sinks into the cinched waist.
export const parcelCord = defineShape({
  name: 'parcel-cord',
  about: 'Braided cord looped round the parcel, hanging loose then pulled straight and tight.',
  params: { orient: 0, thick: 0.045, lay: 0.16, sag: 0, cy: -0.25, halfSpan: 0.68, yEnd: -0.80, yTop: 0.30, yBack: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  float thick = max(p_thick, 0.012);
  float lay = max(p_lay, 0.03);
  float sag = p_sag;
  float across = 0.0;
  float along = 0.0;
  float d = 2.0;
  float endShade = 0.0;
  float topLit = 0.0;
  if (p_orient < 0.5) {
    float hs = max(p_halfSpan, 0.05);
    float u = clamp(uv.x / hs, -1.0, 1.0);
    float yc = p_cy - sag * (1.0 - u * u);
    float slope = 2.0 * sag * uv.x / (hs * hs);
    float a = (uv.y - yc) / sqrt(1.0 + slope * slope);
    across = a / thick;
    along = uv.x;
    float qx = max(abs(uv.x) - hs, 0.0);
    d = length(vec2(qx, a)) - thick;
    endShade = smoothstep(hs - thick * 1.7, hs, abs(uv.x));
  } else {
    float ye = p_yEnd;
    float yt = p_yTop;
    float ybk = p_yBack;
    float span = max(0.05, ybk - ye);
    float t = clamp((uv.y - ye) / span, 0.0, 1.0);
    float xc = sag * 1.4 * sin(3.14159265 * t);
    float slope = sag * 1.4 * 3.14159265 * cos(3.14159265 * t) / span;
    float a = (uv.x - xc) / sqrt(1.0 + slope * slope);
    across = -a / thick;
    along = uv.y < yt ? uv.y : yt + (uv.y - yt) * 0.55;
    float qy = max(max(ye - uv.y, uv.y - ybk), 0.0);
    d = length(vec2(qy, a)) - thick;
    endShade = clamp((1.0 - smoothstep(ye, ye + thick * 2.2, uv.y)) + smoothstep(ybk - thick * 2.2, ybk, uv.y), 0.0, 1.0);
    topLit = smoothstep(yt - 0.02, yt + 0.02, uv.y);
  }
  float ac = clamp(across, -1.0, 1.0);
  float light = smoothstep(-0.92, 0.38, ac);
  float tw = 6.2831853 * (along / lay - 0.42 * ac + PLAY);
  float ridge = 0.5 + 0.5 * cos(tw);
  vec3 rope = mix(c1, c0, 0.24 + 0.76 * light);
  rope = mix(rope, c2, 0.42 * light * ridge * ridge);
  rope *= 0.66 + 0.34 * smoothstep(0.0, 0.42, ridge);
  rope *= 1.0 - 0.40 * smoothstep(0.58, 1.0, abs(ac));
  rope = mix(rope, c1, 0.50 * endShade);
  rope *= 1.0 - 0.20 * endShade;
  rope = mix(rope, c2, 0.12 * topLit * light);
  float inkS = max(1.5, 0.17 / thick);
  return vec4(inked(rope, d * inkS), fillw(d, max(thick * 2.0, 0.025)));
}`,
});

// The bow tied over the crossing of the two cords: two ribbon loops, two
// hanging ends and the knot cinching them. Loose it droops and hangs long;
// pulled tight the loops lift, shorten and the knot narrows.
export const parcelBow = defineShape({
  name: 'parcel-bow',
  about: 'Two ribbon loops and two hanging ends knotted over the crossing of the cords.',
  params: { band: 0.055, earLen: 0.32, earWid: 0.20, earOut: 0.38, tilt: 0.18, tailLen: 0.36, tailOut: 0.34, knotW: 0.15, knotH: 0.13 },
  glsl: `float parcelTailBand(vec2 p, vec2 a, vec2 b, float w0, float w1, out float acr, out float prog) {
  vec2 v = b - a;
  float l2 = max(dot(v, v), 1e-5);
  float t = clamp(dot(p - a, v) / l2, 0.0, 1.0);
  vec2 dv = p - (a + v * t);
  float w = mix(w0, w1, t);
  acr = dot(dv, normalize(vec2(-v.y, v.x))) / max(w, 1e-4);
  prog = t;
  return length(dv) - w;
}
vec4 shape(vec2 uv) {
  float band = max(p_band, 0.012);
  float ax = abs(uv.x);
  float y = uv.y;

  // Two ribbon loops, mirrored at the knot.
  vec2 q = vec2(ax - p_earOut, y - 0.06);
  float ct = cos(p_tilt);
  float st = sin(p_tilt);
  vec2 qr = vec2(ct * q.x + st * q.y, -st * q.x + ct * q.y);
  float rx = max(p_earLen, 0.05);
  float ry = max(p_earWid, 0.04);
  float rEl = length(qr / vec2(rx, ry));
  float g = length(vec2(qr.x / (rx * rx), qr.y / (ry * ry))) / max(rEl, 1e-4);
  float dEll = (rEl - 1.0) / max(g, 1e-4);
  float taperE = smoothstep(0.08, 0.30, ax);
  float bandE = band * (0.50 + 0.50 * taperE);
  float dEar = abs(dEll) - bandE;
  float acE = dEll / max(bandE, 1e-4);
  float sideE = smoothstep(-0.85, 0.55, -acE);
  vec3 colEar = mix(c1, c0, 0.28 + 0.72 * sideE);
  colEar = mix(colEar, c2, 0.46 * sideE * (1.0 - smoothstep(0.0, 0.62, abs(acE + 0.18))));
  colEar *= 1.0 - 0.36 * smoothstep(0.55, 1.0, abs(acE));
  colEar = mix(colEar, c1, 0.35 * (1.0 - taperE));

  // Two hanging ends.
  vec2 p0 = vec2(p_knotW * 0.30, -p_knotH * 0.55);
  vec2 p2 = vec2(p_tailOut, -p_tailLen);
  vec2 p1 = vec2(p_tailOut * 0.36, -p_tailLen * 0.40);
  float ac1 = 0.0;
  float pr1 = 0.0;
  float ac2 = 0.0;
  float pr2 = 0.0;
  float dS1 = parcelTailBand(vec2(ax, y), p0, p1, band * 1.05, band * 0.86, ac1, pr1);
  float dS2 = parcelTailBand(vec2(ax, y), p1, p2, band * 0.86, band * 0.44, ac2, pr2);
  float dTail = min(dS1, dS2);
  float acT = dS1 < dS2 ? ac1 : ac2;
  float prT = dS1 < dS2 ? pr1 : pr2;
  float sideT = smoothstep(-0.85, 0.55, acT);
  vec3 colTail = mix(c1, c0, 0.28 + 0.72 * sideT);
  colTail = mix(colTail, c2, 0.42 * sideT * (1.0 - smoothstep(0.0, 0.55, abs(acT + 0.2))));
  colTail *= 1.0 - 0.34 * smoothstep(0.55, 1.0, abs(acT));
  colTail = mix(colTail, c1, 0.30 * smoothstep(0.55, 1.0, prT));

  // The knot cinching the two cords together.
  float kr = min(p_knotH * 0.72, 0.07);
  vec2 kb = abs(uv) - vec2(max(p_knotW, kr + 0.01) - kr, max(p_knotH, kr + 0.01) - kr);
  float dK = length(max(kb, 0.0)) + min(max(kb.x, kb.y), 0.0) - kr;
  float lk = clamp(0.55 - 0.35 * uv.x / max(p_knotW, 0.01) + 0.38 * uv.y / max(p_knotH, 0.01), 0.0, 1.0);
  vec3 colK = mix(c1, c0, 0.28 + 0.72 * lk);
  colK = mix(colK, c2, 0.36 * (1.0 - smoothstep(0.0, 0.14, length(uv - vec2(-p_knotW * 0.38, p_knotH * 0.40)))));
  colK *= 1.0 - 0.24 * (1.0 - smoothstep(0.0, 0.045, abs(uv.x)));
  colK = mix(colK, c1, 0.32 * (1.0 - smoothstep(0.0, 0.045, abs(abs(uv.x) - p_knotW * 0.55))));

  float d = dK;
  vec3 col = colK;
  if (dEar < d) { d = dEar; col = colEar; }
  if (dTail < d) { d = dTail; col = colTail; }
  float inkS = max(1.5, 0.17 / band);
  return vec4(inked(col, d * inkS), fillw(d, max(band * 2.0, 0.02)));
}`,
});
