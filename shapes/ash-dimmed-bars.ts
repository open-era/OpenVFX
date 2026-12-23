// A row of glowing light bars smothered by falling ash, the pale ash coat that creeps down them, and the pools of
// light they spill on the floor: the shapes of ambient.ash-dimmed-bars. One quad spans the whole row, so a single
// shape layer draws every bar, its plinth and the ragged coat with a hot ember line at its front.
import { defineShape } from '../core/define.ts';

/** Signed distance to a rounded box of half-size b and corner radius r. */
const SD_BOX = `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/** Per-bar ash progress, ragged front height and distance helpers, shared by the lit bars and their ash coat. */
const BARS_CLOCK = `float barX(float i) {
  return (i - 0.5 * (p_count - 1.0)) * p_spacing;
}
float barXAt(float i) {
  return barX(clamp(i, 0.0, max(p_count - 1.0, 0.0)));
}
float barProgress(float i) {
  float ic = clamp(i, 0.0, max(p_count - 1.0, 0.0));
  float oi = p_count > 1.5 ? ic / (p_count - 1.0) : 0.0;
  float span = max(1.0 - p_stagger, 0.001);
  return clamp((p_sweep - oi * p_stagger) / span, 0.0, 1.0) * p_coat;
}
float ashFront(float i, vec2 p, float fy) {
  float ci = barProgress(i);
  float grow = smoothstep(0.0, 0.10, ci) * (1.0 - 0.65 * smoothstep(0.88, 1.0, ci));
  float rag = ((fbm(vec2(p.x * 3.6 + i * 2.7 + PLAY * 13.0, fy * 1.7 + i * 0.3)) - 0.5) * 0.34
    + (vnoise(vec2(p.x * 11.0 + i * 5.1, fy * 3.2 + PLAY * 7.0)) - 0.5) * 0.18) * grow;
  return p_top + 0.06 - ci * (p_top + 0.10) + rag;
}
float barDist(float i, vec2 p, float fy) {
  return sdRoundBox(vec2(p.x - barXAt(i), fy - 0.5 * p_top), vec2(0.5 * p_barW, 0.5 * p_top), 0.5 * p_barW);
}`;

/** The glowing bar row and its plinth, dimming and cooling as the ash coat deepens. Colours: primary, core, secondary. */
export const ashBars = defineShape({
  name: 'ash-bars',
  about: 'A row of glowing light bars on a plinth, cooling and dimming as an ash coat deepens over them.',
  params: {
    /** Number of bars in the row. */
    count: 5,
    /** Distance between neighbouring bar centres, in units. */
    spacing: 0.92,
    /** Thickness of each bar, in units. */
    barW: 0.42,
    /** Height of the bars from the floor, in units. */
    top: 2.5,
    /** Height of the plinth under the bars, in units. */
    rail: 0.22,
    /** Overall ash cover progress 0..1 (animate this). */
    sweep: 0,
    /** Share 0..1 of the sweep spent staggering the bars from left to right; 0 coats them all at once. */
    stagger: 0.65,
    /** How fully the ash coats the bars 0..1. */
    coat: 1,
    /** Spread of the soft bloom around the bars. */
    halo: 1,
  },
  glsl: `${SD_BOX}
