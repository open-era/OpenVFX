// Shapes for earth.ladder-foot-sandbag-sink: two burlap sandbags compressed by ladder feet, and the ladder legs.
import { defineShape } from '../core/define.ts';

/**
 * One plump burlap sandbag under a ladder foot: the top dips into a flat slot where the foot plate presses,
 * the flanks bulge, folds fan out from the load and tied ear knots sit at each gathered end.
 * c0 = primary burlap, c1 = secondary shadow and folds, c2 = accent crown, stitches and tied ears.
 */
export const sandbagSack = defineShape({
  name: 'sandbag-sack',
  about: 'A plump burlap sandbag whose top dips into a flat slot under a ladder foot, with bulging flanks, folds and tied ears.',
  params: { press: 0.2, dent: 0.12, plate: 0.17, crease: 0.7, seed: 0.5, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = SIZE;
  float W = max(sz.x, 0.01);
  float H = max(sz.y, 0.01);
  float px = max(PIXEL * H, 0.7071 * length(fwidth(uv * sz)));
  float rev = clamp(p_reveal, 0.001, 1.0);
  if (rev * 1.64 * H < 1.1 * px) return vec4(0.0);
  vec2 q = uv * sz;
  vec2 anchor = vec2(0.0, -0.86 * H);
  q = anchor + (q - anchor) / rev;

  float bodyW = 0.78 * W;
  float bottom = -0.86 * H;
  float top0 = 0.78 * H;
  float seed = p_seed;
  float press = clamp(p_press, 0.0, 1.35);

  // Top surface: a flat slot under the foot plate, rising out to two shoulders.
  float flatEnd = p_plate * 1.03;
  float slopeEnd = min(bodyW, flatEnd + 0.34 * W);
  float prof = 1.0 - smoothstep(flatEnd, max(slopeEnd, flatEnd + 0.01), abs(q.x));
  float topY = top0 - p_dent * prof - 0.05 * H * min(press, 1.0) * (1.0 - prof);

  // Body: a soft pillow on the ground with rounded corners, cut by the dented top surface.
  float rad = 0.54 * H;
  vec2 bd = abs(q - vec2(0.0, -0.02 * H)) - vec2(bodyW - rad, 0.84 * H - rad);
  float dBox = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - rad;
  float dBody = max(dBox, q.y - topY);

  // Tied ear knots at the two gathered ends.
  float earY = -0.08 * H + (seed - 0.5) * 0.16 * H;
  vec2 ep = vec2(abs(q.x) - bodyW, (q.y - earY) * 1.4);
  float dEar = length(ep) - 0.078 * W;
  float d = min(dBody, dEar);

  // Burlap shading, lit from the upper left, dark where it sits on the ground.
  float yN = clamp((q.y - bottom) / max(top0 - bottom, 0.001), 0.0, 1.0);
  float xN = clamp(q.x / max(bodyW, 0.001), -1.0, 1.0);
  float lit = clamp(0.58 + 0.36 * yN - 0.18 * xN, 0.0, 1.0);
  vec3 paint = mix(c1 * 0.78, c0, smoothstep(0.04, 0.86, lit));
  float crown = smoothstep(0.52, 0.98, yN) * (0.55 + 0.45 * (1.0 - smoothstep(-0.5, 0.4, xN)));
  paint = mix(paint, mix(c0, c2, 0.65), 0.58 * crown);
  paint = mix(paint, c1 * 0.60, 0.50 * (1.0 - smoothstep(0.0, 0.22, yN)));
  float flank = smoothstep(0.55, 1.0, abs(xN)) * (0.45 + 0.55 * (1.0 - yN));
  paint = mix(paint, c1 * 0.68, 0.50 * flank);

  // The pressed slot: shadowed walls and a lighter floor near the plate.
  float depth = top0 - topY;
  float slot = clamp(depth / max(p_dent, 0.001), 0.0, 1.0);
  float wall = smoothstep(0.02, 0.55, slot) * (1.0 - smoothstep(0.62, 0.98, slot));
  paint = mix(paint, c1 * 0.66, 0.50 * wall);
  paint = mix(paint, mix(c0, c2, 0.40), 0.30 * smoothstep(0.72, 1.0, slot));

  // Folds fanning out from under the foot, deepening with the load.
  vec2 fp = vec2(0.0, top0 - p_dent + 0.12 * H);
  vec2 dr = (q - fp) / vec2(max(bodyW, 0.001), 0.90 * H);
  float ang = atan(dr.y, dr.x);
  float rr = length(dr);
  float wave = sin(ang * 6.0 + seed * 6.2831 + 1.1 * sin(ang * 2.0 + seed * 3.0));
  float foldMask = smoothstep(0.05, 0.28, rr) * (1.0 - smoothstep(0.95, 1.30, rr));
  float foldAmt = p_crease * (0.35 + 0.65 * clamp(p_press, 0.0, 1.0)) * foldMask;
  paint = mix(paint, c1 * 0.55, 0.72 * smoothstep(0.45, 0.90, wave) * foldAmt);
  paint = mix(paint, mix(c0, c2, 0.70), 0.55 * smoothstep(0.45, 0.90, -wave) * foldAmt);

  // Hem seam and stitch row following the dented top.
  float seamY = topY - 0.15 * H;
  float sd = (q.y - seamY) / (0.048 * H);
  float hemFade = 1.0 - smoothstep(0.72, 0.95, abs(xN));
  float seam = exp(-sd * sd) * hemFade;
  paint = mix(paint, c1 * 0.60, 0.55 * seam);
  float st = (q.y - seamY + 0.055 * H) / (0.034 * H);
  float stitch = step(0.40, fract(q.x / (0.11 * W) + seed * 3.0)) * exp(-st * st) * hemFade;
  paint = mix(paint, c2, 0.85 * stitch);

  // Tied ear: a lighter knot with a dark tie band where it joins the sack.
  float isEar = smoothstep(0.0, -0.02 * W, dEar);
  paint = mix(paint, mix(c0, c2, 0.65), 0.60 * isEar);
  float tz = (abs(q.x) - bodyW + 0.012 * W) / (0.022 * W);
  paint = mix(paint, c1 * 0.50, 0.72 * exp(-tz * tz) * isEar);

  // Fine burlap weave only where the theme can resolve it.
  if (EDGE > 0.2) {
    float wv = sin(q.x / W * 42.0 + q.y / H * 22.0) * sin(q.x / W * 29.0 - q.y / H * 16.0);
    paint *= 0.955 + 0.045 * wv;
  }
  return vec4(inked(paint, d), fill(d));
}`,
});

/**
 * A short ladder section: two slightly splayed rails, rungs and the two metal foot cups that press into the sacks.
 * Foot y is measured in the quad's own units from its centre; the shape shrinks toward the foot cups as reveal falls.
 * c0 = rails, c1 = primary highlight on rails and rungs, c2 = accent metal foot plates and sockets.
 */
export const ladderLegs = defineShape({
  name: 'ladder-legs',
  about: 'Two ladder rails with rungs and metal foot plates pressing down, drawn in the quad of a ladder foot section.',
  params: { foot: -0.2, len: 1.4, spacing: 0.9, splay: 0.09, railW: 0.16, plateW: 0.19, plateH: 0.12, seed: 0.5, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sz = SIZE;
  float px = max(PIXEL * max(sz.y, 0.01), 0.7071 * length(fwidth(uv * sz)));
  float rev = clamp(p_reveal, 0.001, 1.0);
  if (rev * max(p_len, 0.01) < 1.1 * px) return vec4(0.0);
  vec2 q = uv * sz;
  vec2 anchor = vec2(0.0, p_foot);
  q = anchor + (q - anchor) / rev;

  float foot = p_foot;
  float top = foot + p_len;
  float rw = max(p_railW, 0.02);
  float rungW = rw * 0.72;
  vec2 P = vec2(abs(q.x), q.y);

  // Rails: tapered slanted capsules standing on the two sacks.
  vec2 A0 = vec2(p_spacing, foot);
  vec2 B0 = vec2(p_spacing + p_splay, top);
  vec2 pa = P - A0;
  vec2 ba = B0 - A0;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  float rwi = rw * (1.0 - 0.14 * h);
  float dRail = length(pa - ba * h) - rwi * 0.5;

  // Three rungs spanning the rails.
  float dRung = 1e3;
  float rungY = 0.0;
  for (int i = 0; i < 3; i++) {
    float fr = i == 0 ? 0.27 : (i == 1 ? 0.55 : 0.83);
    float yr = foot + p_len * fr;
    float xr = p_spacing + p_splay * fr;
    float span = xr - rw * 0.12;
    vec2 c = vec2(max(P.x - span, 0.0), q.y - yr);
    float dr = length(c) - rungW * 0.5;
    if (dr < dRung) { dRung = dr; rungY = yr; }
  }

  // Foot plate and socket collar under each rail.
  float prad = min(p_plateH * 0.42, 0.04);
  vec2 pc = vec2(P.x - p_spacing, q.y - (foot + p_plateH * 0.5));
  vec2 pd = abs(pc) - vec2(max(p_plateW - prad, 0.0), max(p_plateH * 0.5 - prad, 0.0));
  float dPlate = length(max(pd, 0.0)) + min(max(pd.x, pd.y), 0.0) - prad;
  vec2 cc = vec2(P.x - p_spacing, q.y - (foot + p_plateH * 1.08));
  vec2 cd = abs(cc) - vec2(max(rw * 0.70 - prad, 0.0), max(p_plateH * 0.58 - prad, 0.0));
  float dCollar = length(max(cd, 0.0)) + min(max(cd.x, cd.y), 0.0) - prad;
  float dFoot = min(dPlate, dCollar);

  float d = min(min(dRail, dRung), dFoot);

  // Rails in the main role shaded darker at the edges, with a light ridge; darker rungs; bright metal feet.
  float xc = p_spacing + p_splay * h;
  float across = clamp((P.x - xc) / max(rwi * 0.5, 1e-3), -1.0, 1.0);
  float lit = 1.0 - abs(across);
  vec3 railRgb = mix(c0 * 0.80, c0, smoothstep(0.05, 0.85, lit));
  railRgb = mix(railRgb, c1, 0.80 * smoothstep(0.58, 1.0, lit));
  railRgb *= 0.96 + 0.06 * vnoise(vec2(p_seed * 9.0, q.y * 9.0 / max(p_len, 0.1)));

  float ry = clamp((q.y - rungY) / max(rungW * 0.5, 1e-3), -1.0, 1.0);
  vec3 rungRgb = mix(c0 * 0.82, c0, 0.5 + 0.5 * (1.0 - abs(ry)));
  rungRgb = mix(rungRgb, c1, 0.60 * smoothstep(0.50, 1.0, 1.0 - abs(ry)));

  float py = clamp((q.y - (foot + p_plateH * 0.5)) / max(p_plateH * 0.5, 1e-3), -1.0, 1.0);
  vec3 footRgb = mix(c2 * 0.78, c2, smoothstep(-0.9, 0.6, py));
  footRgb = mix(footRgb, mix(c2, c1, 0.50), 0.50 * smoothstep(0.15, 0.95, py));

  vec3 paint = dFoot <= min(dRail, dRung) ? footRgb : (dRung < dRail ? rungRgb : railRgb);
  return vec4(inked(paint, d), fill(d));
}`,
});
