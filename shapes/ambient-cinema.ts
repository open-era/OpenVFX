// The shapes of the spindle match (ambient.cinema): a record seen from above whose centre label rises to become the
// roof of a carousel that keeps turning at the record's own speed.
//
// One scene, four shapes, drawn on one quad so the layers line up. All four read the same few numbers:
//   f     how flat the platform looks: 1 is straight down (a circle), smaller is a tilted view (an ellipse of height f)
//   c     how tall a standing thing looks: cos of the tilt, 0 straight down, 1 from the side
//   y0    where the platform's centre sits on the quad (the scene is kept centred as it tilts and rises)
//   turn  the turn in radians; one number for everything, so the record, the poles and the roof turn as one
//   lift  how far the label has risen: 0 is the label on the record, 1 a full roof
// Colours: c0, c1 and c2 are the layer's own `color`, `color2` and `color3`; nothing here is a colour of its own.
import { defineShape } from '../core/define.ts';

/** Radius of the platform as a share of the quad's half-size. The effect file uses the same number. */
export const PLATFORM = 0.74;

/** An oblique view: a ground point (x, z) at height h lands at screen (x, z * f + h * c). */
const COMMON = `
float ellipseScale() { return 0.5 * (1.0 + max(p_f, 0.2)); }
float wrapAngle(float a) { return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
`;

/**
 * The record: a disc with grooves, a bright lip, three track gaps that turn with the platform and a sheen that stays
 * where the light is. Painted with c0 (body), c1 (grooves and sheen), c2 (unused here; the label belongs to the roof).
 * Where the label was there is a plain hub, which the rising roof leaves bare.
 */