${BARS_CLOCK}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float fy = p.y + 0.5 * p_top;
  float rowHalf = 0.5 * ((p_count - 1.0) * p_spacing + p_barW);
  float i0 = clamp(floor(p.x / p_spacing + 0.5 * p_count), 0.0, max(p_count - 1.0, 0.0));
  float a = 0.0;
  vec3 col = c0;

  // Plinth under the bars: dark metal catching the light from above.
  float dRail = sdRoundBox(vec2(p.x, fy - 0.5 * p_rail), vec2(rowHalf + 0.08, 0.5 * p_rail), 0.045);
  float railCov = fill(dRail);
  if (railCov > a) {
    float rn = fbm(vec2(p.x * 5.5 + PLAY * 7.0, fy * 3.0 + 1.7));
    float dust = clamp(p_sweep, 0.0, 1.0);
    vec3 railCol = mix(c2, mix(c2, c0, 0.36), 0.3 + 0.4 * smoothstep(0.3, 0.9, rn));
    railCol = mix(railCol, c1, 0.12 * smoothstep(0.6, 0.95, rn) * (1.0 - 0.5 * dust));
    col = inked(railCol, dRail / SIZE.y);
    a = railCov;
  }

  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k);
    float ok = (i < -0.5 || i > p_count - 0.5) ? 0.0 : 1.0;
    float ci = barProgress(i);
    float xi = barXAt(i);
    float d = barDist(i, p, fy);
    float body = fill(d) * ok;
    float halfW = max(0.5 * p_barW, 1e-3);
    // Glow of the bar: hot core stripe, cooler rim, dimming and cooling as the coat deepens.
    float core = fillw(abs(p.x - xi) - halfW * 0.34, 0.30);
    float cool = smoothstep(0.36, 0.58, abs(p.x - xi) / halfW);
    vec3 glowCol = mix(mix(c0, c1, 0.18), c1, clamp(core, 0.0, 1.0));
    glowCol = mix(glowCol, c0, 0.5 * cool * (1.0 - 0.5 * core));
    glowCol = mix(c2, glowCol, 1.0 - 0.6 * ci);
    float hb = EDGE * p_halo * halo(max(d, 0.0), 0.30 * p_halo) * (1.0 - 0.85 * ci) * ok;
    vec3 hc = mix(c0, c1, 0.28);
    float ai = body >= hb ? body : hb;
    vec3 ac = body >= hb ? inked(glowCol, d / SIZE.y) : hc;
    if (ai > a) { a = ai; col = ac; }
  }
  return vec4(col, a);
}`,
  thin: '',
});

/**
 * The ragged pale ash coat creeping down each bar and the hot ember line at its front. Drawn over the lit bars, its
 * body is opaque where ash has settled so the glow underneath is smothered. Colours: accent (pale dust), core (hot
 * ember and dust highlights), secondary (soot).
 */
export const ashCoat = defineShape({
  name: 'ash-coat',
  about: 'A ragged pale ash coat creeping down a row of bars from the top, with a hot ember line where the ash front bites in.',
  params: {
    /** Number of bars in the row. */
    count: 5,
    /** Distance between neighbouring bar centres, in units. */
    spacing: 0.92,
    /** Thickness of each bar, in units. */
    barW: 0.42,
    /** Height of the bars from the floor, in units. */
    top: 2.5,
    /** Height of the plinth under the bars, in units. */
    rail: 0.22,
    /** Overall ash cover progress 0..1 (animate this). */
    sweep: 0,
    /** Share 0..1 of the sweep spent staggering the bars from left to right; 0 coats them all at once. */
    stagger: 0.65,
    /** How fully the ash coats the bars 0..1. */
    coat: 1,
    /** Glow of the ember line where the ash front creeps over each bar; 0 for none. */
    heat: 1,
  },
  glsl: `${SD_BOX}
