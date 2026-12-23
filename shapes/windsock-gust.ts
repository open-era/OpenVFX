// The windsock of ambient.windsock-gust: a tapered cloth sleeve whose cloth hangs from a fixed mouth rim on the mast,
// and the mast it hangs from. Both are drawn in the quad's own plane. The sleeve's quad is fixed around the pivot, so
// its swing (lift), belly (open), length (len) and ripple (amp) are all inputs the effect can drive, and a release
// curve can droop and empty it.
import { defineShape } from '../core/define.ts';

export const windsockSleeve = defineShape({
  name: 'windsock-sleeve',
  about:
    'A tapered windsock sleeve on a fixed mouth rim: c0 the first cloth band, c1 the alternating band and lit rim, c2 ' +
    'the shaded underside and the dark hollow of the open ends. hw puts the quad half-width in quad-height units; px ' +
    'and py place the pivot in quad uv; len, thick, bow and amp are the sleeve length, mouth radius, middle droop and ' +
    'flutter wave in quad-height units; lift raises it from hanging down to streaming level, open fills it, slack ' +
    'crumples it, ly tilts the light across it.',
  params: {
    /** Quad half-width in quad-height units (the quad is 2 high in uv). */
    hw: 1,
    /** Pivot of the sock in quad uv. */
    px: -0.6,
    py: 0.2,
    /** Sleeve length from the mouth rim to the tail, in quad-height units. */
    len: 1.5,
    /** Radius of the rigid mouth rim, in quad-height units. */
    thick: 0.34,
    /** Tail radius as a share of the mouth radius. */
    taper: 0.5,
    /** How full the wind has made the sleeve: 0 hangs thin and crumpled, 1 is taut and swollen. */
    open: 1,
    /** How far the sleeve is lifted: 0 hangs straight down, 1 streams level, above 1 lifts past level. */
    lift: 1,
    /** Downward droop of the sleeve's middle, in quad-height units. */
    bow: 0.1,
    /** Amplitude of the flutter wave at the tail, in quad-height units. */
    amp: 0.14,
    /** Flutter phase in turns; a whole number per loop keeps it seamless. */
    phase: 0,
    /** Undulations along the sleeve. */
    freq: 2,
    /** Alternating cloth bands along the sleeve. */
    stripes: 5,
    /** Crumple creases while the sleeve is limp, 0 to 1. */
    slack: 0,
    /** Light's component across the sleeve, -1 to 1; negative lights the local lower side. */
    ly: 0.7,
  },
  glsl: `vec4 over4(vec4 b, vec4 t) {
  float a = t.a + b.a * (1.0 - t.a);
  vec3 rgb = (t.rgb * t.a + b.rgb * b.a * (1.0 - t.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  float X = uv.x * p_hw;
  float Y = uv.y;
  float L = max(p_len, 1e-3);
  float rM = max(p_thick, 1e-3);
  float lift = p_lift;
  float ang = -1.40 * (1.0 - lift);
  float ca = cos(ang);
  float sa = sin(ang);
  float flatT = 1.0 - smoothstep(0.15, 0.25, EDGE);

  // The sleeve starts at the pivot, or at the bottom of the rigid rim while it hangs limp.
  float ox = p_px;
  float oy = p_py - 0.82 * rM * (1.0 - clamp(lift, 0.0, 1.0));
  vec2 d = vec2(X - ox, Y - oy);
  float a = d.x * ca + d.y * sa;
  float b = -d.x * sa + d.y * ca;
  float s = clamp(a / L, 0.0, 1.0);

  // Bent, rippling centreline in the sleeve's own frame (b is across it).
  float w1 = 6.2831853 * (p_freq * s - p_phase);
  float w2 = 6.2831853 * (1.7 * p_freq * s - 1.4 * p_phase + 0.3);
  float wave = sin(w1) + 0.4 * sin(w2);
  float yc = -p_bow * sin(3.14159265 * s) + p_amp * s * wave;
  float ysd = -p_bow * 3.14159265 * cos(3.14159265 * s)
    + p_amp * (wave + s * 6.2831853 * p_freq * (cos(w1) + 0.68 * cos(w2)));
  float slope = ysd / L;

  float full = clamp(p_open, 0.0, 1.0);
  float rTail = rM * p_taper * (0.42 + 0.58 * full);
  float r = mix(rM, rTail, s);
  r *= 1.0 + 0.11 * full * sin(3.14159265 * s);
  r *= 1.0 + 0.03 * full * sin(6.2831853 * (2.0 * p_freq * s - 2.0 * p_phase));
  float rEnd = max(rTail * (1.0 + 0.03 * full * sin(6.2831853 * (2.0 * p_freq - 2.0 * p_phase))), 1e-3);

  // Body silhouette: perpendicular distance from the bent centreline, cut flat at both ends.
  float dperp = abs(b - yc) / sqrt(1.0 + slope * slope);
  float dSide = dperp - r;
  float dB = max(dSide, abs(a - 0.5 * L) - 0.5 * L);

  // Across-sleeve shading: a cylinder lit from above-left, flat themes cut into bands. The bands keep their own
  // hues: the lower side shades toward c2 and only the top edge brightens, so alternating bands never wash together.
  float n = clamp((b - yc) / max(r, 1e-3), -1.0, 1.0);
  float l = clamp(0.5 + 0.5 * (n * p_ly * 0.95 + 0.38 * sqrt(max(0.0, 1.0 - n * n))), 0.0, 1.0);
  l = mix(l, floor(l * 4.0 + 0.5) / 4.0, flatT * 0.85);

  // Alternating cloth bands along the sleeve.
  float nb = max(1.0, floor(p_stripes + 0.5));
  float band = floor(s * nb);
  float odd = step(0.5, fract(band * 0.5));
  vec3 cloth = mix(c0, c1, odd);
  vec3 col = mix(cloth, c2, (1.0 - smoothstep(0.08, 0.52, l)) * 0.78);
  col *= 1.0 + 0.3 * smoothstep(0.8, 0.99, l);

  // Creases while limp: lengthwise folds wandering round the tube, and rings where it crumples.
  float sl = clamp(p_slack, 0.0, 1.0) * (1.0 - 0.85 * full);
  float fold = sin(6.2831853 * (2.2 * n + 0.55 * s + p_phase * 0.5));
  col = mix(col, c2, smoothstep(0.6, 0.95, fold) * 0.42 * sl);
  float ring = sin(6.2831853 * (2.0 * p_freq * s - 2.0 * p_phase + 0.2));
  col = mix(col, c2, smoothstep(0.66, 0.97, ring) * 0.22 * sl);

  vec4 outC = vec4(inked(col, dSide), fill(dB) * step(0.004, L));

  // Rigid mouth rim: a vertical ellipse fixed on the pivot, with the dark hollow inside it.
  float ax = 0.42 * rM;
  vec2 q = vec2((X - p_px) / ax, (Y - p_py) / rM);
  float re = length(q);
  float dE = (re - 1.0) * rM;
  float rimW = max(0.22 * rM, 0.6 * PIXEL);
  float rim = stroke(dE, rimW);
  float hollow = fill(dE);
  float rimShade = clamp(0.56 - 0.5 * q.y, 0.0, 1.0);
  rimShade = mix(rimShade, floor(rimShade * 4.0 + 0.5) / 4.0, flatT * 0.85);
  vec3 rimC = mix(mix(c2, c0, smoothstep(0.12, 0.6, rimShade)), c1, smoothstep(0.66, 0.98, rimShade) * 0.8);
  float inShade = clamp(0.45 - 0.4 * q.y, 0.0, 1.0);
  vec3 hollowC = mix(c2, mix(c2, c0, 0.34), inShade);
  vec4 mouthC = vec4(mix(hollowC, rimC, clamp(rim / max(max(rim, hollow), 1e-4), 0.0, 1.0)), max(rim, hollow));
  outC = over4(outC, mouthC);

  // Open tail: a smaller ellipse closing the far end, its hollow facing downwind.
  float w1e = 6.2831853 * (p_freq - p_phase);
  float w2e = 6.2831853 * (1.7 * p_freq - 1.4 * p_phase + 0.3);
  float ycEnd = p_amp * (sin(w1e) + 0.4 * sin(w2e));
  vec2 qt = vec2((a - L) / (0.45 * rEnd), (b - ycEnd) / rEnd);
  float ret = length(qt);
  float dT = (ret - 1.0) * rEnd;
  float tailRim = stroke(dT, max(0.16 * rEnd, 0.6 * PIXEL));
  float tailHollow = fill(dT);
  float tShade = clamp(0.5 - 0.42 * qt.y, 0.0, 1.0);
  tShade = mix(tShade, floor(tShade * 4.0 + 0.5) / 4.0, flatT * 0.85);
  vec3 tailRimC = mix(mix(c2, c0, smoothstep(0.15, 0.65, tShade)), c1, smoothstep(0.68, 0.98, tShade) * 0.75);
  vec3 tailHollowC = mix(c2, mix(c2, c0, 0.22), clamp(0.42 - 0.38 * qt.y, 0.0, 1.0));
  vec4 tailC = vec4(mix(tailHollowC, tailRimC, clamp(tailRim / max(max(tailRim, tailHollow), 1e-4), 0.0, 1.0)), max(tailRim, tailHollow));
  outC = over4(outC, tailC);

  return outC;
}`,
});

