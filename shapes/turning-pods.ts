// Shapes for glossy pods turning about a hub above the floor. Everything is projected from a 3D scene (x right,
// y up, z away from the viewer) in which the pods hang on a horizontal ring, turn about a vertical stalk, catch a
// fixed key light and cast shadows on the floor. c0, c1 and c2 are each layer's three colour roles.
import { defineShape } from '../core/define.ts';

/**
 * All the glossy pods on the turning ring in one quad. Each pod is an ellipsoid projected from 3D: its long axis,
 * foreshortened length and projected width come from its pose, its specular highlight slides as its face turns to
 * the fixed key light, and the nearest pod wins where two overlap.
 * c0 lit body, c1 shaded belly and cap, c2 rim sheen, reflection band and specular highlight.
 */
export const podWheel = defineShape({
  name: 'pod-wheel',
  about: 'A ring of glossy pods hanging and turning about the viewer, projected from 3D with sliding highlights.',
  params: { count: 6, turn: 0, R: 1.12, L: 0.44, f: 0.42, gloss: 0.8, sheen: 0.66, hx: -0.2, hy: 0.65, hz: -0.73, lx: -0.76, lz: -0.65, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = uv * SIZE;
  float persp = 0.14 * p_f / 0.42;
  float stepA = 6.2831853 / max(p_count, 1.0);
  float bestA = 0.0;
  float bestDepth = 1e9;
  vec4 best = vec4(0.0);
  float sb = 0.5646, cb = 0.8253;
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_count) {
      float a = p_turn + float(i) * stepA;
      float ca = cos(a), sa = sin(a);
      float ps = 1.0 - persp * sa;
      vec2 c = vec2(p_R * ca * ps, p_f * p_R * sa) * p_scale;
      // Pod frame on screen: long axis a1, cross axis b1, from the projected world axes.
      vec2 p1 = vec2(sb * ca, -cb + p_f * sb * sa);
      float m = max(length(p1), 1e-4);
      vec2 a1 = p1 / m;
      vec2 b1 = vec2(-a1.y, a1.x);
      vec2 e2s = vec2(-sa, p_f * ca);
      vec2 e3s = vec2(-cb * ca, -sb - p_f * cb * sa);
      float wf = length(vec2(dot(e2s, b1), dot(e3s, b1)));
      float len = max(p_L * m, 0.02) * p_scale;
      float wid = max(0.52 * p_L * wf, 0.01) * p_scale;
      float S = len;
      vec2 d = e - c;
      float uu = dot(d, a1) / S;
      float vv = dot(d, b1) / S;
      float fat = wid / (0.58 * max(len, 1e-4));
      // Pod outline in the pod's own normalised coordinates.
      float t = clamp((uu + 0.90) / 1.80, 0.0, 1.0);
      float cc = 2.0 * t - 1.0;
      float prof = sqrt(max(0.0, 1.0 - cc * cc));
      float taper = 1.08 - 0.36 * t;
      float wBody = 0.58 * prof * taper * fat;
      float dBody = abs(vv) - wBody;
      float dStem = max(abs(vv) - 0.085, abs(uu + 0.94) - 0.085);
      float dNorm = min(dBody, dStem);
      float dUnits = dNorm * S;
      float cov = fill(dUnits);
      if (cov > 0.002) {
        // Surface point that faces the half vector between light and viewer: its highlight position in (uu, vv).
        vec3 e1 = vec3(sb * ca, -cb, sb * sa);
        vec3 e2 = vec3(-sa, 0.0, ca);
        vec3 e3 = vec3(-cb * ca, -sb, -cb * sa);
        vec3 H = vec3(p_hx, p_hy, p_hz);
        float u3 = dot(H, e1);
        float v3 = dot(H, e2);
        float w3 = dot(H, e3);
        vec2 off = (u3 * p_L * p1 + v3 * (0.52 * p_L) * e2s + w3 * (0.52 * p_L) * e3s) * p_scale;
        float hu = clamp(dot(off, a1) / S, -0.86, 0.86);
        float hv = clamp(dot(off, b1) / S, -0.86, 0.86);
        float lit = 0.5 + 0.5 * (ca * p_lx + sa * p_lz);
        // Rounded normal from the outline, lit by a virtual light at the highlight.
        float nx = clamp(uu / 0.90, -1.0, 1.0);
        float ny = clamp(vv / max(0.58 * fat, 1e-3), -1.0, 1.0);
        float r2 = nx * nx + 0.86 * ny * ny;
        float nz = sqrt(max(0.0, 1.0 - r2));
        vec3 N = normalize(vec3(nx, ny, nz + 0.02));
        vec3 L = normalize(vec3(hu * 0.95, hv * 0.95, 0.74));
        float diff = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(c1, c0, smoothstep(0.10, 0.92, diff + 0.26 * (lit - 0.55)));
        col = mix(col, c1 * 0.68, smoothstep(0.60, 1.0, 0.5 - 0.5 * dot(N, L)) * 0.55);
        // Fresnel rim sheen in c2.
        float rim = pow(1.0 - nz, 2.1);
        float away = clamp(0.55 - 0.45 * dot(N, L), 0.0, 1.0);
        col = mix(col, c2, clamp(rim * (0.22 + 0.78 * p_sheen) * (0.40 + 0.85 * away), 0.0, 0.85));
        // Moving specular highlight and its hot core.
        float hs = 0.15 + 0.12 * p_gloss;
        vec2 hq = vec2((uu - hu) / hs, (vv - hv) / (hs * 1.28));
        float ee = dot(hq, hq);
        col = mix(col, c2, clamp(exp(-ee * 2.3) * (0.55 + 0.55 * p_gloss), 0.0, 1.0) * 0.92);
        col = mix(col, mix(c2, c0, 0.35), exp(-ee * 9.5) * 0.85);
        // Curved studio reflection band lower on the glossy skin.
        float bandY = hv * 0.70 + 0.34 - 0.15 * uu * uu;
        float bd = (vv - bandY) / (0.10 + 0.05 * p_gloss);
        col = mix(col, c2, exp(-bd * bd) * (1.0 - smoothstep(0.12, 0.86, abs(uu + 0.04))) * (0.16 + 0.34 * p_sheen) * p_gloss);
        // Calyx cap at the stem end and the little stem nub.
        float cap = (1.0 - smoothstep(-0.74, -0.62, uu + 0.10 * abs(vv)));
        col = mix(col, mix(c1 * 0.55, c1 * 0.95, smoothstep(-0.88, -0.64, uu)), cap * 0.9);
        float stem = step(dStem, dBody);
        col = mix(col, mix(c1 * 0.60, c1 * 0.86, smoothstep(-0.4, 0.6, vv / 0.085)), stem);
        col = inked(col, dUnits);
        if (sa < bestDepth - 1e-4 || (abs(sa - bestDepth) <= 1e-4 && cov > bestA)) {
          bestDepth = sa;
          bestA = cov;
          best = vec4(col, cov);
        }
      }
    }
  }
  return best;
}`,
});

/**
 * All the arms that carry the pods in one quad: curved stems from the hub knob out to each pod's stem end.
 * c0 shaded stem near the hub, c1 lit middle, c2 highlight near the pod.
 */
export const podArms = defineShape({
  name: 'pod-arms',
  about: 'Curved arms from a hub out to each hanging pod, drawn together and projected from 3D.',
  params: { count: 6, turn: 0, R: 1.12, L: 0.44, drop: 0.3, f: 0.42, r0: 0.15, arch: 0.2, armW: 0.105, scale: 1 },
  glsl: `vec2 bez(vec2 a, vec2 c, vec2 b, float s) {
  float u = 1.0 - s;
  return u * u * a + 2.0 * u * s * c + s * s * b;
}
vec4 shape(vec2 uv) {
  vec2 e = uv * SIZE;
  float persp = 0.14 * p_f / 0.42;
  float stepA = 6.2831853 / max(p_count, 1.0);
  float sb = 0.5646, cb = 0.8253;
  float bestA = 0.0;
  vec4 best = vec4(0.0);
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_count) {
      float a = p_turn + float(i) * stepA;
      float ca = cos(a), sa = sin(a);
      float ps0 = 1.0 - persp * sa;
      float ps1 = 1.0 - persp * sa * (1.0 - sb * p_L / max(p_R, 1e-3));
      vec2 h = vec2(p_r0 * ca * ps0, p_f * p_r0 * sa);
      vec2 arm = vec2((p_R * ca - sb * ca * p_L) * ps1, -p_drop + cb * p_L + p_f * (p_R * sa - sb * sa * p_L));
      vec2 ctrl = vec2((h.x + arm.x) * 0.52 * 1.04, max(h.y, arm.y) + p_arch);
      h *= p_scale; arm *= p_scale; ctrl *= p_scale;
      vec2 q0 = h;
      vec2 q1 = bez(h, ctrl, arm, 0.25);
      vec2 q2 = bez(h, ctrl, arm, 0.50);
      vec2 q3 = bez(h, ctrl, arm, 0.75);
      vec2 q4 = arm;
      // Nearest point on the four chords of the arm curve, and where along the arm it lies.
      vec2 ab = q1 - q0;
      float tt = clamp(dot(e - q0, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      float bestD = length(e - q0 - ab * tt);
      float bs = tt * 0.25;
      ab = q2 - q1;
      tt = clamp(dot(e - q1, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      float dd = length(e - q1 - ab * tt);
      if (dd < bestD) { bestD = dd; bs = 0.25 + tt * 0.25; }
      ab = q3 - q2;
      tt = clamp(dot(e - q2, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      dd = length(e - q2 - ab * tt);
      if (dd < bestD) { bestD = dd; bs = 0.50 + tt * 0.25; }
      ab = q4 - q3;
      tt = clamp(dot(e - q3, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      dd = length(e - q3 - ab * tt);
      if (dd < bestD) { bestD = dd; bs = 0.75 + tt * 0.25; }
      float taper = 0.35 + 0.65 * pow(max(sin(3.14159 * bs), 0.0), 0.42);
      float halfW = max(0.5 * p_armW * taper * (1.08 - 0.34 * bs) * p_scale, 1e-4);
      float d = bestD - halfW;
      float cov = fillw(d, 0.35);
      if (cov > 0.002 && cov > bestA) {
        vec3 col = mix(c0, c1, smoothstep(0.0, 0.55, bs));
        col = mix(col, c2, smoothstep(0.60, 1.0, bs));
        bestA = cov;
        best = vec4(col, cov);
      }
    }
  }
  return best;
}`,
});

/**
 * The cast shadows on the floor in one ground quad: the long stalk and hub shadow from the foot of the stalk and
 * one soft oval per pod, pushed away from the key light and stretched along it. Painted in c0, darkened in the shader.
 */
export const podCasts = defineShape({
  name: 'pod-casts',
  about: 'Cast shadows of a turning pod ring and its stalk on the floor: soft ovals swept away from the light.',
  params: { count: 6, turn: 0, R: 1.12, L: 0.44, f: 0.42, sx: 0.41, sz: 0.35, sl: 1, drop: 0.3, ax: 0.35, ay: 0.13, mul: 1, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = uv * SIZE;
  float stepA = 6.2831853 / max(p_count, 1.0);
  float sb = 0.5646, cb = 0.8253;
  float bestA = 0.0;
  float bestShade = 0.5;
  // Stalk and hub shadow: one long soft oval from the foot of the stalk to the hub's cast spot.
  vec2 hStart = vec2(-p_ax, -p_ay) * p_scale;
  vec2 hEnd = vec2(p_sx * p_drop, p_f * p_sz * p_drop) * p_scale;
  vec2 hMid = (hStart + hEnd) * 0.5;
  float hl = max(length(hEnd - hStart) * 0.5 + 0.72 * p_drop * p_scale, 1e-3);
  float hw = max(0.62 * p_drop * p_scale, 1e-3);
  vec2 hax = normalize(hEnd - hStart + vec2(1e-4, 0.0));
  vec2 hpe = vec2(-hax.y, hax.x);
  vec2 hp = e - hMid;
  float hu = dot(hp, hax) / hl;
  float hv = dot(hp, hpe) / hw;
  float hr = length(vec2(hu, hv));
  float hd = hr - 0.90;
  float hsoft = max(fwidth(hr) * 0.75 + 0.0005, EDGE * 0.12);
  float hcov = PIXEL > 0.0 ? step(hd, 0.0) : 1.0 - smoothstep(-2.0 * hsoft, 0.0, hd);
  if (hcov > bestA) {
    bestA = hcov;
    bestShade = 0.55;
  }
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_count) {
      float a = p_turn + float(i) * stepA;
      float ca = cos(a), sa = sin(a);
      vec2 c = vec2(p_R * ca, p_f * p_R * sa) * p_scale;
      // Pod long axis projected onto the floor along the light ray, in floor-layer coordinates.
      vec2 gv = vec2(sb * ca + p_sx * cb, p_f * (sb * sa + p_sz * cb));
      float gm = max(length(gv), 1e-4);
      vec2 ax = gv / gm;
      vec2 pe = vec2(-ax.y, ax.x);
      float halfL = max(p_L * gm * 1.16 * p_scale, 1e-4);
      float halfW = max(0.52 * p_L * (1.0 + 0.2 * p_sl) * 1.06 * p_scale, 1e-4);
      vec2 pp = e - c;
      float u = dot(pp, ax) / halfL;
      float v = dot(pp, pe) / halfW;
      float r = length(vec2(u, v));
      float d = r - 0.90;
      float soft = max(fwidth(r) * 0.75 + 0.0005, EDGE * 0.12);
      float cov = PIXEL > 0.0 ? step(d, 0.0) : 1.0 - smoothstep(-2.0 * soft, 0.0, d);
      if (cov > 0.002) {
        float inside = (1.0 - smoothstep(0.22, 1.18, r));
        float nearS = (1.0 - smoothstep(-0.9, 1.0, u));
        float shade = clamp(mix(0.35, 1.0, nearS * 0.62 + inside * 0.45) * 0.935, 0.0, 1.0);
        if (cov > bestA) {
          bestA = cov;
          bestShade = shade;
        }
      }
    }
  }
  vec3 col = c0 * (p_mul * mix(0.74, 1.0, bestShade));
  return vec4(col, bestA);
}`,
});

/**
 * The sparkle glints on every pod's specular highlight in one quad. Each glint sits on the highlight point of its
 * pod and swells as that glossy face turns squarely to the viewer. c0 bright core, c1 accent halo.
 */
export const podGlints = defineShape({
  name: 'pod-glints',
  about: 'Four-point sparkles riding on the pods’ moving highlights, one per pod, brightening as each turns to the viewer.',
  params: { count: 6, turn: 0, R: 1.12, L: 0.44, f: 0.42, gloss: 0.8, hx: -0.2, hy: 0.65, hz: -0.73, calm: 0, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = uv * SIZE;
  float persp = 0.14 * p_f / 0.42;
  float stepA = 6.2831853 / max(p_count, 1.0);
  float sb = 0.5646, cb = 0.8253;
  float bestA = 0.0;
  vec4 best = vec4(0.0);
  for (int i = 0; i < 7; i++) {
    if (float(i) < p_count) {
      float a = p_turn + float(i) * stepA;
      float ca = cos(a), sa = sin(a);
      float ps = 1.0 - persp * sa;
      vec2 c = vec2(p_R * ca * ps, p_f * p_R * sa) * p_scale;
      vec2 p1 = vec2(sb * ca, -cb + p_f * sb * sa);
      vec2 e2s = vec2(-sa, p_f * ca);
      vec2 e3s = vec2(-cb * ca, -sb - p_f * cb * sa);
      vec3 e1 = vec3(sb * ca, -cb, sb * sa);
      vec3 e2 = vec3(-sa, 0.0, ca);
      vec3 e3 = vec3(-cb * ca, -sb, -cb * sa);
      vec3 H = vec3(p_hx, p_hy, p_hz);
      float u3 = dot(H, e1);
      float v3 = dot(H, e2);
      float w3 = dot(H, e3);
      vec2 off = (u3 * p_L * p1 + v3 * (0.52 * p_L) * e2s + w3 * (0.52 * p_L) * e3s) * p_scale;
      vec2 g = e - (c + off);
      float gr = 0.62 * p_L * p_scale * (0.58 + 0.42 * p_gloss);
      float pulse = p_calm > 0.5
        ? 0.42 + 0.36 * sin(6.2831853 * U + float(i) * 1.9)
        : pow(max(0.0, (abs(w3) - 0.28) / 0.70), 1.5);
      float gs = max(gr * pulse, 1e-4);
      vec2 q = g / gs;
      float ax = abs(q.x), ay = abs(q.y);
      float ast = pow(ax, 0.54) + pow(ay, 0.54);
      float d = (ast - 0.92) * 0.28;
      float rr = length(q);
      float cov = fillw(d, 0.55);
      cov = max(cov, EDGE * 0.5 * halo(max(rr - 0.14, 0.0), 0.55));
      if (cov > 0.002 && cov > bestA) {
        float core = (1.0 - smoothstep(0.03, 0.52, rr));
        bestA = cov;
        best = vec4(mix(c1, c0, core), cov);
      }
    }
  }
  return best;
}`,
});

/** A pool of light on the floor under the ring: soft glow in soft themes, a solid flat patch in flat ones. */
export const podPool = defineShape({
  name: 'pod-pool',
  about: 'A pool of light on the floor where the pods turn: centre c0, outer edge c1, a ring band and glow in c2.',
  params: { power: 1.9, strength: 0.42, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv * vec2(1.0, 1.02));
  float d = r - 0.88;
  if (p_flat > 0.5) {
    float r2 = r / 0.66;
    float inside = (1.0 - smoothstep(0.12, 0.92, r2));
    vec3 col = mix(c1 * 0.50, c0 * 0.68, inside);
    return vec4(col, fillw((r2 - 0.86) * 0.66, 0.9));
  }
  float x = clamp(1.0 - r / 0.88, 0.0, 1.0);
  vec3 col = mix(c1, c0, x * x * 0.85 + 0.15);
  float ring = exp(-pow(abs((r - 0.50) / 0.16), 2.0));
  col = mix(col, c2, ring * 0.30);
  float a = pow(x, p_power) * p_strength * fillw(d, 0.9);
  return vec4(col, a);
}`,
});

/** The tall central stalk: a tapered stem with a flared root and a small collar under the hub, lit from the left. */
export const podStalk = defineShape({
  name: 'pod-stalk',
  about: 'A tapered upright stalk with a flared root, cylindrical shading and a glossy stripe.',
  params: { bend: 0.08, flare: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float f = clamp((q.y + SIZE.y) / max(2.0 * SIZE.y, 1e-4), 0.0, 1.0);
  float cx = p_bend * SIZE.x * 0.42 * sin(3.14159 * f) * (1.0 - 0.55 * f);
  float w = SIZE.x * (mix(0.25, 0.13, smoothstep(0.0, 0.58, f)) + 0.20 * p_flare * exp(-f * 9.0));
  float collar = f - 0.90;
  w += SIZE.x * 0.055 * exp(-collar * collar / 0.0016);
  // Round both ends off inside the quad so the stalk never touches its quad border.
  w *= sqrt(clamp(f / 0.06, 0.0, 1.0)) * sqrt(clamp((1.0 - f) / 0.05, 0.0, 1.0));
  float d = abs(q.x - cx) - w;
  float t = clamp((q.x - cx) / max(w, 1e-4), -1.0, 1.0);
  float lit = clamp(0.55 - 0.55 * t, 0.0, 1.0);
  vec3 col = mix(c1 * 0.70, c0, smoothstep(0.0, 1.0, lit + 0.10));
  float st = (t + 0.40) / 0.24;
  col = mix(col, c2, exp(-st * st) * 0.70);
  col = mix(col, c2, smoothstep(0.62, 1.0, t) * 0.32);
  return vec4(inked(col, d), fill(d));
}`,
});

/** The hub knob where the arms meet: a shaded bead with a groove and a small highlight. */
export const podHub = defineShape({
  name: 'pod-hub',
  about: 'A shaded hub bead with a groove ring, rim sheen and a specular spot.',
  params: { sheen: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = (r - 0.70) * max(SIZE.x, 1e-4);
  float nz = sqrt(max(0.0, 1.0 - (r / 0.72) * (r / 0.72)));
  vec3 N = normalize(vec3(uv.x / 0.70, uv.y / 0.70, nz * 0.9 + 0.12));
  vec3 L = normalize(vec3(-0.62, 0.58, 0.55));
  float diff = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c1 * 0.76, c0, smoothstep(0.12, 0.92, diff));
  col = mix(col, c2, pow(1.0 - clamp(nz, 0.0, 1.0), 2.0) * clamp(p_sheen, 0.0, 1.0) * 0.42);
  vec2 hq = uv - vec2(-0.32, 0.30);
  col = mix(col, c2, exp(-dot(hq, hq) / 0.017) * 0.6);
  float g = (r - 0.52) / 0.055;
  col = mix(col, c1 * 0.68, exp(-g * g) * 0.72);
  return vec4(inked(col, d), fill(d));
}`,
});
