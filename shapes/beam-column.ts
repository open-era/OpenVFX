// Shapes for a vertical teleport beam-out: the light column, the thin rings that travel up it,
// and the vertical body light-up flare as the character breaks into rising motes.
import { defineShape } from '../core/define.ts';

/**
 * A vertical column of light standing from the base (near the bottom of the quad) to the top.
 * `halfW` sets its half-width in uv (-1..1); `drop` (0..1) lowers it from the top down; `lift` (0..1)
 * pulls the bottom edge up to vanish at the top; `flutes` adds vertical energy ribs scrolling upward
 * at `flow` cycles over U; `flare` swells and brightens the lower body zone.
 * c0 is the hot core, c1 the main body, c2 the rim and outer halo.
 */
export const beamColumn = defineShape({
  name: 'beam-column',
  about: 'A vertical column of light that drops down, shines with rising vertical ribs, narrows to a thread and lifts away.',
  params: {
    halfW: 0.48,
    drop: 1,
    lift: 0,
    flutes: 4,
    flow: 3.5,
    flare: 0,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // h = 0 at character feet (leaving ample margin below for the base cap and soft glow), h = 1 at the top.
  float h = (uv.y + 0.70) / 1.70;
  float bot = max(1.0 - p_drop, p_lift);
  float vis = PIXEL > 0.0
    ? step(0.012, p_halfW) * step(bot, 0.96)
    : smoothstep(0.0, 0.014, p_halfW) * (1.0 - smoothstep(0.94, 0.995, bot));

  // Subtle waist swell around the character during dematerialisation, keeping straight vertical beam sides.
  float bodyBump = exp(-max(h - 0.16, 0.0) * max(h - 0.16, 0.0) * 16.0);
  float localW = p_halfW * (1.0 + 0.12 * p_flare * bodyBump);

  // Energy flutes across the column width, scrolling upward along h.
  float xn = clamp(abs(uv.x) / max(localW, 0.001), 0.0, 1.0);
  float ribFreq = max(floor(p_flutes + 0.5), 0.0);
  float ribPresence = smoothstep(0.25, 0.75, ribFreq);
  float rib = 0.5 + 0.5 * cos(xn * 3.14159265 * ribFreq);
  float stream = 0.5 + 0.5 * sin(h * 12.0 - U * p_flow * 6.2831853 + xn * 2.4 + PLAY * 6.2831853);
  float ribBoost = ribPresence * rib * (0.45 + 0.55 * stream);

  // Smooth rounded bottom cap so the beam lands and lifts cleanly; smooth arched top on flat themes
  // and soft sky fade on glowing themes.
  float capR = min(localW, 0.08);
  float below = max(bot + capR * 0.35 - h, 0.0);
  float dx = abs(uv.x) - max(localW - capR, 0.0);
  float dSide = abs(uv.x) - localW;
  float dBot = (bot - h) * 2.2;
  vec2 q = vec2(max(dx, 0.0), below * 2.2);
  float d = (q.x > 0.0 || q.y > 0.0) ? (length(q) - capR) : max(dSide, dBot);

  // Soft themes fade smoothly into the sky; flat themes end in a clean, subtly curved energy top (no spiky crown).
  float topEdge = 0.955 - 0.03 * xn * xn;
  float flatTop = fillw((h - topEdge) * 3.0, 0.12);
  float softTop = 1.0 - smoothstep(0.68, 0.99, h);
  float topMask = mix(flatTop, softTop, EDGE);

  // Semi-hollow energy interior in soft themes (brighter edges + core + flutes) so rising motes read clearly inside.
  float coreSpine = 1.0 - smoothstep(0.08, 0.52, xn);
  float edgeWall = smoothstep(0.58, 0.95, xn);
  float interiorAlpha = mix(0.64, 1.0, max(max(coreSpine * 0.85, edgeWall * 0.78), max(ribBoost * 0.75, p_flare * bodyBump * 0.65)));
  // Flat themes stay solid inside (no pixel checkerboard dithering), with clean vertical flute stripes.
  float bodyFill = fillw(d, max(localW * 1.35, 0.12)) * topMask * vis;
  float body = bodyFill * mix(1.0, interiorAlpha, EDGE);

  float quadFade = smoothstep(-0.99, -0.72, uv.y) * (1.0 - smoothstep(0.84, 0.99, abs(uv.x)));
  float softGlow = EDGE * p_bloom * 0.58 * halo(max(d, 0.0), max(localW * 0.9 + 0.14, 0.16)) * softTop * quadFade * vis;
  float a = max(body, softGlow);

  // Concentrated core when the beam narrows to a thread.
  float threadHot = 1.0 - smoothstep(0.06, 0.22, p_halfW);
  float flareHot = p_flare * bodyBump;
  float hot = clamp(coreSpine * 0.62 + ribBoost * 0.52 + flareHot * 0.5 + threadHot * 0.65, 0.0, 1.0);

  // Vivid flute striping in every theme: bright core ribs over primary body and secondary edge walls.
  float trough = ribPresence * (1.0 - rib) * 0.55;
  vec3 baseRgb = mix(c1, c2, clamp(edgeWall * 0.68 + trough, 0.0, 1.0));
  vec3 bodyRgb = mix(baseRgb, c0, hot);
  // Ink only along the side edges (not across the open top) and release ink as the beam narrows to a glowing thread.
  float inkAmt = smoothstep(0.06, 0.16, localW) * (1.0 - smoothstep(0.86, 0.95, h));
  bodyRgb = mix(bodyRgb, inked(bodyRgb, d), inkAmt);

  vec3 glowRgb = mix(c2, c1, halo(max(d, 0.0), max(localW * 0.55 + 0.1, 0.12)));
  vec3 rgb = mix(glowRgb, bodyRgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A thin elliptical ring seen in perspective, wrapping around a vertical column and travelling upward.
 * Uniform stroke thickness around the ellipse regardless of quad aspect; the front arc (uv.y < 0)
 * shines hotter (c0/c1) than the back arc (c2/c1) to give 3D depth around the beam.
 */
export const beamRing = defineShape({
  name: 'beam-ring',
  about: 'A thin perspective ring that wraps around a vertical beam column with a brighter front arc.',
  params: {
    radius: 0.82,
    width: 0.11,
    front: 0.42,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  // Compensate for wide elliptical quad aspect so the ring line has even visual thickness all round.
  float asp = max(ASPECT, 1.0);
  float metric = length(vec2(dir.x / asp, dir.y));
  float d = (r - p_radius) / max(metric, 1e-4);

  // Front half (uv.y < 0) is bolder and hotter than the back half so it wraps around the column.
  float frontMix = (1.0 - smoothstep(-0.2, 0.3, dir.y));
  float w = p_width * mix(1.0 - 0.22 * p_front, 1.0 + 0.18 * p_front, frontMix);
  float vis = smoothstep(0.0, 0.008, p_width);

  float line = stroke(d, w) * vis;
  float edgeFade = 1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.72 * halo(max(abs(d) - w, 0.0), w * 2.4 + 0.04) * edgeFade * vis;
  float a = max(line, glowA) * mix(1.0 - 0.25 * p_front, 1.0, frontMix);

  vec3 backRgb = mix(c2, c1, 0.5);
  vec3 frontRgb = mix(c1, c0, 0.75);
  vec3 rgb = mix(backRgb, frontRgb, frontMix);
  // Subtle dark outer edge on hard-edged themes so rings pop cleanly in front of the bright column.
  float outlineBand = (1.0 - EDGE) * smoothstep(w * 0.55, w * 0.98, abs(d));
  rgb = mix(rgb, INK, outlineBand * 0.55 * step(0.01, uStyle.z));
  return vec4(rgb, a);
}`,
});

/**
 * A radiant vertical light burst where the character's body lights up and stretches upward before breaking into motes.
 * Uses a soft cross-star flare with no heavy black outline so it reads as pure energy in every art style.
 */
export const beamFlare = defineShape({
  name: 'beam-flare',
  about: 'A radiant vertical star-flare where a character lights up inside a teleport beam before dissolving.',
  params: {
    rx: 0.65,
    ry: 0.85,
    cross: 0.55,
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float vis = smoothstep(0.0, 0.02, min(p_rx, p_ry));
  vec2 q = abs(uv) / max(vec2(p_rx, p_ry), vec2(0.001));
  // Four-pointed vertical energy star blended with an upright core oval.
  float oval = length(q) - 0.68;
  float star = (pow(max(q.x, 1e-4), 0.65) + pow(max(q.y, 1e-4), 0.65) - 0.92) * 0.55;
  float d = mix(oval, min(oval, star), clamp(p_cross, 0.0, 1.0)) * min(p_rx, p_ry);

  float body = fillw(d, max(p_rx * 1.1, 0.14)) * vis;
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * p_bloom * 0.78 * halo(max(d, 0.0), 0.32) * edgeFade * vis;
  float a = max(body, glowA);

  float core = 1.0 - smoothstep(0.0, 0.58, length(q));
  vec3 bodyRgb = mix(c1, c0, core);
  vec3 glowRgb = mix(c2, c1, halo(max(d, 0.0), 0.24));
  vec3 rgb = mix(glowRgb, bodyRgb, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
