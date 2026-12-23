// A pop-up picture book: two pages that open, and paper houses that fold up from the gutter and click upright.
import { defineShape } from '../core/define.ts';

/**
 * One shape, three parts picked by `mode`: 0 the two pages and the gutter between them, 1 the walls of the houses,
 * 2 their roofs. All work in effect units (the quad's SIZE), with the gutter at x = 0.
 * `spread` 0..1 opens the pages to `pw` units each side and `ph` units up and down. `houses` (1 to 8) stand in two
 * tiers (the back half, smaller and higher, then the front). Each house is a flat card hinged on its base: `fold` is
 * the angle in radians it stands up to, `reveal` 0..1 raises them one after another (those nearest the gutter, and
 * the front tier, first; `order` is how spread out their starts are) with a springy snap upright, and `leave` 0..1
 * folds them down again. `size` is a house's height in units. c0, c1 and c2 are the colours a house takes in turn
 * (a page uses c0 for paper and c1 for the shade at the gutter).
 */
export const popup = defineShape({
  name: 'ambient-popup',
  about: 'Pop-up book parts: pages that open, and paper houses that swing up from the gutter and click into place.',
  params: { mode: 0, spread: 1, pw: 2.5, ph: 1.6, houses: 6, size: 1, fold: 1.5708, reveal: 1, leave: 0, order: 0.5, tier: 0 },
  thin: '',
  glsl: `float puBox(vec2 q, vec2 c, vec2 h) {
  vec2 a = abs(q - c) - h;
  return max(a.x, a.y);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float u1 = 1.0 / SIZE.y;
  if (p_mode < 0.5) {
    float pw = p_pw * p_spread;
    float on = step(0.03, p_spread);
    float ax = abs(p.x);
    float d = max(ax - pw, abs(p.y) - p_ph);
    d = mix(1e3, d, on);
    float shade = 1.0 - clamp(ax / max(pw, 0.05), 0.0, 1.0);
    vec3 col = mix(c0, c1, 0.55 * shade * shade);
    float gut = fillw((ax - 0.035) * u1, 0.05);
    col = mix(col, c1, gut);
    return vec4(inked(col, d * u1), fill(d * u1));
  }
  float n = clamp(p_houses, 1.0, 8.0);
  float nBack = floor(n * 0.5);
  float dIn = 1e3;
  float dOut = 1e3;
  vec3 colIn = c0;
  float pl = floor(PLAY * 97.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float back = step(fi + 0.5, nBack);
    float m = back > 0.5 ? max(nBack, 1.0) : max(n - nBack, 1.0);
    float k = back > 0.5 ? fi : fi - nBack;
    float bx = ((k + 0.5) / m * 2.0 - 1.0) * p_pw * 0.8;
    float by = mix(-0.6, -0.04, back) * p_ph;
    float hh = p_size * mix(1.0, 0.78, back);
    float wh = hh * 0.6;
    float hw = hh * 0.42;
    float st = p_order * (0.55 * back + 0.45 * clamp(abs(bx) / max(p_pw, 0.1), 0.0, 1.0));
    float span = max(1.0 - p_order, 0.05);
    float inn = clamp((p_reveal - st) / span, 0.0, 1.0);
    float gone = clamp((p_leave - st) / span, 0.0, 1.0);
    float e = 1.0 + 2.70158 * pow(inn - 1.0, 3.0) + 1.70158 * pow(abs(inn - 1.0), 2.0);
    float hf = max(sin(p_fold * e), 0.0) * (1.0 - smoothstep(0.0, 1.0, gone)) * smoothstep(0.55, 0.95, p_spread);
    float tierOk = p_tier < 0.5 ? 1.0 : (p_tier < 1.5 ? back : 1.0 - back);
    float alive = on * tierOk * step(0.03, hf) * step(0.02, p_spread);
    vec2 q = p - vec2(bx, by);
    q.x += (1.0 - hf) * 0.35 * q.y;
    float h = hash21(vec2(fi, pl));
    float pick = floor(h * 2.999) + (p_mode > 1.5 ? 1.0 : 0.0);
    pick = mod(pick, 3.0);
    vec3 col = pick < 0.5 ? c0 : (pick < 1.5 ? c1 : c2);
    float lock = clamp(1.0 - abs(inn - 0.92) / 0.1, 0.0, 1.0) * step(inn, 0.999);
    col *= 1.0 + 0.5 * lock;
    float d;
    if (p_mode < 1.5) {
      d = puBox(q, vec2(0.0, wh * hf * 0.5), vec2(hw, wh * hf * 0.5));
      float door = fillw(puBox(q, vec2(0.0, wh * hf * 0.22), vec2(hw * 0.2, wh * hf * 0.22)) * u1, 0.06);
      float win = fillw(min(puBox(q, vec2(-hw * 0.55, wh * hf * 0.68), vec2(hw * 0.18, wh * hf * 0.14)),
                            puBox(q, vec2(hw * 0.55, wh * hf * 0.68), vec2(hw * 0.18, wh * hf * 0.14))) * u1, 0.06);
      col = mix(col, col * 0.55, max(door, win));
    } else {
      float hw2 = hw * 1.2;
      float wy = wh * hf;
      float rh = max((hh - wh) * hf, 0.001);
      float tri = (abs(q.x) * rh + (q.y - wy) * hw2 - hw2 * rh) / length(vec2(rh, hw2));
      d = max(tri, wy - q.y);
    }
    d = mix(1e3, d, alive);
    if (d < 0.0) { dIn = d; colIn = col; }
    dOut = min(dOut, d);
  }
  float dd = (dIn < 0.0 ? dIn : dOut) * u1;
  return vec4(inked(colIn, dd), fillw(dd, 0.14));
}`,
});
