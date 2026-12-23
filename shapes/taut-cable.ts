// A taut braided cable with a slight tension bow, twisted strands and a patchy rime crust with hanging icicle teeth.
import { defineShape } from '../core/define.ts';

export const tautCable = defineShape({
  name: 'taut-cable',
  about: 'A taut braided cable spanning the quad, bowed only by tension, with a lumpy rime crust and hanging ice teeth.',
  params: { reach: 4.0, radius: 0.16, sag: 0.25, rime: 0.6, shiver: 0.01 },
  glsl: `vec4 shape(vec2 uv) {
  float asp = max(ASPECT, 1.0);
  vec2 q = vec2(uv.x * asp, uv.y);
  float reach = max(p_reach, 0.15);
  float xr = clamp(q.x / reach, -1.0, 1.0);
  float ph = PLAY * 6.2831853;
  float shiver = p_shiver * (0.35 + 0.65 * abs(xr)) * sin(U * 6.2831853 * 4.0 + ph + xr * 2.4);
  float yc = p_sag * xr * xr + shiver;
  float dy = q.y - yc;
  float r = max(p_radius, 0.008);
  float n = dy / r;

  // Braided strand twist along the cable.
  float lay = q.x / r * 0.58 + n * 2.15 + ph;
  float coil = 0.5 + 0.5 * cos(lay);
  float side = r * (0.88 + 0.12 * coil);
  float along = max(abs(q.x) - reach, 0.0);
  float dBody = length(vec2(along, dy)) - side;

  // Patchy rime crust on the shell, with bare gaps showing the braid.
  float nx = q.x / r;
  float n1 = vnoise(vec2(nx * 0.17, 1.7 + PLAY * 5.0));
  float n2 = vnoise(vec2(nx * 0.26, 5.1 + PLAY * 9.0));
  float n3 = vnoise(vec2(nx * 0.71, 8.3 + PLAY * 3.0));
  float bare = smoothstep(0.26, 0.56, vnoise(vec2(nx * 0.09, 12.4 + PLAY * 6.0)));
  float under = (1.0 - smoothstep(-0.7, 0.12, n));
  float over = smoothstep(-0.15, 0.75, n);
  float lumps = smoothstep(0.28, 0.74, n1) * (0.5 + 0.5 * over);
  float crust = p_rime * r * (0.26 + 0.8 * lumps + 0.2 * n3 * over);
  crust *= mix(0.4, 1.0, bare);
  crust *= smoothstep(reach + 0.03, reach - 0.12, abs(q.x));
  float dShell = dBody - crust;

  // Hanging icicle teeth under the cable: tapered triangular spikes in seeded cells.
  float period = r * 1.85;
  float cell = floor(q.x / period + 0.5);
  float dTooth = 1e3;
  for (int j = -1; j <= 1; j++) {
    float ci = cell + float(j);
    float h1 = hash21(vec2(ci, 13.7 + ph));
    float h2 = hash21(vec2(ci + 7.0, 4.2 + ph));
    float h3 = hash21(vec2(ci + 3.0, 9.1 + ph));
    float cx = ci * period + (h1 - 0.5) * period * 0.4;
    float L = r * p_rime * (1.05 + 2.55 * h2);
    float w = r * (0.4 + 0.35 * h3);
    float lx = q.x - cx;
    float dTri = max(abs(lx) - w * (1.0 + dy / max(L, 1e-4)), max(dy, -L - dy));
    dTri = max(dTri, abs(q.x) - reach);
    dTooth = min(dTooth, dTri);
  }
  float dAll = min(dShell, dTooth);

  // Body shading: twisted strands, lit from above, crisp ridge highlight.
  float lit = clamp(0.5 + 0.46 * n, 0.0, 1.0);
  vec3 yarn = mix(c1, c0, (0.16 + 0.74 * lit) * smoothstep(0.02, 0.78, coil));
  yarn = mix(yarn, c2, smoothstep(0.82, 0.98, coil) * lit * 0.82);

  // Rime colour: pale crust on the outer shell, brighter crystalline crests, shaded tooth tips.
  float shellFrost = smoothstep(-max(crust, 0.004) * 0.55, 0.02, dBody) * (1.0 - smoothstep(-0.04, 0.05, dShell));
  float toothMask = (1.0 - smoothstep(-0.03, 0.02, dTooth - dBody)) * smoothstep(-0.08, 0.06, dBody);
  float frost = max(shellFrost, toothMask);
  float crest = smoothstep(0.5, 0.9, n1 * 0.5 + n2 * 0.35 + n3 * 0.15 + 0.28 * over);
  vec3 ice = mix(c0, c1, 0.4 + 0.4 * under * (1.0 - n2));
  ice = mix(ice, c2, clamp(crest * 0.85 + 0.3 * toothMask, 0.0, 1.0));
  ice = mix(ice, c1, clamp((1.0 - smoothstep(-0.9, -0.1, dy / r)) * 0.35 * toothMask, 0.0, 1.0));

  vec3 col = mix(yarn, ice, frost * 0.94);
  float bodyA = fillw(dAll, clamp(2.0 * r + 0.05, 0.06, 0.42));
  float glowA = EDGE * 0.3 * p_rime * halo(max(dAll, 0.0), 0.11);
  float inkD = dAll * max(1.0, 0.3 / r);
  return vec4(inked(col, inkD), max(bodyA, glowA));
}`,
});
