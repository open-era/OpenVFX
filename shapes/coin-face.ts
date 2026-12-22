import { defineShape } from '../core/define.ts';

// A coin in the 2D projection of the ground scene: the disc keeps its real facing (tilt about its axis
// and the azimuth of that tilt), so a coin lying flat shows its face as a squat ellipse with the milled
// edge under it and a coin on edge shows a narrow bar. Ground axes project x right, y as 0.5 away + 0.866 up.
export const coinFace = defineShape({
  name: 'coin-face',
  about: 'A round minted coin in the scene projection: raised rim, milled edge, embossed diamond and a bright face.',
  params: { tilt: 0, rot: 0, thick: 0.22, shine: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float R = 0.84;
  float ct = cos(p_tilt), st = sin(p_tilt);
  vec3 n = vec3(cos(p_rot) * st, sin(p_rot) * st, ct);
  vec2 pn = vec2(n.x, 0.5 * n.y + 0.866 * n.z);
  float pl = max(length(pn), 1e-4);
  vec2 mi = pn / pl;
  vec2 ma = vec2(-mi.y, mi.x);
  float nv = -0.866 * n.y + 0.5 * n.z;
  float br = max(R * abs(nv), 0.05);
  float edge = p_thick * R;
  vec2 off = pn * edge * 0.5;
  // Ellipse distance for the two end faces of the thick disc.
  vec2 pa = uv - off;
  float a0 = dot(pa, ma) / R;
  float b0 = dot(pa, mi) / br;
  float k0 = sqrt(a0 * a0 + b0 * b0);
  float k1 = sqrt(a0 * a0 / (R * R) + b0 * b0 / (br * br));
  float dTop = k0 * (k0 - 1.0) / max(k1, 1e-4);
  vec2 pb = uv + off;
  float a1 = dot(pb, ma) / R;
  float b1 = dot(pb, mi) / br;
  float k2 = sqrt(a1 * a1 + b1 * b1);
  float k3 = sqrt(a1 * a1 / (R * R) + b1 * b1 / (br * br));
  float dBot = k2 * (k2 - 1.0) / max(k3, 1e-4);
  float dSil = min(dTop, dBot);
  float face = nv >= 0.0 ? dTop : dBot;
  vec2 pf = nv >= 0.0 ? pa : pb;
  float a = dot(pf, ma) / R;
  float b = dot(pf, mi) / R;
  float r = sqrt(a * a + b * b);
  float ang = atan(b, a);
  float bevel = max(0.05, min(0.2, PIXEL * 2.2));
  // Milled edge between the two faces.
  vec3 side = mix(c0 * 0.52, c1, 0.5);
  float mill = smoothstep(0.1, 0.75, cos(22.0 * ang));
  side = mix(side, mix(side, c0, 0.55), 0.55 * mill);
  // Face with a raised rim, its groove and the milled ticks around it.
  vec3 col = mix(c0, c1, 0.3 + 0.22 * b);
  col = mix(col, mix(col, c2, 0.62), smoothstep(0.845 - bevel, 0.865 + bevel, r));
  col = mix(col, c1, (1.0 - smoothstep(0.02, 0.055 + bevel, abs(r - 0.8))) * 0.62);
  col = mix(col, c1, 0.36 * mill * smoothstep(0.83, 0.86, r));
  // Embossed diamond in the middle.
  float dia = abs(a) * 1.12 + abs(b) - 0.36;
  col = mix(col, mix(c0, c2, 0.62), 1.0 - smoothstep(-0.03 - bevel, 0.03 + bevel, dia));
  col = mix(col, c1, 0.62 * (1.0 - smoothstep(0.01, 0.04 + bevel, abs(dia - 0.085))));
  // A diagonal shine across the face.
  float sd = a * 0.72 + b * 0.52 - 0.28 + 0.36 * p_shine;
  float shine = exp(-16.0 * sd * sd);
  col = mix(col, c2, 0.58 * shine * (1.0 - smoothstep(0.62, 0.95, r)));
  col = mix(side, col, 1.0 - smoothstep(-bevel, bevel * 0.6, face));
  return vec4(inked(col, dSil), fill(dSil));
}`,
});
