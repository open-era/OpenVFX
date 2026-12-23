// A row of raised glasses along a long table, lit one after another by a pulse that runs down it. One fragment
// program draws the whole row (it finds which glass a pixel belongs to and draws only that one), so any number of
// glasses is one draw item and every glass shares the same clock.
import { defineShape } from '../core/define.ts';

// Shared by all three shapes: which glass a point is nearest, and when that glass is toasted (seconds on the layer's
// clock). Glass i stands at (i - (count - 1) / 2) * gap and is toasted at lead + i / pace.
const ROW = `
float toastCell(vec2 w) {
  return clamp(floor(w.x / p_gap + 0.5 * p_count), 0.0, p_count - 1.0);
}
float toastX(float cell) {
  return (cell - 0.5 * (p_count - 1.0)) * p_gap;
}
float toastBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
float toastEll(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}
float toastSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/**
 * A row of `count` goblets, `gap` units apart, centred on the middle of the row, standing on y = 0 of effect space.
 * Place the quad at [0, cy] with size [hw, hh] and pass the same hw, hh and cy as parameters. Glass i is toasted
 * at `lead + i / pace`: its wine lights (c0 to the hot c1) and it hops up by `lift` units, then it dims over `decay`
 * a second after `hold` seconds. c0 is the wine, c1 the hot flash, c2 the glass. `appear` scales each goblet up
 * from the table and back down, `width` thins sideways, and `fill` is the wine level.
 */
export const toastGlasses = defineShape({
  name: 'toast-glasses',
  about: 'A row of goblets along a table that light one after another as a pulse passes, each dimming when its toast is done.',
  params: {
    hw: 3.3, hh: 1.8, cy: 1.45, count: 6, gap: 1.1, size: 1, pace: 4.5, lead: 0.12, decay: 1.6, hold: 0.2, fill: 0.7, lift: 0.14, width: 1, appear: 1,
  },
  thin: 'width',
  glsl: `${ROW}
vec4 shape(vec2 uv) {
  if (p_appear <= 0.02) return vec4(0.0);
  vec2 w = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float cell = toastCell(w);
  float cx = toastX(cell);
  float age = T - p_lead - cell / p_pace;
  float on = age >= 0.0 ? 1.0 : 0.0;
  float rise = smoothstep(0.0, 0.045, age);
  float lit = on * rise * exp(-max(age - p_hold, 0.0) * p_decay);
  float pop = on * rise * exp(-age * 8.5);
  float hop = p_lift * pop;
  float wid = max(p_width, 0.02);
  float sc = max(p_appear, 0.02);
  float swell = 1.0 + 0.11 * pop + 0.04 * lit;
  vec2 q = vec2((w.x - cx) / (wid * sc * swell), (w.y - hop) / (sc * swell)) / p_size;
  // Keep thin stems at least one art pixel while full-sized, but let them vanish cleanly as appear shrinks.
  float pxq = PIXEL * p_hh / (p_size * sc) * smoothstep(0.25, 0.55, sc);
  float toUv = (p_size * sc) / p_hh;

  float foot = toastEll(q - vec2(0.0, 0.055), vec2(0.22, 0.065));
  float stem = toastBox(q - vec2(0.0, 0.28), vec2(max(0.048, 0.65 * pxq), 0.24));
  float bowl = max(toastEll(q - vec2(0.0, 0.72), vec2(0.25, 0.36)), q.y - 1.02);
  float sil = min(min(foot, stem), bowl);
  float level = 0.44 + p_fill * 0.53;
  float wine = max(toastEll(q - vec2(0.0, 0.72), vec2(0.205, 0.315)), q.y - level);

  float dS = sil * toUv;
  float cover = fill(dS);
  // Pale translucent upper glass rim vs rich wine inside, so the wine level and lit toast both read clearly.
  vec3 glass = mix(c2, c1, 0.42 + 0.38 * lit + 0.18 * pop);
  vec3 unlitWine = mix(c2, c0, 0.42);
  vec3 litWine = mix(c0, c1, clamp(pop * 0.75 + lit * 0.32, 0.0, 1.0));
  vec3 liquid = mix(unlitWine, litWine, clamp(0.15 + 0.85 * lit, 0.0, 1.0));
  float surface = (1.0 - smoothstep(0.0, 0.065, abs(q.y - level))) * (0.2 + 0.8 * lit);
  liquid = mix(liquid, c1, clamp(surface * 0.5, 0.0, 1.0));
  vec3 body = mix(glass, liquid, fill(wine * toUv));
  vec3 rgb = inked(body, dS);
  return vec4(rgb, cover);
}`,
});

/**
 * Celebratory toast aura around each lit goblet: a warm bloom in soft themes, and a bold crown halo with three
 * radiating toast rays in flat themes. Kept separate from the goblet prop so games can play the toast lights alone
 * (`objects: false`) and recolour the accent glow independently. c0 is the aura colour, c1 its brief hot flash.
 */
export const toastAura = defineShape({
  name: 'toast-aura',
  about: 'A glowing halo and celebratory rays that bloom around each goblet in turn as it is toasted.',
  params: {
    hw: 3.3, hh: 1.8, cy: 1.45, count: 6, gap: 1.1, size: 1, pace: 4.5, lead: 0.12, decay: 1.6, hold: 0.2, lift: 0.14, width: 1, appear: 1,
  },
  thin: 'width',
  glsl: `${ROW}
