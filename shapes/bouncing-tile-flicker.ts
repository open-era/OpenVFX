// Shapes for shadow.bouncing-tile-flicker: the 3D beveled UI tile slab that bounces above the floor,
// and the rounded-square cast shadow it throws on the floor from a flickering lamp.
import { defineShape } from '../core/define.ts';

/**
 * A rounded-square UI tile drawn as a solid 3D slab facing the viewer: a painted front face with an inset
 * panel and bevel, an extruded thickness edge on the lower right, a diagonal glint that sweeps across the face,
 * and highlights that brighten or dim with the flickering lamp (p_flick).
 */
export const tileSlab = defineShape({
  name: 'bouncing-tile-slab',
  about: 'Rounded-square UI tile slab with a painted face, inset panel, bevel, extruded side thickness and a sweeping glint.',
  params: {
    thick: 0.85,
    round: 0.28,
    panel: 0.6,
    glint: -1.6,
    flick: 1,
    solid: 0,
  },
  glsl: `float sdSlab(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float fl = clamp(p_flick, 0.0, 1.0);
  float th = clamp(p_thick, 0.0, 1.0);
  float rn = clamp(p_round, 0.04, 0.42);
  float pn = clamp(p_panel, 0.0, 1.0);
  float gl = clamp(p_glint, -2.2, 2.2);

  // Front face sits up-left of the quad so the extruded thickness reads on the lower right.
  vec2 rq = vec2(0.72, 0.72);
  vec2 fc = vec2(-0.06, 0.06);
  vec2 ext = vec2(0.17, -0.19) * th;
  vec2 q = uv - fc;

  // Swept rounded box: exact silhouette of the front face carried back along the slab thickness.
  float sweep = clamp(dot(q, ext) / max(dot(ext, ext), 1e-4), 0.0, 1.0);
  float dSil = sdSlab(q - ext * sweep, rq, rn);
  float dFront = sdSlab(q, rq, rn);

  // Front face frame: bright top-left falling toward a deeper bottom-right, dimmed by the lamp flicker.
  float grad = clamp((-q.x + q.y) * 0.58 + 0.5, 0.0, 1.0);
  vec3 faceCol = mix(c0 * 0.64, c0, grad) * mix(0.8, 1.0, fl);

  // Extruded thickness edge on the lower right of the slab.
  float sideGrad = clamp((uv.y + 0.86) * 0.58, 0.0, 1.0);
  vec3 sideCol = mix(c1 * 0.42, c1, sideGrad) * mix(0.84, 1.0, fl);

  // Inset panel of the UI tile face: the second colour field inside the frame.
  float inset = mix(0.56, 0.8, pn);
  float dPanel = sdSlab(q, rq * inset, max(rn * inset, 0.04));
  vec3 panelCol = mix(c2 * 0.52, c2 * 0.94, 0.25 + 0.75 * grad) * mix(0.82, 1.0, fl);

  // Wide secondary frame rim just inside the face edge, plus a bevel gleam along the upper-left rim and a rim
  // around the inset panel.
  float rimSide = smoothstep(-0.35, 0.6, (-q.x + q.y) * 0.7071);
  float frameRim = fillw(abs(dFront + 0.105) - 0.045, 0.06);
  float bevel = fillw(abs(dFront + 0.045) - 0.018, 0.025) * rimSide;
  float bord = fillw(abs(dPanel + 0.035) - 0.016, 0.025);

  // Diagonal specular band sweeping across the face.
  float diag = q.x * 0.72 - q.y * 0.72;
  float band = fillw(abs(diag - gl) - 0.06, 0.1) * fillw(dPanel, 0.04);

  vec3 col = sideCol;
  col = mix(col, faceCol, fillw(dFront, 0.04));
  col = mix(col, c1 * mix(0.72, 1.0, fl), clamp(frameRim * 0.55, 0.0, 0.8));
  col = mix(col, panelCol, fillw(dPanel, 0.04));
  col = mix(col, c1, clamp(bord * mix(0.3, 0.78, fl), 0.0, 1.0));
  col = mix(col, c1, clamp(bevel * mix(0.4, 0.9, fl), 0.0, 1.0) * 0.85);
  col = mix(col, c1, clamp(band * mix(0.22, 0.5, fl), 0.0, 0.8) * 0.7);

  float a = fill(dSil);
  return vec4(inked(col, dSil), a);
}`,
});

/**
 * Ground-space cast shadow of the bouncing tile slab: a rounded-square footprint sheared along the light
 * direction, with an accent penumbra fringe around a deeper umbra. The lamp flicker (p_flick) breathes the
 * silhouette and its weight; height softens and thins it as the tile rises.
 */
export const tileCastShadow = defineShape({
  name: 'bouncing-tile-cast-shadow',
  about: 'Rounded-square cast shadow on the floor from the bouncing tile, sheared by the light and flickering with it.',
  params: {
    solid: 0,
    height: 0.3,
    flick: 1,
    soft: 0.55,
    skew: 0.3,
  },
  glsl: `float sdShade(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float flatK = clamp(p_solid, 0.0, 1.0);
  float h = clamp(p_height, 0.0, 1.0);
  float fl = clamp(p_flick, 0.0, 1.0);
  float sf = clamp(p_soft, 0.0, 1.0);
  float sk = clamp(p_skew, -1.4, 1.4);

  // Shear the far edge along the light direction: the upright plate projects as a skewed footprint.
  vec2 q = uv;
  q.x -= sk * 0.32 * (q.y + 0.12);
  // Flicker breathes the silhouette a little.
  float breathe = 1.0 + 0.07 * (fl - 0.6);
  vec2 rq = vec2(0.66 * mix(1.0, 1.06, h), 0.58) * breathe;
  float d = sdShade(q, rq, 0.22);

  float pen = mix(0.05, 0.19, sf) * mix(0.82, 1.22, h) * mix(0.92, 1.12, fl) * mix(1.0, 0.56, flatK);
  float umbraW = mix(0.16, 0.06, h) * mix(0.75, 1.15, sf);

  // Coverage: crisp body; feathered penumbra only in soft themes; solid blocks in flat themes.
  float body = fillw(d, mix(0.05, 0.1, sf));
  float feather = halo(max(d, 0.0), pen) * EDGE * (1.0 - flatK) * (0.45 + 0.38 * fl);
  float softA = clamp(max(body * mix(0.6, 0.94, fl) * mix(1.0, 0.74, h), feather), 0.0, 0.95);
  float a = mix(softA, body, flatK);

  // Colour: accent penumbra fringe thinning into the dark umbra, with a thin primary bounce-light rim.
  float t = clamp(-d / max(pen, 1e-3), 0.0, 1.0);
  float core = fillw(d + umbraW, 0.06);
  vec3 deepCol = mix(c0 * mix(0.2, 0.36, flatK), c0 * mix(0.46, 0.72, flatK), core * mix(0.7, 0.95, fl));
  vec3 rimCol = mix(c1, c0, mix(0.4, 0.24, flatK));
  vec3 col = mix(rimCol, deepCol, smoothstep(0.0, 1.0, t));
  float bounce = fillw(abs(d + umbraW * 0.55) - 0.022, 0.03) * mix(0.28, 0.62, fl);
  col = mix(col, c2, clamp(bounce, 0.0, 0.8) * mix(0.32, 0.62, flatK));
  col *= mix(0.76, 1.0, fl);
  return vec4(col, a);
}`,
});