${BARS_CLOCK}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float fy = p.y + 0.5 * p_top;
  float soft = step(0.2, EDGE);
  float px = PIXEL * SIZE.y;
  float i0 = clamp(floor(p.x / p_spacing + 0.5 * p_count), 0.0, max(p_count - 1.0, 0.0));
  float a = 0.0;
  vec3 col = c0;
  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k);
    float ok = (i < -0.5 || i > p_count - 0.5) ? 0.0 : 1.0;
    float ci = barProgress(i);
    float lineY = ashFront(i, p, fy);
    float d = barDist(i, p, fy);
    float body = fill(d) * ok;
    float cov = mix(step(lineY, fy), smoothstep(lineY - 0.03, lineY + 0.05, fy), soft);
    float fd = fy - lineY;

    // Ember line just under the ash front.
    float fw = max(0.16, px * 2.4);
    float band = smoothstep(-fw, -0.02, fd) * (1.0 - smoothstep(-0.02, 0.03, fd));
    float fren = smoothstep(0.015, 0.12, ci) * (1.0 - smoothstep(0.86, 1.0, ci));
    float eStr = clamp(p_heat * fren, 0.0, 2.0);
    float emberA = soft > 0.5 ? clamp(band * eStr, 0.0, 1.0) : (band * eStr > 0.18 ? 1.0 : 0.0);

    // Ash colour: soot shaded with pale dust, grainier highlights and lighter fresh dust above, sootier at the front.
    float tn = fbm(vec2(p.x * 8.5 + i * 3.1 + PLAY * 5.0, fy * 7.5));
    float grain = fbm(vec2(p.x * 17.0 + PLAY * 3.0, fy * 15.0 + i * 1.3));
    vec3 ashCol = mix(c2, c0, 0.35 + 0.5 * smoothstep(0.3, 0.86, tn));
    ashCol = mix(ashCol, c1, 0.32 * smoothstep(0.55, 0.95, grain));
    float topDust = smoothstep(0.45, 1.0, fy / max(p_top, 1e-3));
    ashCol = mix(ashCol, mix(c2, c1, 0.55), 0.3 * topDust);
    ashCol = mix(mix(c2, c0, 0.18), ashCol, 0.45 + 0.55 * smoothstep(0.0, 0.22, fd));

    vec3 emberCol = mix(c1, c0, 0.22);
    vec3 barCol = mix(emberCol, ashCol, smoothstep(0.2, 0.75, cov));
    float barA = max(cov, emberA) * body;
    if (barA > a) {
      a = barA;
      col = inked(barCol, d / SIZE.y);
    }
  }
  return vec4(col, a);
}`,
  thin: '',
});

/**
 * The pools of light the bar row spills on the floor, one under each bar, dimming bar by bar as the ash coats them.
 * Soft styles get overlapping smooth falloffs from core at the centre through primary to accent at the rim; flat
 * styles get a solid oval under each bar that shrinks with its bar's remaining light.
 */
export const ashPool = defineShape({
  name: 'ash-pool',
  about: 'A pool of light under each bar of a row, dimming and shrinking as the ash puts that bar out.',
  params: {
    /** Number of bars in the row. */
    count: 5,
    /** Distance between neighbouring bar centres, in units. */
    spacing: 0.92,
    /** Overall ash cover progress 0..1 (animate this). */
    sweep: 0,
    /** Share 0..1 of the sweep spent staggering the pools from left to right; 0 dims them all at once. */
    stagger: 0.65,
    /** How fully the ash coats the bars 0..1. */
    coat: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float soft = step(0.2, EDGE);
  float span = max(1.0 - p_stagger, 0.001);
  float i0 = clamp(floor(p.x / p_spacing + 0.5 * p_count), 0.0, max(p_count - 1.0, 0.0));
  float a = 0.0;
  vec3 col = c0;
  for (int k = -1; k <= 1; k++) {
    float i = i0 + float(k);
    float ok = (i < -0.5 || i > p_count - 0.5) ? 0.0 : 1.0;
    float ic = clamp(i, 0.0, max(p_count - 1.0, 0.0));
    float xi = (ic - 0.5 * (p_count - 1.0)) * p_spacing;
    float oi = p_count > 1.5 ? ic / (p_count - 1.0) : 0.0;
    float ci = clamp((p_sweep - oi * p_stagger) / span, 0.0, 1.0) * p_coat;
    float pw = 1.0 - ci;
    float a2 = 0.0;
    vec3 pcol = c0;
    if (soft > 0.5) {
      float rx = p_spacing * 0.62;
      float ry = SIZE.y * 0.95;
      float r = length(vec2((p.x - xi) / max(rx, 1e-3), p.y / max(ry, 1e-3)));
      float x = clamp(1.0 - r, 0.0, 1.0);
      a2 = pow(x, 1.7) * 0.9 * pw * ok;
      pcol = mix(c2, mix(c0, c1, x * x), smoothstep(0.0, 0.72, x));
    } else {
      float rx = p_spacing * 0.42;
      float ry = SIZE.y * 0.5;
      float kk = max(pw, 0.002);
      float r = length(vec2((p.x - xi) / max(rx * kk, 1e-3), p.y / max(ry * kk, 1e-3)));
      float d = (r - 0.95) * min(rx, ry);
      a2 = fill(d) * step(0.04, pw) * ok;
      float rim = smoothstep(0.45, 0.95, r);
      vec3 pc = mix(mix(c0, c1, (1.0 - smoothstep(0.05, 0.85, r)) * 0.65), c2, rim * 0.6);
      pcol = inked(pc, d / max(ry, 1e-3));
    }
    if (a2 > a) { a = a2; col = pcol; }
  }
  return vec4(col, a);
}`,
  thin: '',
});