vec4 shape(vec2 uv) {
  if (p_appear <= 0.02) return vec4(0.0);
  vec2 w = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float cell = toastCell(w);
  float cx = toastX(cell);
  float age = T - p_lead - cell / p_pace;
  float on = age >= 0.0 ? 1.0 : 0.0;
  float rise = smoothstep(0.0, 0.045, age);
  float lit = on * rise * exp(-max(age - p_hold, 0.0) * p_decay);
  if (lit <= 0.01) return vec4(0.0);
  float pop = on * rise * exp(-age * 8.5);
  float hop = p_lift * pop;
  float wid = max(p_width, 0.02);
  float sc = max(p_appear, 0.02);
  float swell = 1.0 + 0.11 * pop + 0.04 * lit;
  vec2 q = vec2((w.x - cx) / (wid * sc * swell), (w.y - hop) / (sc * swell)) / p_size;
  float pxq = PIXEL * p_hh / (p_size * sc) * smoothstep(0.25, 0.55, sc);
  float toUv = (p_size * sc) / p_hh;

  // Fade softly before the cell seam and quad border so adjacent blooms never show a vertical edge.
  float cellFade = smoothstep(0.49 * p_gap, 0.22 * p_gap, abs(w.x - cx));
  float quadFade = (1.0 - smoothstep(0.85, 1.0, max(abs(uv.x), abs(uv.y))));

  // Soft themes: radiant halo around the bowl plus gentle upward rays.
  float bowlD = max(toastEll(q - vec2(0.0, 0.72), vec2(0.26, 0.36)), q.y - 1.04) * toUv;
  float reach = min(0.62 * p_size, 0.42 * p_gap) * min(1.0, wid) * sc;
  float bloom = EDGE * 0.92 * lit * cellFade * quadFade * halo(max(bowlD, 0.0), reach / p_hh);

  // Celebratory crown halo and three rays above the rim: bold in flat themes, subtle crisp accent in soft themes.
  float crownA = 0.0;
  if (lit > 0.14 && sc > 0.3) {
    float crownW = max(0.05 + 0.055 * lit, 1.05 * pxq);
    float dRing = abs(toastEll(q - vec2(0.0, 0.74), vec2(0.35, 0.46))) - crownW * 0.5;
    dRing = max(dRing, 0.34 - q.y);
    float rLen = (0.12 + 0.24 * lit);
    float rW = max(0.032 + 0.022 * lit, 0.9 * pxq);
    float rMid = toastSeg(q, vec2(0.0, 1.24), vec2(0.0, 1.24 + rLen)) - rW;
    float rSide = toastSeg(vec2(abs(q.x), q.y), vec2(0.24, 1.12), vec2(0.24 + rLen * 0.62, 1.12 + rLen * 0.78)) - rW;
    float dCrown = min(dRing, min(rMid, rSide));
    float strength = EDGE <= 0.2 ? 1.0 : 0.45 * lit;
    crownA = fill(dCrown * toUv) * strength * cellFade * quadFade;
  }

  vec3 rgb = mix(c0, c1, clamp(0.38 * pop, 0.0, 0.5));
  float a = max(bloom, crownA);
  return vec4(rgb, a);
}`,
});

/**
 * Sparkles that lift off each glass as it is toasted: up to six small diamonds a glass, each born a moment after the
 * glass lights, climbing and shrinking away. Same row as the glasses: pass the same hw, hh, cy, count, gap, size,
 * pace and lead. `sparks` is how many a glass makes (0 for none), `life` how long each climbs, `bit` how big it starts.
 * c0 is the spark and c1 its hot first moment. `width` scales every spark (a flat theme thins a fading shape by it).
 */
export const toastSparks = defineShape({
  name: 'toast-sparks',
  about: 'Small sparkles that climb off each glass of a toast row as the glass is toasted.',
  params: { hw: 3.3, hh: 1.8, cy: 1.45, count: 6, gap: 1.1, size: 1, pace: 4.5, lead: 0.12, sparks: 3, life: 0.9, bit: 0.15, width: 1 },
  thin: 'width',
  glsl: `${ROW}
vec4 shape(vec2 uv) {
  vec2 w = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float cell = toastCell(w);
  float cx = toastX(cell);
  float age = T - p_lead - cell / p_pace;
  float toUv = 1.0 / p_hh;
  float spread = min(0.34 * p_size, 0.36 * p_gap);
  float best = 9.0;
  float heat = 0.0;
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    float live = fk < p_sparks ? 1.0 : 0.0;
    float h1 = hash21(vec2(cell + 1.0, fk + 3.0 + PLAY * 5.0));
    float h2 = hash21(vec2(cell + 7.0, fk + 11.0 + PLAY * 5.0));
    float h3 = hash21(vec2(cell + 13.0, fk + 19.0 + PLAY * 5.0));
    float t = (age - h1 * 0.18) / p_life;
    float alive = (t >= 0.0 && t < 1.0) ? live : 0.0;
    float sway = sin(t * 6.2832 * (1.0 + h3)) * 0.07 * p_size;
    vec2 c = vec2(cx + (h2 - 0.5) * 2.0 * spread + sway, (1.1 + 0.18 * h3) * p_size + t * (0.85 + 0.45 * h1) * p_size);
    float r = p_bit * p_size * max(p_width, 0.0) * (1.0 - t) * (0.78 + 0.48 * h3);
    vec2 dd = abs(w - c);
    float d = (dd.x + dd.y) * 0.7071 - r * (1.0 + 0.5 * (1.0 - alive));
    d = alive > 0.5 ? d : 9.0;
    if (d < best) heat = 1.0 - t;
    best = min(best, d);
  }
  float dU = best * toUv;
  // Bright sparkles skip full ink outlines so small diamonds keep their colour in toon instead of turning dark.
  vec3 rgb = mix(c0, c1, clamp(heat * 0.75, 0.0, 0.65));
  float bloom = EDGE * 0.55 * halo(max(dU, 0.0), 0.06 * p_size / p_hh + 0.02);
  float cover = fill(dU);
  float a = max(cover, bloom * step(best, 8.0));
  return vec4(rgb, a);
}`,
});
