import { defineShape } from '../core/define.ts';

const layout = { count: 7, angle: 0, lamp: 1, advance: 0 };

// Fold the wall into one sector per fastener. Work in arc length, so even a
// shadow that crosses a sector boundary stays continuous around the tube.
const sector = `
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float pitchAngle = 6.2831853 / p_count;
  float rel = mod(a - p_angle + 0.5 * pitchAngle, pitchAngle) - 0.5 * pitchAngle;
  float key = cos(a - p_lamp - 0.72 * p_advance);`;

export const pipeLining = defineShape({
  name: 'pipe-bolt-lining', about: 'Recessed pipe with stepped joints, a brushed inner wall and a machined rim.',
  params: layout,
  glsl: `vec4 shape(vec2 uv) {${sector}
  float d = r - 0.962;
  float lit = 0.5 + 0.5 * key;
  float beam = pow(abs(lit), 4.0);
  float shine = pow(abs(cos(a - p_lamp - 0.72 * p_advance)), 18.0);
  float wall = smoothstep(0.15, 0.57, r);
  float groove = min(abs(r - 0.271), abs(r - 0.512));
  float joint = min(abs(r - 0.299), abs(r - 0.54));
  float grain = 0.032 * sin(280.0*r + 2.0*cos(a * 3.0));
  vec3 rgb = mix(c1, c0, 0.26 + 0.48 * lit + 0.22 * shine);
  rgb *= (0.13 + 0.87 * wall) * (0.76 + 0.22 * beam + grain);
  rgb = mix(rgb, c2, (0.13 + 0.4 * beam) * smoothstep(0.23, 0.58, r));
  rgb *= 1.0 - 0.77 * fillw(groove - 0.016, 0.04);
  rgb = mix(rgb, c0, (0.23 + 0.48 * lit) * fillw(joint - 0.009, 0.03));
  rgb *= 1.0 - 0.25 * fillw((pitchAngle*0.5 - abs(rel))*r - 0.005, 0.035);
  rgb = mix(rgb, c2 * (0.28 + 0.34 * lit), fillw(abs(r - 0.192) - 0.012, 0.03));
  rgb = mix(c1 * 0.046, rgb, smoothstep(0.155, 0.175, r));
  vec3 lip = mix(c1, c0, 0.24 + 0.56 * shine) * (0.5 + 0.35 * lit);
  lip = mix(lip, c2, (0.23 + 0.69*lit) * fillw(abs(r - 0.89) - 0.026, 0.08));
  lip *= 1.0 - 0.64 * fillw(abs(r - 0.84) - 0.013, 0.04);
  rgb = mix(rgb, lip, smoothstep(0.808, 0.824, r));
  return vec4(inked(rgb, d * 2.0), fillw(d, 0.18));
}`,
});

export const boltCast = defineShape({
  name: 'pipe-bolt-cast', about: 'Contact shadows drawn down the curved lining with tapered sides and clipped hexagonal tips.',
  params: { ...layout, head: 0.089, reach: 0.46, skew: 0.18, depth: 0.84 },
  glsl: `vec4 shape(vec2 uv) {${sector}
  float run = 0.744 - r;
  float bend = p_skew * max(run, 0.0) * (0.8 + 0.7 * p_advance);
  float offset = mod(rel - bend + pitchAngle * 0.5, pitchAngle) - pitchAngle * 0.5;
  float incidence = cos(a - offset - bend - p_lamp);
  float reach = 1.22 * p_head + (p_reach - 1.22 * p_head) * p_advance * (0.88 + 0.12 * incidence);
  float t = clamp(run / reach, 0.0, 1.0);
  float w = p_head * (1.03 - 0.36 * t);
  float side = abs(offset) * r;
  float tip = run - reach;
  float d = max(max(-run - 0.038, side - w), max(tip, 0.866 * tip + 0.5 * side - 0.24 * w));
  float edge = smoothstep(-0.42 * w, 0.0, d);
  vec3 shade = mix(c0 * 0.24, c1 * 0.56, 0.14 + 0.54 * edge + 0.14 * t);
  shade = mix(c2 * 0.43, shade, p_depth);
  float soft = EDGE * (0.002 + t * t * 0.023);
  float coverage = fillw(d, 0.062) * (1.0 - 0.21 * EDGE * t);
  coverage = max(coverage, 0.44 * EDGE * halo(max(0.0, d), 0.002 + soft));
  return vec4(inked(shade, 5.0 * d), coverage);
}`,
});

export const capScrews = defineShape({
  name: 'pipe-bolt-heads', about: 'Hexagonal socket heads on round washers, with a moving bevel reflection.',
  params: { ...layout, head: 0.089 },
  glsl: `vec4 shape(vec2 uv) {${sector}
  vec2 q = (vec2(cos(rel), sin(rel)) * r - vec2(0.744, 0.0)) / p_head;
  float washer = length(q);
  vec2 face = abs(q);
  float hex = max(face.y, dot(face, vec2(0.8660254, 0.5)));
  float glint = clamp(0.5 + 0.36 * q.x + 0.34 * q.y * sin(p_lamp + p_advance - a), 0.0, 1.0);
  vec3 rgb = mix(c1 * 0.32, c0, glint * 0.72 * smoothstep(0.94, 1.18, washer));
  vec3 bevel = mix(c1 * 0.35, c0 * 1.42, smoothstep(0.26, 0.76, glint));
  rgb = mix(rgb, bevel, fillw((hex - 0.93) * p_head, 0.045));
  rgb = mix(rgb, mix(c0, c2, 0.36 + 0.25 * key), fillw((hex - 0.72) * p_head, 0.045));
  rgb *= 1.0 + 0.44 * smoothstep(0.48, 0.78, glint);
  rgb = mix(rgb, c1 * 0.16, fillw((hex - 0.37) * p_head, 0.035));
  float d = (washer - 1.23) * p_head;
  return vec4(inked(rgb, d * 5.0), fillw(d, 0.08));
}`,
});
