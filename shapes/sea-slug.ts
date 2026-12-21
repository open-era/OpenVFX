import { defineShape } from '../core/define.ts';

/**
 * Side view in mantle coordinates. The travelling bend carries the whole animal,
 * including the spotted hem, rhinophores and the fan of gills on its back.
 * `part` -1 draws the whole animal in one layer (the original drawing); 0 draws the body and its skin details;
 * 1 the gill rosette; 2 the paired clubbed feelers. The split parts composite back to the single drawing, so the
 * animal can stand upright in space with its back and head parts on layers of their own.
 */
export const seaSlug = defineShape({
  name: 'sea-slug-mantle',
  about: 'A spotted nudibranch with a waving skirt, clubbed feelers and a spreading branchial rosette.',
  params: { phase: 0, flex: 0.08, plume: 1, horns: 1, spots: 1, part: -1 },
  glsl: `float slugTwig(vec2 pt, vec2 root, vec2 tip, float base, float endRadius) {
  vec2 v = tip - root;
  float t = clamp(dot(pt - root, v) / dot(v, v), 0.0, 1.0);
  return length(pt - root - t*v) - mix(base, endRadius, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  // The rosette rides one point of the back rather than bending each feather with the skin.
  float bendX = mix(q.x,-0.285,smoothstep(0.11,0.34,q.y)*(1.0-smoothstep(0.04,0.28,q.x)));
  q.y -= p_flex * (0.7 - 0.42*bendX) * sin(5.0*bendX - p_phase) + 0.065*q.x;
  float x = q.x;
  float hem = p_flex * 0.32 * sin(23.0*x - p_phase);
  float t = clamp((x + 0.87) / 1.43, 0.0, 1.0);
  float foot = slugTwig(q, vec2(-0.87,-0.125), vec2(0.59,-0.105), 0.012, 0.156);
  float head = length(q - vec2(0.61,0.004)) - 0.21;
  float mantle = slugTwig(q - vec2(0.0,hem), vec2(-0.79,-0.09), vec2(0.5,0.055), 0.026, 0.206);
  mantle -= 0.1*sin(3.14159*t);
  float body = min(foot, min(head, mantle));
  float gillBranch = 1.0;
  float gillTips = 1.0;
  for (int i=0; i<5; i++) {
    float a = float(i) - 2.0;
    vec2 root = vec2(-0.285,0.095);
    vec2 dir = vec2(a*0.112-0.075+p_flex*sin(p_phase+a*0.55), 0.425-a*a*0.046) * p_plume;
    vec2 tip = root + dir;
    gillBranch = min(gillBranch, slugTwig(q, root, tip, 0.042, 0.054));
    gillTips = min(gillTips, slugTwig(q, tip-dir*0.32, tip, 0.057, 0.031));
  }
  float hornBranch = 1.0;
  float hornTips = 1.0;
  for (int i=0; i<2; i++) {
    float side = float(i);
    vec2 root = vec2(0.414+0.19*side,0.14);
    vec2 dir = vec2(0.155*side-0.047+p_flex*0.42*cos(p_phase+side),0.39-0.08*side) * p_horns;
    vec2 tip = root + dir;
    hornBranch = min(hornBranch, slugTwig(q, root, tip, 0.046,0.026));
    hornTips = min(hornTips, slugTwig(q, tip-dir*0.28, tip, 0.059,0.037));
  }
  float branch = min(gillBranch, hornBranch);
  float tips = min(gillTips, hornTips);
  float d = min(body, min(branch,tips));
  // The skin details all belong to the mantle: trim along the hem, freckles down the back and the dark eye patch.
  vec3 skin = mix(c1,c0,smoothstep(-0.2,0.13,q.y));
  float trim = abs(mantle + 0.042) - 0.024;
  skin = mix(skin,c2,fillw(trim,0.06) * (1.0-smoothstep(0.46,0.68,x)));
  float freckles = 1.0;
  for (int i=0; i<7; i++) {
    float n = float(i);
    vec2 center = vec2(-0.52+0.152*n,-0.03+0.015*n+0.061*cos(3.14159*n));
    freckles = min(freckles, length(q-center) - (0.037+0.012*sin(n*1.45))*p_spots);
  }
  skin = mix(skin,c2,fillw(freckles,0.06));
  skin = mix(skin,c1,fillw(length(q-vec2(0.682,0.05))-0.045,0.05));
  if (p_part < -0.5) {
    vec3 col = mix(c1,c2,fillw(tips,0.075));
    col = mix(col,skin,fillw(body,0.22));
    return vec4(inked(col,2.8*d), fillw(d,0.18));
  }
  // Split layers: the body carries the skin and its details; the gill rosette and the paired feelers stand on
  // layers of their own behind it. The union outline stays on the outer edges of the combined animal.
  if (p_part < 0.5) return vec4(inked(skin, 2.8*d), fillw(body, 0.22));
  float limb = p_part < 1.5 ? min(gillBranch, gillTips) : min(hornBranch, hornTips);
  float clubs = p_part < 1.5 ? gillTips : hornTips;
  vec3 hide = mix(c1,c2,fillw(clubs,0.075));
  return vec4(inked(hide, 2.8*d), fillw(limb, 0.18));
}`,
});