export const recordPlatform = defineShape({
  name: 'record-platform',
  about: 'A vinyl record seen from above or tilted: body c0, grooves, track gaps and lip c1, with a plain hub where the label was. f is its flatness, c the tilt, y0 its place, turn its turn.',
  params: { f: 1, c: 0, y0: 0, turn: 0, th: 0, grooves: 12, label: 0.3 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float f = max(p_f, 0.2);
  float k = ellipseScale();
  vec2 q = uv - vec2(0.0, p_y0);
  vec2 s = vec2(q.x, q.y / f);
  vec2 qb = uv - vec2(0.0, p_y0 - p_th);
  float dTop = (length(s) - ${PLATFORM}) * k;
  float dBot = (length(vec2(qb.x, qb.y / f)) - ${PLATFORM}) * k;
  float d = min(dTop, dBot);
  float rad = length(s) / ${PLATFORM};
  float ang = atan(s.y, s.x);
  float lane = smoothstep(p_label + 0.03, p_label + 0.07, rad) * (1.0 - smoothstep(0.93, 0.96, rad));
  float line = smoothstep(0.7, 0.92, abs(fract(rad * p_grooves) - 0.5) * 2.0);
  vec3 col = mix(c0, c1, 0.3 * line * lane);
  float sheen = pow(max(cos(2.0 * (ang - 0.9)), 0.0), 4.0);
  col = mix(col, c1, 0.28 * sheen * lane);
  // Three track gaps: bright arcs at fixed radii that turn with the record.
  float gaps = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float rk = 0.46 + 0.19 * fi;
    float span = 0.9 + 0.5 * fi;
    float mid = 1.1 + 2.3 * fi;
    float inArc = 1.0 - smoothstep(span * 0.9, span, abs(wrapAngle(ang - p_turn - mid)));
    gaps = max(gaps, inArc * (1.0 - smoothstep(0.011, 0.022, abs(rad - rk))));
  }
  col = mix(col, c1, 0.9 * gaps * step(p_label + 0.05, rad));
  col = mix(col, c1, smoothstep(0.945, 0.965, rad) * 0.85);
  // The hub where the label was: a little darker than the rest.
  col = mix(col, c0 * 0.7, 1.0 - smoothstep(p_label, p_label + 0.02, rad));
  // The platform's thick edge, seen once the view tilts.
  if (dTop > 0.0) col = c0 * 0.5;
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The poles: vertical brass poles standing round the platform and turning with it. They grow as the roof rises. c0 is
 * the bright side and c1 the shaded side.
 */
export const carouselPoles = defineShape({
  name: 'carousel-poles',
  about: 'Poles standing round a platform, turning with it: c0 on the lit side, c1 on the shaded side. lift grows them; n is how many (up to 8).',
  params: { f: 1, c: 0, y0: 0, turn: 0, lift: 0, hp: 0.62, n: 6 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float f = max(p_f, 0.2);
  float rise = max(p_lift, 0.0) * p_hp * p_c;
  float w = 0.045;
  float best = 1000.0;
  float lit = 0.0;
  float back = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = 6.2831853 * float(i) / p_n + p_turn;
    float pr = ${PLATFORM} * 0.84;
    vec2 b = vec2(pr * cos(a), p_y0 + pr * f * sin(a));
    vec2 pa = uv - b;
    vec2 ba = vec2(0.0, rise);
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
    float di = length(pa - ba * h) - w;
    if (float(i) < p_n && di < best) { best = di; lit = clamp(pa.x / w, -1.0, 1.0); back = smoothstep(0.0, 0.6, sin(a)); }
  }
  vec3 col = mix(c0, c1, 0.5 - 0.5 * lit);
  col = mix(col, c1, 0.5 * back);
  float inkD = best * 2.6;
  return vec4(inked(col, inkD), fillw(best, 0.06) * step(0.03, p_lift));
}`,
});

/**
 * The riders: one carousel horse, as a body, a head and a tail, on each pole, going up and down in turn and facing the
 * way the platform turns. c0 is the horse and c1 the saddle band and the tail.
 */
export const carouselRiders = defineShape({
  name: 'carousel-riders',
  about: 'A horse-like body, head and tail on each pole of a turning carousel, bobbing in turn: c0 the body, c1 the saddle and tail. size scales them, bob is how far they ride up and down.',
  params: { f: 1, c: 0, y0: 0, turn: 0, lift: 0, hp: 0.62, n: 6, size: 1, bob: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float f = max(p_f, 0.2);
  float rise = max(p_lift, 0.0) * p_hp * p_c;
  float grow = smoothstep(0.55, 0.95, p_lift);
  float bestD = 1000.0;
  vec3 bestCol = c0;
  float bestFront = -2.0;
  for (int i = 0; i < 8; i++) {
    float a = 6.2831853 * float(i) / p_n + p_turn;
    float pr = ${PLATFORM} * 0.84;
    float sn = sin(a);
    vec2 b = vec2(pr * cos(a), p_y0 + pr * f * sn);
    float hf = 0.5 + 0.28 * p_bob * sin(2.0 * p_turn + float(i) * 3.14159265);
    vec2 cen = vec2(b.x, b.y + rise * hf);
    float sc = max(p_size * grow * (0.88 + 0.22 * (-sn)), 0.001);
    float dir = sn < 0.0 ? 1.0 : -1.0;
    vec2 e = (uv - cen) / (vec2(0.125, 0.075) * sc);
    float dBody = (length(e) - 1.0) * 0.075 * sc;
    float dHead = length(uv - cen - vec2(dir * 0.115, 0.065) * sc) - 0.06 * sc;
    float dTail = length(uv - cen - vec2(-dir * 0.135, 0.02) * sc) - 0.035 * sc;
    float dd = min(dBody, min(dHead, dTail));
    vec3 col = c0;
    if (dTail < dBody && dTail < dHead) col = c1;
    else if (dBody < dHead && abs(uv.x - cen.x) < 0.028 * sc) col = c1;
    float front = -sn;
    bool live = float(i) < p_n;
    if (live && dd < 0.0) {
      if (front > bestFront) { bestFront = front; bestD = dd; bestCol = col; }
    } else if (live && bestFront < -1.5 && dd < bestD) {
      bestD = dd; bestCol = col;
    }
  }
  return vec4(inked(bestCol, bestD), fillw(bestD, 0.12) * step(0.55, p_lift));
}`,
});

/**
 * The roof: the hull of a circle and a point above it. With lift 0 it is the record's label (a disc of c2 with a
 * core-coloured spindle at its centre); as lift grows the label widens to the platform's size, its centre rises into a
 * cone, and panels of c0 and c1 turn in over it, with a scalloped hem and a trim of c2 along it.
 */
export const carouselRoof = defineShape({
  name: 'carousel-roof',
  about: 'A record label that rises into a striped carousel roof: label c2 at lift 0, then panels c0 and c1 on a cone with a c2 trim and finial. panels is how many; ch is the cone height.',
  params: { f: 1, c: 0, y0: 0, turn: 0, lift: 0, hp: 0.62, ch: 0.4, label: 0.3, panels: 8 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  float f = max(p_f, 0.2);
  float k = ellipseScale();
  float lift = max(p_lift, 0.0);
  float cl = clamp(lift, 0.0, 1.0);
  float eased = cl * cl * (3.0 - 2.0 * cl);
  float r = ${PLATFORM} * mix(p_label, 1.05, eased);
  float rise = lift * p_hp * p_c;
  vec2 base = vec2(0.0, p_y0 + rise);
  float apexH = lift * p_ch * p_c;
  float L = apexH / f;
  vec2 q = uv - base;
  vec2 s = vec2(q.x, q.y / f);
  float ang = atan(s.y, s.x);
  // The hem: a scallop under each panel, only along the front edge, once the roof has risen a little.
  float low = 1.0 - smoothstep(-0.05, 0.3, s.y / r);
  float scal = 0.5 + 0.5 * cos((ang - p_turn) * p_panels);
  float reff = r * (1.0 - 0.09 * smoothstep(0.15, 0.6, cl) * scal * low);
  float circ = length(s) - reff;
  float hull = circ;
  if (L > r) {
    float ty = r * r / L;
    if (s.y >= ty) {
      float tx = r * sqrt(max(1.0 - (r * r) / (L * L), 0.0));
      vec2 tp = vec2(tx, ty);
      vec2 dir = normalize(vec2(0.0, L) - tp);
      vec2 nrm = vec2(dir.y, -dir.x);
      hull = max(dot(vec2(abs(s.x), s.y) - tp, nrm), s.y - L);
    }
  }
  vec2 apex = vec2(0.0, base.y + apexH);
  float dFin = length(uv - apex) - 0.036;
  float dHull = hull * k;
  float d = min(dHull, dFin);
  // Which panel: follow the line from the apex through this point to the rim, and read the turn there.
  vec2 A = vec2(0.0, L);
  vec2 dv = s - A;
  float dl = length(dv);
  dv = dl > 0.0001 ? dv / dl : vec2(0.0, -1.0);
  float ad = dot(A, dv);
  float root = sqrt(max(ad * ad - (L * L - r * r), 0.0));
  vec2 rim = A + dv * (-ad + root);
  float phi = atan(rim.y, rim.x) - p_turn;
  float panel = step(0.5, fract(phi * p_panels / 6.2831853));
  vec3 col = mix(c2, mix(c0, c1, panel), smoothstep(0.0, 0.3, cl));
  float shade = 0.78 + 0.22 * (1.0 - pow(abs(min(abs(rim.x) / r, 1.0)), 2.0));
  col *= mix(1.0, shade, smoothstep(0.1, 0.5, cl));
  float trim = step(circ * k, 0.0) * step(-0.05, circ * k) * low * smoothstep(0.3, 0.6, cl);
  col = mix(col, c2, trim);
  if (dFin < 0.0) col = c2;
  return vec4(inked(col, d), fill(d));
}`,
});
