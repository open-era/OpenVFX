// Custom shapes for nature.topiary-hedge-beast-clip:
// crossed steel garden shear blades with handle loops, pointed privet leaf flakes, and a razor-sharp snip star glint.
import { defineShape } from '../core/define.ts';

/**
 * Crossed garden-shear blades pivoted slightly left of center and pointing along +x,
 * complete with curved handle shanks, finger-grip loops, pivot rivet, and a sweeping cutting-edge bevel gleam.
 */
export const shearBlades = defineShape({
  name: 'shear-blades',
  about: 'Crossed steel garden shear blades with handle loops, pivot rivet, and a sweeping cutting-edge bevel gleam.',
  thin: '',
  params: { open: 0.48, gleam: 1.0, sweep: 0.5, length: 0.96, width: 0.165, room: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_room;
  vec2 piv = vec2(-0.14, 0.0);
  vec2 rel = q - piv;
  float ang = clamp(p_open, 0.015, 0.92);
  float ca = cos(ang);
  float sa = sin(ang);
  float len = max(p_length, 0.25);
  float wid = max(p_width, 0.06);

  // Upper blade (+ang): cutting edge on uLoc.y = 0, outer spine on uLoc.y > 0, handle crosses to uLoc.y < 0.
  vec2 uLoc = vec2(rel.x * ca + rel.y * sa, -rel.x * sa + rel.y * ca);
  float ut = clamp(uLoc.x / len, 0.0, 1.0);
  float uw = wid * (1.0 - pow(ut, 1.5));
  float dUpBlade = max(max(-uLoc.x - 0.04, uLoc.x - len), max(-uLoc.y, uLoc.y - uw));
  // Tapered shank from pivot to handle ring
  float uShankT = clamp(-uLoc.x / 0.36, 0.0, 1.0);
  vec2 uShankP = vec2(clamp(uLoc.x, -0.36, 0.0), -0.105 * uShankT);
  float dUpShank = length(uLoc - uShankP) - wid * 0.24;
  // Open oval finger-grip ring at back of handle
  vec2 uLoopP = (uLoc - vec2(-0.48, -0.125)) * vec2(0.88, 1.15);
  float dUpLoop = abs(length(uLoopP) - 0.105) - 0.036;
  float dUp = min(dUpBlade, min(dUpShank, dUpLoop));

  // Lower blade (-ang): mirrored across y so cutting edge is on ly = 0, spine on ly > 0, handle on ly < 0.
  vec2 lLoc = vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca);
  float ly = -lLoc.y;
  float lt = clamp(lLoc.x / len, 0.0, 1.0);
  float lw = wid * (1.0 - pow(lt, 1.5));
  float dLoBlade = max(max(-lLoc.x - 0.04, lLoc.x - len), max(-ly, ly - lw));
  float lShankT = clamp(-lLoc.x / 0.36, 0.0, 1.0);
  vec2 lShankP = vec2(clamp(lLoc.x, -0.36, 0.0), -0.105 * lShankT);
  float dLoShank = length(vec2(lLoc.x, ly) - lShankP) - wid * 0.24;
  vec2 lLoopP = (vec2(lLoc.x, ly) - vec2(-0.48, -0.125)) * vec2(0.88, 1.15);
  float dLoLoop = abs(length(lLoopP) - 0.105) - 0.036;
  float dLo = min(dLoBlade, min(dLoShank, dLoLoop));

  float dPivot = length(rel) - wid * 0.46;
  float dRivet = length(rel) - wid * 0.22;
  float dAll = min(min(dUp, dLo), dPivot);

  // Honed cutting-edge bevel bands and travelling specular glint wave along both blades.
  float bevelUp = smoothstep(wid * 0.56, 0.0, abs(uLoc.y))
    * smoothstep(-0.02, 0.06, uLoc.x) * smoothstep(len + 0.02, len * 0.88, uLoc.x)
    * (1.0 - smoothstep(-0.01, 0.03, dUpBlade));
  float bevelLo = smoothstep(wid * 0.56, 0.0, abs(ly))
    * smoothstep(-0.02, 0.06, lLoc.x) * smoothstep(len + 0.02, len * 0.88, lLoc.x)
    * (1.0 - smoothstep(-0.01, 0.03, dLoBlade));
  float gUp = exp(-pow(abs((ut - p_sweep) * 4.4), 2.0)) * bevelUp;
  float gLo = exp(-pow(abs((lt - p_sweep) * 4.4), 2.0)) * bevelLo;
  float glint = clamp((max(gUp, gLo) * 1.2 + 0.28 * max(bevelUp, bevelLo)) * p_gleam, 0.0, 1.0);

  // Distinct handle tint (c0) vs steel blade body (mix c0->c1) vs honed cutting edge (c1) vs specular gleam/rivet (c2).
  float onUpper = (1.0 - smoothstep(-0.015, 0.015, dUp));
  float onHandle = (1.0 - smoothstep(-0.02, 0.02, min(min(dUpShank, dUpLoop), min(dLoShank, dLoLoop))))
    * smoothstep(-0.01, 0.03, min(dUpBlade, dLoBlade));
  vec3 steel = mix(mix(c0, c1, 0.16), mix(c0, c1, 0.36), onUpper);
  float bevel = max(bevelUp, bevelLo * (1.0 - onUpper * 0.55));
  vec3 col = mix(steel, c1, clamp(0.18 + bevel * 0.85, 0.0, 1.0));
  col = mix(col, mix(c0, c1, 0.14), onHandle * 0.78);
  col = mix(col, c2, clamp(glint * 0.94, 0.0, 1.0));

  // Crisp overlap seam where the upper blade crosses over the lower blade.
  float seam = (1.0 - smoothstep(0.0, 0.03, abs(dUp))) * (1.0 - smoothstep(-0.015, 0.015, dLo));
  col = mix(col, col * 0.48, seam * 0.62);

  // Pivot rivet bolt gleaming in c2.
  float rivetMask = (1.0 - smoothstep(-0.01, 0.02, dRivet));
  col = mix(col, c2, rivetMask * 0.94);

  float rimFade = smoothstep(p_room * 0.96, p_room * 0.72, max(abs(q.x), abs(q.y)));
  float a = max(fill(dAll), EDGE * 0.48 * clamp(p_gleam, 0.35, 1.5) * halo(max(dAll, 0.0), 0.11) * rimFade);
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * A crisp pointed privet leaf shard (exact vesica SDF) with a lighter central midrib vein.
 */
export const leafFlake = defineShape({
  name: 'leaf-flake',
  about: 'A pointed garden leaf flake with a central midrib vein and stem highlight.',
  params: { aspect: 0.54, midrib: 0.75, room: 1.34 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_room;
  float b = 0.78;
  float h = b * clamp(p_aspect, 0.32, 0.78);
  float rad = (b * b + h * h) / (2.0 * h);
  float off = rad - h;
  vec2 p = abs(q);
  float d = (p.y * b < (p.x - b) * off)
    ? length(p - vec2(b, 0.0))
    : length(p - vec2(0.0, -off)) - rad;

  float vein = (1.0 - smoothstep(0.0, 0.085, abs(q.y))) * smoothstep(b * 0.92, 0.06, abs(q.x)) * p_midrib;
  float halfLit = smoothstep(-h * 0.85, h * 0.85, q.y) * 0.45;
  vec3 col = mix(c0, c1, clamp(halfLit + vein * 0.62, 0.0, 1.0));
  float stem = (1.0 - smoothstep(0.0, 0.24, length(q - vec2(-b * 0.72, 0.0))));
  col = mix(col, c2, stem * 0.5);

  float rimFade = smoothstep(p_room * 0.96, p_room * 0.74, max(abs(q.x), abs(q.y)));
  float a = max(fill(d), EDGE * 0.34 * halo(max(d, 0.0), 0.11) * rimFade);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A razor-thin horizontal slash ray crossed with a sharp vertical star glint at the shear pinch point.
 */
export const snipGlint = defineShape({
  name: 'snip-glint',
  about: 'An elongated 4-point metallic snip star with a long horizontal cut ray and crisp cross flare.',
  params: { stretch: 3.8, gleam: 1.0, room: 1.48 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_room;
  float ax = abs(q.x);
  float ay = abs(q.y);
  float st = max(p_stretch, 1.6);
  float rH = ax / 0.98 + ay * st;
  float rV = ax * (st * 0.85) + ay / 0.56;
  float star = min(rH, rV);
  float d = (star - 0.84) * 0.38;

  float hot = (1.0 - smoothstep(0.0, 0.58, star));
  vec3 col = mix(c0, c1, clamp(1.0 - star * 0.72, 0.0, 1.0));
  col = mix(col, c2, hot);

  float rimFade = smoothstep(p_room * 0.95, p_room * 0.68, max(ax, ay));
  float a = max(fill(d), EDGE * 0.65 * clamp(p_gleam, 0.3, 1.8) * halo(max(d, 0.0), 0.1) * rimFade);
  return vec4(inked(col, d), a);
}`,
});
