// Shape for `impact.lance-shatter`: a side-on jousting lance seen along its length, with a long tapered wooden shaft,
// a flared steel hand guard (vamplate) and a steel point. The same shape draws the whole lance before impact
// (`span: 1`) and the broken rear stub after it (`span < 1`, with a jagged torn end).
import { defineShape } from '../core/define.ts';

export const joustLance = defineShape({
  name: 'joust-lance',
  about:
    'A side-on jousting lance pointing along +x: c0 for the lit wood of the shaft, c1 for its shaded grain and underside, c2 for the flared steel hand guard and point.',
  params: {
    /** Share of the whole lance drawn, measured from the butt: 1 for the intact lance, smaller for a broken stub. */
    span: 1,
    /** Where the steel hand guard sits, as a share of the full lance length from the butt. */
    guardAt: 0.21,
    /** Half-height of the hand guard rim in uv units (clamped inside the quad). */
    guardR: 0.5,
    /** Half-width of the hand guard bell along the shaft in uv.x units. */
    guardW: 0.08,
    /** Strength of the jagged torn teeth across a broken end, 0 for a clean cut. */
    jag: 1,
    /** Strength of the wood grain streaks along the shaft, 0 for plain wood. */
    grain: 0.6,
  },
  glsl: `vec4 lanceOver(vec4 top, vec4 bot) {
  float a = top.a + bot.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  // Shaft runs in uv.x from -0.80 (butt) to -0.80 + 1.64 * span (torn end or point).
  float span = clamp(p_span, 0.06, 1.0);
  float x0 = -0.80;
  float x1 = x0 + 1.64 * span;
  float phi = clamp((uv.x - x0) / max(1.64 * span, 1e-4), 0.0, 1.0);
  float full = phi * span;
  float hb = mix(0.15, 0.065, full);

  // Jagged torn teeth across the broken end, one per row of the shaft.
  float row = floor(uv.y * 12.0 + 6.0);
  float tooth = (hash21(vec2(row, 3.0)) - 0.36) * 0.10 * p_jag;
  float intact = step(0.985, span);
  float xEnd = mix(x1 + tooth, x0 + 1.64 * 0.845, intact);

  // ---- wooden shaft: a long rounded staff that tapers toward the point, with a round butt cap.
  float ds = min(max(abs(uv.y) - hb, max(x0 - uv.x, uv.x - xEnd)), length(vec2(uv.x - x0, uv.y)) - hb);

  // ---- steel point, only on the intact lance.
  float tt = clamp((full - 0.80) / 0.20, 0.0, 1.0);
  float htip = mix(0.088, 0.0, pow(tt, 0.72));
  float xTipL = x0 + 1.64 * 0.80;
  float dtip = max(abs(uv.y) - htip, max(xTipL - uv.x, uv.x - x1));
  float tipMask = intact * step(0.795, full);

  // ---- flared steel hand guard (vamplate) near the butt, flaring toward the point.
  float gOn = step(p_guardAt + 0.035, span);
  float gx = x0 + 1.64 * p_guardAt;
  float gw = max(p_guardW, 0.001);
  float ax = (uv.x - gx) / gw;
  float f = clamp(ax * 0.5 + 0.5, 0.0, 1.0);
  float hbG = mix(0.15, 0.065, p_guardAt);
  float hg = mix(hbG, p_guardR, pow(f, 1.45));
  float dg = max(abs(uv.y) - hg, (abs(ax) - 1.0) * gw);

  // ---- colours, all from the three roles.
  float ys = clamp(uv.y / max(hb, 0.02), -1.0, 1.0);
  vec3 colS = mix(c1, c0, smoothstep(-0.95, 0.65, ys));
  float gb = 0.5 + 0.5 * sin(ys * 7.5 + 0.9 * sin(full * 11.0 + PLAY * 4.0));
  float gl = smoothstep(0.58, 0.90, gb) * p_grain;
  colS = mix(colS, c1, gl * 0.5);
  // Freshly torn wood brightens toward the cut.
  float cut = smoothstep(xEnd - 0.14, xEnd, uv.x) * (1.0 - intact);
  colS = mix(colS, c0, cut * 0.45);

  float yt = clamp(uv.y / max(htip, 0.012), -1.0, 1.0);
  vec3 colT = mix(c2, c0, 0.60 * smoothstep(-0.10, 0.85, yt));
  colT = mix(colT, c1, 0.45 * (1.0 - smoothstep(-0.85, 0.05, yt)));

  float yn = clamp(uv.y / max(hg, 0.02), -1.0, 1.0);
  vec3 colG = mix(c2, c0, 0.55 * smoothstep(0.10, 0.85, yn));
  colG = mix(colG, c1, 0.45 * (1.0 - smoothstep(-0.85, 0.05, yn)));
  float groove = (1.0 - smoothstep(0.015, 0.085, abs(ax - 0.78)));
  colG = mix(colG, c1, groove * 0.45);
  float rim = smoothstep(0.82, 0.97, ax);
  colG = mix(colG, c0, rim * 0.45);

  // Composite the pieces back to front, keeping ink outlines thin on thin parts.
  vec4 oS = vec4(inked(colS, ds * 1.7), fill(ds));
  vec4 oT = vec4(inked(colT, dtip * 2.4), fill(dtip) * tipMask);
  vec4 oG = vec4(inked(colG, dg), fill(dg) * gOn);
  vec4 res = lanceOver(oT, oS);
  res = lanceOver(oG, res);
  return res;
}`,
});
