// Shapes for the bottle star sweep: a shaded upright glass bottle and a single-draw specular star highlight with a
// horizontal lens flare. Both colours come from the layer (c0, c1, c2), never fixed values.
import { defineShape } from '../core/define.ts';

/**
 * An upright glass bottle: flat base, straight body, smooth shoulders, narrow neck and a slight flared lip.
 * c0 is the glass body, c1 the bright vertical sheen band and lip, c2 the rim light, neck ring and base thickness.
 * neck is the neck width relative to the body, lip the flare of the mouth, gloss scales the specular bands,
 * open scales the bottle about its centre inside its quad (0 closes it away).
 */
export const bottleGlass = defineShape({
  name: 'bottle-glass',
  about: 'An upright glass bottle with neck, shoulder, body and base: c0 glass body, c1 sheen, c2 rim light.',
  params: { neck: 0.34, lip: 0.09, gloss: 1, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float live = step(0.015, p_open);
  vec2 q = uv / max(p_open, 0.001);
  float y = q.y;
  // u-height along the profile: 0 at the flat base, 1 at the mouth.
  float t = clamp((y + 0.88) / 1.78, 0.0, 1.0);
  float shoulder = smoothstep(0.56, 0.88, t);
  float prof = mix(1.0, p_neck, shoulder) + p_lip * smoothstep(0.94, 1.0, t);
  float halfW = 0.84 * prof;
  float d = max(abs(q.x) - halfW, abs(y - 0.01) - 0.89);
  float nx = clamp(q.x / max(halfW, 0.001), -1.0, 1.0);
  float edge = 1.0 - smoothstep(0.84, 0.99, length(uv));

  // Reflection band left of centre, rim light on both shoulders, a bright lip, a neck ring and a thick base.
  float bandX = (1.0 - smoothstep(0.0, 0.19, abs(nx + 0.40))) * (1.0 - smoothstep(0.88, 0.98, t)) * smoothstep(0.03, 0.12, t);
  float rimR = smoothstep(0.72, 0.90, nx) * (1.0 - smoothstep(0.94, 1.0, nx));
  float rimL = smoothstep(0.78, 0.93, -nx) * (1.0 - smoothstep(0.95, 1.0, -nx));
  float lipBand = smoothstep(0.905, 0.945, t) * (1.0 - smoothstep(0.975, 0.995, t));
  float neckRing = (1.0 - smoothstep(0.0, 0.014, abs(t - 0.862))) * 0.8;
  float baseBand = 1.0 - smoothstep(0.0, 0.075, t);
  float shade = smoothstep(0.55, 1.0, abs(nx));

  // Soft theme: smooth glass shading.
  vec3 softCol = mix(c0, c0 * 0.72, shade);
  softCol = mix(softCol, c1, 0.18 * smoothstep(0.05, 0.86, t));
  softCol = mix(softCol, c1, 0.86 * bandX * p_gloss);
  softCol = mix(softCol, c2, 0.75 * rimR * p_gloss);
  softCol = mix(softCol, c2, 0.40 * rimL * p_gloss);
  softCol = mix(softCol, c1, 0.65 * lipBand);
  softCol = mix(softCol, c2, neckRing);
  softCol = mix(softCol, c2, 0.55 * baseBand);

  // Flat themes: the same bands cut as solid cartoon shapes.
  vec3 crispCol = mix(c0, c0 * 0.78, step(0.72, abs(nx)));
  crispCol = mix(crispCol, c1, step(0.42, bandX) * step(0.22, p_gloss));
  crispCol = mix(crispCol, c2, step(0.55, rimR) * step(0.22, p_gloss));
  crispCol = mix(crispCol, c1, step(0.30, lipBand));
  crispCol = mix(crispCol, c2, step(0.35, neckRing));
  crispCol = mix(crispCol, c2, step(0.55, baseBand));

  vec3 col = mix(crispCol, softCol, smoothstep(0.08, 0.35, EDGE));
  float body = fill(d) * live;
  float glowA = EDGE * 0.34 * halo(max(d, 0.0), 0.16) * edge * live;
  float cov = max(body, glowA);
  vec3 filled = inked(col, d);
  vec3 rgb = mix(c2, filled, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * A multi-point specular star highlight: concave needle rays out of a hot hub, a horizontal lens flare through the
 * centre and a soft halo on soft themes, so one star costs one layer.
 * c0 is the ray shaft and flare body, c1 the hot core and hub, c2 the ray tips and flare ends.
 * rays is the point count, reach the ray length, width the ray thickness, hub the centre disc, streak the
 * half-length of the flare, pinch the ray concavity, bloom the soft halo, scale grows or shrinks the star inside
 * its quad (0 closes it away).
 */
export const starGlint = defineShape({
  name: 'star-glint',
  about: 'A sharp multi-point star highlight with a hot hub, horizontal lens flare and soft halo.',
  params: { rays: 4, reach: 0.86, width: 0.14, hub: 0.17, streak: 0.78, pinch: 0.62, bloom: 0.9, scale: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  vec2 q = uv / sc;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) / sc;
  float r = length(q);
  float n = max(3.0, floor(p_rays + 0.5));
  float sector = 6.2831853 / n;
  float a = mod(atan(q.y, q.x) + sector * 0.5 + 6.2831853, sector) - sector * 0.5;
  float along = r * cos(a);
  float across = r * abs(sin(a));

  // Concave needle ray: full width near the hub, tapering smoothly to a point at reach.
  float len = max(p_reach, 0.001);
  float uRay = clamp(along / len, 0.0, 1.0);
  float inv = 1.0 - uRay;
  float shapeW = inv * mix(1.0, inv * inv, p_pinch);
  float minW = PIXEL > 0.0 ? 0.68 * px * smoothstep(0.0, 0.22, inv) : 0.0;
  float halfW = max(p_width * shapeW, minW);
  float dx = along - len;
  float dy = across - halfW;
  float dRay = length(vec2(max(dx, 0.0), max(dy, 0.0))) + min(max(dx, dy), 0.0);
  float dHub = r - p_hub;
  float k = max(p_hub * 0.5, 0.02);
  float h = clamp(0.5 + 0.5 * (dHub - dRay) / k, 0.0, 1.0);
  float dStar = mix(dHub, dRay, h) - k * h * (1.0 - h);

  // Horizontal anamorphic flare across the centre, widest at the hub and tapering to needle ends.
  float sl = max(p_streak, 0.001);
  float sx = abs(q.x);
  float flareHalf = p_width * 0.62 * max(0.0, 1.0 - sx / sl) + 0.004 * (1.0 - smoothstep(0.72, 1.0, sx / sl));
  float dFlare = max(sx - sl, abs(q.y) - flareHalf);

  float d = min(dStar, dFlare);
  float live = step(1.4 * px, max(p_reach, p_hub) + p_streak * 0.15);
  float aStar = fillw(dStar, max(p_width * 2.1, 0.07));
  float aFlare = fillw(dFlare, 0.06);
  float body = max(aStar, aFlare) * live;
  float edgeFade = 1.0 - smoothstep(0.8, 0.95, length(uv));
  float glowA = EDGE * p_bloom * 0.5 * halo(max(d, 0.0), 0.085) * edgeFade * live;
  float cov = max(body, glowA);

  float tRad = clamp(r / len, 0.0, 1.0);
  vec3 softRay = mix(c1, c0, smoothstep(0.04, 0.26, tRad));
  softRay = mix(softRay, c2, smoothstep(0.38, 0.78, tRad));
  vec3 crispRay = mix(c1, c0, step(0.24, tRad));
  crispRay = mix(crispRay, c2, step(0.62, tRad));
  vec3 rayCol = mix(crispRay, softRay, smoothstep(0.08, 0.35, EDGE));

  float tFlare = clamp(sx / sl, 0.0, 1.0);
  vec3 flareCol = mix(c1, mix(c0, c2, 0.55), smoothstep(0.08, 0.92, tFlare));
  vec3 baseCol = mix(flareCol, rayCol, clamp(aStar / max(aStar + aFlare, 0.0001), 0.0, 1.0));

  float localW = max(halfW, p_hub * (1.0 - smoothstep(0.0, 0.25, tRad)));
  float inkD = d * max(1.0, 0.14 / max(localW, 0.02));
  vec3 filled = inked(baseCol, inkD);
  vec3 glowCol = mix(c0, c2, smoothstep(0.22, 0.76, tRad));
  vec3 rgb = mix(glowCol, filled, clamp(body / max(cov, 0.0001), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
