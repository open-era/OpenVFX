import { defineShape } from '../core/define.ts';

const basin = `float basinDistance(vec2 q) {
  vec2 b = abs(q) - vec2(0.73, 0.51);
  return length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.12;
}`;

export const developingTray = defineShape({
  name: 'sepia-developing-tray',
  about: 'Rolled lip, recessed well and moulded finger grips of a darkroom bath.',
  params: { lip: 0.09, rimOnly: 0, shade: 1 },
  glsl: `${basin}
vec4 shape(vec2 uv) {
  float d = basinDistance(uv);
  float edge = d - p_lip;
  float z = d / p_lip;
  float gleam = 0.5 + 0.5 * sin(4.0 * uv.x - 3.0 * uv.y);
  vec3 enamel = mix(c1, c0, 0.18 + 0.62 * gleam);
  enamel *= 0.45 + 0.5 * smoothstep(0.05, 0.52, z);
  enamel = mix(enamel, c2, stroke(d - 0.69 * p_lip, 0.17 * p_lip) * (0.45 + 0.55 * gleam));
  float grooves = stroke(abs(uv.x) - 0.85 - p_lip * 0.46, p_lip * 0.44);
  grooves *= fillw(abs(uv.y) - 0.16, 0.1) * fillw(abs(fract(uv.y * 16.0 + 0.5) - 0.5) - 0.16, 0.2);
  enamel = mix(enamel, c1 * 0.25, grooves);
  if (p_rimOnly > 0.5) {
    float wall = max(-d, edge);
    return vec4(inked(enamel * p_shade, wall * 2.8), fillw(wall, 0.15));
  }
  vec3 bath = mix(c2, mix(c1, c0, 0.32), 0.62 + 0.27 * uv.y) * (0.54 + 0.24 * smoothstep(0.0, 0.15, -d));
  vec3 paint = mix(enamel, bath, fillw(d, 0.09));
  return vec4(inked(paint * p_shade, edge * 2.8), fillw(edge, 0.15));
}`,
});

export const bathPrint = defineShape({
  name: 'sepia-bath-print',
  about: 'A white-bordered landscape print with two mountain ranges and a sun reflected on water.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float paper = max(abs(uv.x) - 0.94, abs(uv.y) - 0.72);
  vec2 q = uv - vec2(0.0, 0.045);
  float photo = max(abs(q.x) - 0.85, abs(q.y) - 0.59);
  float farRidge = 0.29 - 0.88 * abs(q.x + 0.32) + 0.04 * sin(17.0 * q.x);
  float nearRidge = 0.16 - 0.53 * abs(q.x - 0.68) + 0.03 * sin(13.0 * q.x);
  float sun = length(q - vec2(0.29, 0.27)) - 0.146;
  vec3 sky = mix(c1, c0, 0.48 - 0.48 * q.y);
  sky = mix(sky, c0, fillw(sun, 0.18));
  sky = mix(sky, mix(c1, c2, 0.48) * 0.68, fillw(q.y - farRidge, 0.12));
  sky = mix(sky, c2 * 0.29, fillw(q.y - nearRidge, 0.12));
  vec3 lake = mix(c2, c1, 0.64 + 0.21 * sin(q.y * 39.0 + q.x * 4.0));
  float path = abs(q.x - 0.29 + 0.047 * sin(q.y * 59.0)) - 0.09 - 0.055 * cos(q.y * 55.0);
  lake = mix(lake, c0, fillw(path, 0.1) * 0.76);
  vec3 printColor = mix(sky, lake, fillw(q.y + 0.21, 0.09));
  vec3 border = mix(c0, c2 * 0.28, stroke(paper + 0.018, 0.032));
  return vec4(inked(mix(border, printColor, fillw(photo, 0.1)), paper * 2.4), fillw(paper, 0.1));
}`,
});

export const tonerCurrent = defineShape({
  name: 'sepia-toner-current',
  about: 'A circulating dye front, folded into filaments by a smaller eddy travelling with the bath.',
  params: { phase: 0, curl: 1, depth: 1, arms: 2, spread: 1, stain: 1 },
  glsl: `${basin}
vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.85, 0.63);
  float a = p_phase;
  vec2 axis = vec2(cos(a), sin(a));
  vec2 local = vec2(dot(q, axis), dot(q, vec2(-axis.y, axis.x)));
  vec2 offset = local - vec2(0.77, 0.0);
  float twist = p_curl * 5.2 * exp(-dot(offset, offset) * 14.0);
  vec2 turned = vec2(cos(twist), sin(twist));
  local += vec2(dot(offset, turned), dot(offset, vec2(-turned.y, turned.x))) - offset;
  vec2 sq = q * q;
  float r = sqrt(length(sq));
  float wave = vnoise(local * 5.0 + vec2(0.4 * cos(a), 0.6 * sin(a))) - 0.5;
  float radial = r + (length(local) - length(q)) * 0.72 + wave * 0.12 * p_curl;
  float angle = atan(local.y, local.x + 0.0001);
  float fold = angle * p_arms + radial * 9.0 * p_curl + 1.6 * wave;
  float stream = 0.5 + 0.5 * cos(fold);
  float threads = 0.5 + 0.5 * cos(fold * 3.0 + 3.0 * wave + radial * 12.0);
  float front = 0.96 - radial - p_spread * (0.12 + 0.27 * stream + 0.044 * threads);
  float body = fillw(front, 0.26);
  float filament = stroke(front - 0.064, 0.033) * smoothstep(0.28, 0.76, stream) * smoothstep(0.46, 0.63, r);
  float wet = max(body, filament) * fillw(basinDistance(uv), 0.065);
  float density = clamp((0.12 + stream * 0.66 + 0.19 * threads + wave * 0.27) * p_depth, 0.0, 1.0);
  vec3 pigment = mix(c0, c1, smoothstep(0.19, 0.87, density));
  vec3 dye = mix(pigment, pigment * pigment, p_stain * 0.82) * (0.98 - 0.68 * density);
  dye = mix(dye, c2, 0.47 * stroke(front + 0.023, 0.019) + 0.25 * filament);
  return vec4(dye, wet);
}`,
});

export const bathRipples = defineShape({
  name: 'sepia-bath-ripples',
  about: 'Broken meniscus highlights and small beads caught in the current.',
  params: { phase: 0, count: 7 },
  glsl: `${basin}
vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.85, 0.63);
  float a = atan(q.y, q.x + 0.0001);
  float t = a - p_phase;
  float d = basinDistance(uv);
  float arc = stroke(d + 0.046 + 0.012 * sin(6.0 * t), 0.024);
  arc *= smoothstep(0.2, 0.76, sin(t * 3.0 + 1.2 * sin(t * 5.0)));
  float k = t * p_count / 6.2831853;
  float radius = 0.024 + 0.011 * sin(3.0 * t);
  vec2 bead = vec2((fract(k) - 0.5) * 4.4 / p_count, d + 0.112 + 0.04 * sin(4.0 * t));
  float bubble = stroke(length(bead) - radius, 0.012);
  float dotLight = fillw(length(bead - vec2(-0.009, 0.01)) - 0.009, 0.015);
  return vec4(mix(c0, c1, max(arc, dotLight)), max(arc, max(dotLight, bubble)));
}`,
});
