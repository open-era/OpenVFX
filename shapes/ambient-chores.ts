// Shapes for the cleaning effect: a chrome kettle, the dust haze that lies on it and the bright stripe a cloth leaves
// behind as it drags across, and the cloth itself.
//
// Every animated term reads only the parameters (the effect animates them over the layer's time U), never T or SEED,
// so a looping layer shows no jump at its seam. PLAY is fixed for the whole play and gives each play its own smudges.
import { defineShape } from '../core/define.ts';

/**
 * The kettle in three modes (`mode`, rounded): 0 the polished chrome body, 1 the bright stripe the cloth leaves just
 * behind it, 2 the dust haze that lies on the metal until the cloth has passed over it. All three share the outline and
 * the cloth's front (`front`, a place along x in the kettle's own units, leaning by `tilt`), so the parts always agree
 * about what has been wiped.
 */
export const chromeKettle = defineShape({
  name: 'chrome-kettle',
  about:
    'A chrome kettle seen from the side. mode 0 the mirror body (c0 sky, c1 hot reflections, c2 deep shade), 1 the ' +
    'bright stripe behind a wiping front (c0 and c1), 2 the dust haze not yet wiped (c0 dull film, c1 specks). front ' +
    'is where the cloth is along x, tilt leans its edge, gloss is the stripe width, haze the film strength, settle how ' +
    'much of the wiped area has gone dusty again, shine the stripe strength.',
  params: { mode: 0, front: -1.6, tilt: 0.3, gloss: 0.3, haze: 0.85, settle: 0, shine: 1 },
  glsl: `
float kEll(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
float kCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Distance to the kettle in its own units (the whole kettle is about 1.9 wide): a round belly, a domed lid with a
// knob, a spout and a loop handle.
float kettleD(vec2 p) {
  float body = kEll(p, vec2(0.0, -0.14), vec2(0.58, 0.46));
  float lid = kEll(p, vec2(0.0, 0.30), vec2(0.30, 0.15));
  float knob = length(p - vec2(0.0, 0.50)) - 0.065;
  float spout = kCap(p, vec2(0.48, -0.08), vec2(0.80, 0.22), 0.07);
  float handle = abs(length((p - vec2(-0.69, 0.0)) * vec2(1.0, 0.8)) - 0.2) - 0.06;
  return min(min(min(body, lid), min(knob, spout)), handle);
}
// What the polished metal reflects: a bright sky over a dark horizon, a lighter floor below it, a window and the edge
// falling into shade.
vec3 kettleMirror(vec2 p) {
  vec2 n = (p - vec2(0.0, -0.14)) / vec2(0.58, 0.46);
  float ny = clamp(n.y, -1.3, 1.3);
  vec3 sky = mix(c0, c1, smoothstep(0.1, 1.0, ny));
  vec3 floorC = mix(mix(c0, c2, 0.7), c0, 0.3 + 0.6 * smoothstep(-1.0, -0.25, ny));
  vec3 col = mix(floorC, sky, smoothstep(-0.18, 0.02, ny));
  col = mix(col, mix(c0, c2, 0.7), 0.8 * exp(-pow(abs((ny + 0.06) / 0.08), 2.0)));
  float win = (1.0 - smoothstep(0.0, 0.1, abs(n.x + 0.46) - 0.1)) * smoothstep(-0.05, 0.3, ny) * (1.0 - smoothstep(0.7, 1.0, ny));
  col = mix(col, c1, win * 0.9);
  float rim = clamp(length(n), 0.0, 1.2);
  return mix(col, mix(c0, c2, 0.6), clamp(pow(rim, 3.0) * 0.4, 0.0, 0.5));
}
vec4 shape(vec2 uv) {
  float k = 1.2;
  vec2 p = uv * k;
  float d = kettleD(p) / k;
  float mode = floor(p_mode + 0.5);
  // How far behind the cloth's edge this point is (negative: the cloth has not got here). The edge leans with height.
  float dist = p_front + p_tilt * p.y - p.x;
  float cleaned = smoothstep(0.0, 0.05, dist);
  if (mode < 0.5) {
    return vec4(inked(kettleMirror(p), d), fillw(d, 0.3));
  }
  if (mode < 1.5) {
    // The stripe: hottest right behind the cloth, spreading wider and cooler into the open mirror.
    float behind = 1.0 - smoothstep(0.0, p_gloss, dist);
    float sb = smoothstep(0.0, 0.03, dist) * behind;
    float hotLine = smoothstep(0.0, 0.03, dist) * (1.0 - smoothstep(0.0, p_gloss * 0.35, dist));
    float a = fillw(d - 0.004, 0.3) * clamp(sb * p_shine, 0.0, 1.0);
    vec3 col = mix(c0, c1, clamp(0.35 + hotLine * 0.65 + sb * 0.3, 0.0, 1.0));
    // A soft bloom just outside the silhouette where the stripe crosses it, on glowing styles.
    float bloom = EDGE * 0.45 * halo(max(d, 0.0), 0.1) * sb * p_shine * step(0.0, d);
    return vec4(col, max(a, bloom));
  }
  // The haze: a dull film with smudges and specks, strongest where the cloth has not been; the wiped part gains it
  // back as p_settle goes to 1, so the loop ends on the haze it began with.
  float film = mix(1.0 - cleaned, 1.0, clamp(p_settle, 0.0, 1.0));
  float sm = fbm(p * vec2(3.2, 4.6) + PLAY * 9.0);
  float streak = fbm(vec2(p.x * 1.4 + PLAY * 5.0, p.y * 9.0));
  float cover = p_haze * film * (0.55 + 0.75 * sm + 0.35 * (streak - 0.5));
  float lum = (c0.r + c0.g + c0.b) / 3.0;
  vec3 grey = mix(c0, vec3(lum), 0.5);
  vec3 dull = mix(grey, c1, 0.25 * smoothstep(0.55, 0.9, sm));
  dull = mix(dull, c2, 0.3);
  float speck = step(0.78, hash21(floor(p * 38.0) + floor(PLAY * 40.0))) * film * p_haze;
  dull = mix(dull, c1, speck * 0.8);
  float soft = clamp(cover, 0.0, 0.92);
  float hard = smoothstep(0.42, 0.5, cover);
  float cov = mix(hard, soft, EDGE);
  return vec4(dull, fillw(d + 0.012, 0.3) * clamp(cov, 0.0, 1.0));
}`,
});

