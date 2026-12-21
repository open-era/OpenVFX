import { defineShape } from '../core/define.ts';

export const starVista = defineShape({
  name: 'star-vista',
  about: 'Deep space above a glowing curved star sea, seen through a window pane.',
  params: { horizon: 0.26, curl: 0.26, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  // Rounded card that fills the window quad; the canopy frame covers its border.
  vec2 e = abs(q) - vec2(ASPECT - 0.23, 0.77);
  float dCard = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.16;
  float limb = p_horizon - p_curl * uv.x * uv.x;
  float below = limb - q.y;
  // Slow nebula banks shaped by this play's seed.
  vec2 g = q * 0.31 + vec2(p_phase * 4.7, p_phase * 2.3);
  float cloudA = fbm(g * vec2(1.7, 2.4) + vec2(1.3, 0.6));
  float cloudB = fbm(g * vec2(3.4, 4.1) + vec2(7.2, 5.2));
  float sea = fillw(-below, 0.22);
  float high = smoothstep(limb, 1.0, q.y);
  float deep = smoothstep(0.0, 1.7, below);
  vec3 space = mix(c1 * 0.72, c1 * 0.34, high);
  space = mix(space, c0 * 0.78, EDGE * 0.30 * cloudA * (0.2 + 0.8 * high));
  vec3 seaCol = mix(c1 * 0.95, c0 * 0.85, 0.16 + 0.22 * cloudA);
  seaCol = mix(seaCol, c2 * 0.95, 0.50 * smoothstep(0.44, 0.80, cloudB) * (0.45 + 0.55 * cloudA));
  seaCol *= (0.62 + 0.46 * cloudA) * (1.0 - 0.35 * deep);
  seaCol = mix(seaCol, mix(c0, c2, 0.34) * 0.92, 0.55 * halo(max(below, 0.0), 0.58));
  vec3 col = mix(space, seaCol, sea);
  float rim = halo(abs(below), 0.30);
  col = mix(col, c2, 0.40 * rim);
  col = mix(col, mix(c0, c2, 0.55), clamp(EDGE * 0.55 * rim + stroke(below, 0.016) * 0.88, 0.0, 0.92));
  return vec4(col, fillw(dCard, 0.25));
}`,
});

export const cockpitPane = defineShape({
  name: 'cockpit-pane',
  about: 'A steady machined cockpit canopy frame, centre post and static glass reflections.',
  params: { border: 0.15, slant: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float b = p_border;
  float OUT = 0.06;
  float yb = -1.0 + OUT + b;
  float yt = 1.0 - OUT - b;
  float wb = ASPECT - OUT - b;
  float wt = wb - p_slant * 0.32 * wb;
  float k = (wb - wt) / max(0.01, yt - yb);
  float hw = wb - k * (q.y - yb);
  float cs = inversesqrt(1.0 + k * k);
  float dSide = (abs(q.x) - hw) * cs;
  float dAp = max(dSide, max(q.y - yt, yb - q.y));
  vec2 eo = abs(q) - vec2(ASPECT - OUT, 1.0 - OUT);
  float dOut = max(eo.x, eo.y);
  float dFrame = max(-dAp, dOut);
  // Centre mullion joining the header and the sill.
  float mw = b * 0.30;
  float dMull = max(abs(q.x) - mw, max(q.y - yt, yb - q.y));
  float mull = fillw(dMull, 0.12);
  float fr = max(fillw(dFrame, 0.12), mull);
  float ap = fillw(dAp, 0.18);
  // Steady key light from the upper left of the cabin.
  vec2 n = normalize(q / vec2(ASPECT, 1.0) + vec2(1e-4, 0.0));
  float key = 0.5 + 0.5 * dot(n, vec2(-0.58, 0.81));
  vec3 metal = mix(c1 * 0.95, c0 * 0.88, 0.10 + 0.24 * key);
  // Soft rubber gasket hugging the glass.
  float gW = b * 0.22;
  float gasket = clamp(fillw(dAp - gW, 0.12) - fillw(dAp, 0.12), 0.0, 1.0);
  metal = mix(metal, c1 * 0.30, 0.90 * gasket);
  // Polished bevel just outside the gasket.
  float bevel = clamp(fillw(dAp - b * 0.38, 0.12) - fillw(dAp - b * 0.24, 0.12), 0.0, 1.0);
  metal = mix(metal, mix(c0, c2, 0.62) * 0.96, bevel * (0.24 + 0.50 * key));
  // Satin band inside the outer rim.
  float rimBand = clamp(fillw(dOut + 0.030, 0.12) - fillw(dOut + 0.008, 0.12), 0.0, 1.0);
  metal = mix(metal, mix(c0, c2, 0.5) * 0.92, rimBand * (0.20 + 0.44 * key));
  // Fasteners on the sill and header, and along both side posts.
  vec2 aq = vec2(abs(q.x), q.y);
  float r = b * 0.20;
  float sy1 = mix(yb, yt, 0.30);
  float sy2 = mix(yb, yt, 0.70);
  float sx1 = ((ASPECT - OUT) + wb - k * (sy1 - yb)) * 0.5;
  float sx2 = ((ASPECT - OUT) + wb - k * (sy2 - yb)) * 0.5;
  float bd = min(
    min(length(aq - vec2(0.62 * (ASPECT - OUT), -1.0 + OUT + b * 0.5)), length(aq - vec2(0.58 * wt, 1.0 - OUT - b * 0.5))),
    min(length(aq - vec2(sx1, sy1)), length(aq - vec2(sx2, sy2)))
  ) - r;
  metal = mix(metal, c1 * 0.25, fillw(bd, 0.12));
  metal = mix(metal, mix(c0, c2, 0.45) * 0.9, fillw(bd + r * 0.52, 0.12) * 0.9);
  // Side-lit surface of the centre post.
  vec3 bar = mix(c1 * 0.88, mix(c0, c2, 0.32) * 0.9, 0.14 + 0.28 * smoothstep(-mw, mw, q.x));
  bar = mix(bar, c1 * 0.32, fillw(abs(q.x) - mw * 0.58, 0.12) * 0.75);
  metal = mix(metal, bar, mull);
  // Steady glass reflections: two diagonal streaks that sit differently on each play.
  float soft = smoothstep(0.15, 0.5, EDGE);
  float su = q.x * 0.55 + q.y * 0.835;
  float sv = q.x * 0.835 - q.y * 0.55;
  float off = (p_phase - 0.5) * 0.34;
  float wA = 0.062 * max(0.0, 1.0 - pow(abs(sv - 0.12) / 1.35, 2.0));
  float wB = 0.022 * max(0.0, 1.0 - pow(abs(sv + 0.28) / 1.2, 2.0));
  float aA = fillw(abs(su - 0.30 - off) - wA, 0.2);
  float aB = fillw(abs(su - 0.52 - off * 0.7) - wB, 0.2);
  float sheen = max(aA, aB) * ap * (1.0 - mull);
  vec3 sheenCol = mix(mix(c2, c1, 0.25), mix(c2, c0, 0.45), aA);
  float sheenA = mix(1.0, 0.17, soft);
  vec3 frameCol = inked(metal, dFrame);
  float a = max(fr, sheen * sheenA);
  return vec4(mix(sheenCol, frameCol, fr), a);
}`,
});
