import { defineShape } from '../core/define.ts';

// A short cylindrical shell. The front rail follows the same ellipse as the
// bearing edge, translated down by the depth of the shell.
export const drumShell = defineShape({
  name: 'drum-shell',
  about: 'Rolled hoops and a lacquered drum shell seen from above.',
  params: { depth: 0.28, tilt: 0.6, bolts: 10 },
  glsl: `vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  vec2 q = vec2(uv.x, uv.y * 1.2 * p_tilt);
#else
  vec2 q = vec2(uv.x, uv.y * 1.2);
#endif
  float r = length(vec2(q.x, q.y / p_tilt));
  float b = length(vec2(q.x, (q.y + p_depth) / p_tilt));
  float edge = length(vec2(q.x, (q.y - clamp(q.y, -p_depth, 0.0)) / p_tilt)) - 0.85;
  float az = asin(clamp(q.x / 0.85, -1.0, 1.0));
  float rod = abs(sin(az * p_bolts * 0.5));
  float light = 0.5 + 0.5 * cos(az * 2.5 + 1.0);
  vec3 side = mix(c1, c0, 0.12 + 0.65 * light);
  side *= 0.52 + 0.36 * smoothstep(0.85, 1.04, r);
  side = mix(side, c2, 0.7 * fillw(rod - 0.13, 0.09));
  side = mix(side, mix(c1,c2,light), smoothstep(0.77,0.79,b));
  float glint = 0.5 + 0.5 * cos(5.0*q.x - 3.0*q.y);
  vec3 rim = mix(c1, c2, 0.25 + 0.7 * glint);
  rim = mix(rim, c0, stroke(r - 0.805, 0.028));
  rim = mix(rim, c1 * 0.48, 1.0 - smoothstep(0.74,0.77,r));
  vec3 paint = mix(side, rim, fillw(r - 0.85, 0.12));
#ifdef SHADER_TYPE
  edge = r - 0.85;
#endif
  return vec4(inked(paint, edge), fillw(edge, 0.15));
}`,
});

export const drumLugs = defineShape({
  name: 'drum-lugs',
  about: 'Tension keys sliding outward into sockets on the hoop.',
  params: { depth: 0.28, tilt: 0.6, bolts: 10, pull: 0 },
  glsl: `vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  vec2 q = vec2(uv.x, uv.y * 1.2);
#else
  vec2 q = vec2(uv.x, uv.y * 1.2 / p_tilt);
#endif
  float stepAngle = 6.2831853 / p_bolts;
  float angle = atan(q.x, -q.y + 0.00001);
  float a = floor(angle / stepAngle + 0.5) * stepAngle;
  vec2 axis = vec2(sin(a), -cos(a));
  vec2 key = vec2(dot(q, vec2(-axis.y, axis.x)), dot(q, axis) - 0.82);
  float d = max(abs(key.x) - 0.049, abs(key.y) - 0.081) - 0.018;
  float nut = length(key - vec2(0.0, mix(-0.043,0.033,p_pull)));
  vec3 paint = mix(c1,c0, smoothstep(-0.05,0.02,key.x));
  paint = mix(paint, c2, fillw(nut - 0.04, 0.07));
  return vec4(inked(paint, d * 3.0), fillw(d, 0.08));
}`,
});

export const drumSkin = defineShape({
  name: 'drum-skin',
  about: 'Crimped material pulled flat from the centre out to its seat.',
  params: { depth: 0.28, tilt: 0.6, pull: 0, folds: 12, phase: 0, rough: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  vec2 q = vec2(uv.x, uv.y * 1.2);
#else
  vec2 q = vec2(uv.x, uv.y * 1.2 / p_tilt);
#endif
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float slack = 1.0 - smoothstep(0.0, 1.0, p_pull);
  float front = p_pull * 1.12 - 0.19;
  float loose = smoothstep(front - 0.16, front + 0.1, r);
  float grain = vnoise(q * 7.0 + vec2(p_phase, p_pull)) - 0.5;
  float crimp = a * p_folds + p_phase + 1.3*sin(4.0*a + 6.0*r + p_phase) + 3.6*grain;
  float rib = sin(crimp - 4.0 * r + 2.0 * p_pull);
  float edge = r - 0.745 + slack * (0.07 + 0.038 * rib);
  float crease = sin(14.0*q.y + 4.0*sin(q.x*6.0 + p_phase) + 1.7*p_pull + 4.0*grain);
  float relief = mix(crease, rib, smoothstep(0.12, 0.54, r)) * 0.75 + 0.88*grain;
  float shade = 0.59 + 0.27*q.y - 0.18*q.x - 0.34*r*r;
  shade += p_rough * loose * (0.46 * relief + 0.16 * sin(2.0*crimp)*smoothstep(0.2,0.45,r));
  shade += 0.17 * smoothstep(0.1,0.9,p_pull);
  vec3 skin = mix(c1, c0, smoothstep(0.04,0.72,shade));
  skin = mix(skin, c2, 0.86 * smoothstep(0.66,1.08,shade));
  skin *= 1.0 - 0.26 * smoothstep(-0.09,0.0,edge);
  return vec4(inked(skin, edge * 2.0), fillw(edge,0.13));
}`,
});

export const drumPolish = defineShape({
  name: 'drum-polish',
  about: 'A travelling crest of reflected light followed by a satin sheen.',
  params: { depth: 0.28, tilt: 0.6, pull: 0, shine: 0.7, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
#ifdef SHADER_TYPE
  vec2 q = vec2(uv.x, uv.y * 1.2);
#else
  vec2 q = vec2(uv.x, uv.y * 1.2 / p_tilt);
#endif
  float r = length(q);
  float front = p_pull * 1.12 - 0.19;
  float d = abs(r - front);
  float polish = smoothstep(0.8,1.0,p_pull);
  float band = abs(q.x * 0.86 + q.y * 0.51 - mix(-1.0,0.44,polish) - 0.045 * sin(p_phase));
  float w = 0.048 * p_shine;
  float mask = fillw(r - mix(0.61,0.72,p_pull),0.08);
  float taper = 1.0 - smoothstep(0.43,0.7,r);
  float hot = max(fillw(d - w,0.06), fillw(band - 0.9*w*taper,0.065) * taper);
  float soft = max(halo(d,3.0*w), halo(band,3.5*w)*taper);
  float light = max(hot, EDGE * soft * 0.78);
  return vec4(mix(c0,c1,hot), mask * light);
}`,
});