/**
 * A folded dry cloth, held flat against a surface and leaning with its drag. c0 the cloth, c1 the lit folds, c2 the
 * shaded folds and the weave. The side it trails from (the left) is ragged and wavy.
 */
export const wipeCloth = defineShape({
  name: 'wipe-cloth',
  about: 'A folded cloth: c0 the cloth, c1 lit folds, c2 shaded folds. Its left edge, where it trails, is wavy; fold sets how many creases.',
  params: { fold: 3, wave: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float rag = 0.07 * sin(q.y * 7.0 + p_wave) * (1.0 - smoothstep(-0.2, 0.15, q.x + 0.1));
  vec2 h = vec2(0.52, 0.78);
  vec2 a = abs(q) - h + 0.2;
  float d = (length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.2) + rag;
  // Creases run across the cloth at a slant; each is a lit and a shaded line side by side.
  float f = q.x * 5.0 + q.y * 1.6 * p_fold * 0.4 + 0.6 * sin(q.y * 3.0 + p_wave * 0.5);
  float band = fract(f * 0.5 * p_fold * 0.5 + 0.25);
  float lit = stroke(band - 0.25, 0.05);
  float shade = stroke(band - 0.5, 0.07);
  vec3 col = mix(c0, c1, lit * 0.8);
  col = mix(col, c2, shade * 0.7);
  return vec4(inked(col, d), fillw(d, 0.3));
}`,
});