export const windsockMast = defineShape({
  name: 'windsock-mast',
  about:
    'The mast and its foot plate: c0 the post, c1 its lit edge, c2 the shaded side, plate and halyard line. hw puts ' +
    'the quad half-width in quad-height units; top and bot are the pivot and the ground in quad uv, len retracts the ' +
    'mast (1 is full height), thick, baseW and baseH size the post and its foot, and drop, collarW and collarH place ' +
    'the collar under the pivot and the halyard beside it.',
  params: {
    hw: 0.25,
    top: 0.85,
    bot: -0.95,
    len: 1,
    thick: 0.06,
    baseW: 0.26,
    baseH: 0.07,
    drop: 0.2,
    collarW: 0.14,
    collarH: 0.055,
  },
  glsl: `vec4 over4(vec4 b, vec4 t) {
  float a = t.a + b.a * (1.0 - t.a);
  vec3 rgb = (t.rgb * t.a + b.rgb * b.a * (1.0 - t.a)) / max(a, 1e-4);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  float X = uv.x * p_hw;
  float Y = uv.y;
  float l = clamp(p_len, 0.0, 1.0);
  float bot = p_bot;
  float yTop = bot + (p_top - bot) * l;
  float span = max(yTop - bot, 1e-4);
  float t = clamp((Y - bot) / span, 0.0, 1.0);
  float quant = 1.0 - smoothstep(0.15, 0.25, EDGE);

  // The post, thicker at the foot and tapering up to the pivot.
  float wS = p_thick * (1.14 - 0.34 * t);
  float dS = max(max(abs(X) - wS, bot - Y), Y - yTop);
  float ns = clamp(X / max(wS, 1e-3), -1.0, 1.0);
  float ls = clamp(0.5 + 0.5 * (ns * -0.42 + 0.68 * sqrt(max(0.0, 1.0 - ns * ns))), 0.0, 1.0);
  ls = mix(ls, floor(ls * 4.0 + 0.5) / 4.0, quant * 0.85);
  vec3 postC = mix(c2, c0, smoothstep(0.08, 0.45, ls));
  postC = mix(postC, c1, smoothstep(0.82, 1.0, ls) * 0.7);
  vec4 outC = vec4(inked(postC, dS), fill(dS) * step(0.01, l) * step(0.008, span));

  // The foot plate: a squat tapered block at the ground, shrinking as the mast retracts.
  float bw = p_baseW * l;
  float bh = max(p_baseH * l, 1e-3);
  float bt = clamp((Y - bot) / bh, 0.0, 1.0);
  float wb = bw * (1.0 - 0.26 * bt);
  float dBase = max(max(abs(X) - wb, bot - Y), Y - (bot + bh));
  float lb = clamp(0.35 + 0.55 * bt - 0.22 * ns, 0.0, 1.0);
  lb = mix(lb, floor(lb * 3.0 + 0.5) / 3.0, quant * 0.85);
  vec3 baseC = mix(c2, c0, smoothstep(0.1, 0.55, lb));
  baseC = mix(baseC, c1, smoothstep(0.76, 1.0, lb) * 0.7);
  outC = over4(outC, vec4(inked(baseC, dBase), fill(dBase) * step(0.01, l)));

  // The halyard line, a thin cord running beside the post down to a cleat above the plate.
  float cordX = p_thick * (1.14 - 0.34 * t) + p_thick * 0.34;
  float cordW = max(p_thick * 0.12, 0.002);
  float cordY0 = bot + bh * 1.5;
  float cordY1 = yTop - p_drop - p_collarH;
  float dCord = max(abs(X - cordX) - cordW, max(cordY0 - Y, Y - cordY1));
  vec3 cordC = mix(c2, c0, 0.25);
  outC = over4(outC, vec4(cordC, fill(dCord) * step(0.01, l)));

  // The collar the sock's mouth pin hangs from, just under the pivot.
  float cy = yTop - p_drop;
  float cw = p_collarW * (0.35 + 0.65 * l);
  float ch = p_collarH * (0.4 + 0.6 * l);
  float dCol = max(abs(X) - cw, abs(Y - cy) - ch);
  float nc = clamp(X / max(cw, 1e-3), -1.0, 1.0);
  float lc = clamp(0.5 + 0.5 * (nc * -0.42 + 0.68 * sqrt(max(0.0, 1.0 - nc * nc))), 0.0, 1.0);
  lc = mix(lc, floor(lc * 3.0 + 0.5) / 3.0, quant * 0.85);
  vec3 colC = mix(c2, c0, smoothstep(0.12, 0.55, lc));
  colC = mix(colC, c1, smoothstep(0.7, 1.0, lc) * 0.85);
  outC = over4(outC, vec4(inked(colC, dCol), fill(dCol) * step(0.01, l)));

  return outC;
}`,
});
