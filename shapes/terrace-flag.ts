import { defineShape } from '../core/define.ts';

/** One handheld standard. Coordinates are local to its grip, not to the moving fly edge. */
export const terraceFlag = defineShape({
  name: 'terrace-flag',
  about: 'A raised flagstaff and a striped cloth with a free, curling fly edge.',
  params: { lift: 0.5, lean: 0, fold: 0, curl: 0.14, length: 1, band: 0.22, canton: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.0, 1.5);
    float top = 0.46 + p_lift;
    float base = -1.38 + p_lift * 0.56;
    float poleX = -0.61 + p_lean * (q.y - base);
    float x = q.x - poleX;
    float y = q.y - top;
    float shaft = max(abs(x) - 0.048, max(base - q.y, y - 0.045));
    float ball = length(vec2(x, y - 0.067)) - 0.071;
    float pole = min(shaft, ball);
    vec3 metal = mix(c1, c2, smoothstep(-0.029, 0.023, x));
    if (ball < shaft) metal = c2;

    // The hoist stays pinned. The travelling fold moves in depth; its slope
    // foreshortens the cloth and turns successive faces into and out of the light.
    float reach = p_length * (1.0 - 0.055 * cos(p_fold));
    float s = clamp(x / reach, 0.0, 1.0);
    float a = 7.9 * s - p_fold + 0.62 * y;
    float z = sin(a) + 0.22 * sin(2.0 * a + 0.8);
    float slope = cos(a) + 0.44 * cos(2.0 * a + 0.8);
    float arc = p_curl * (0.34 + 0.66 * s) * z * smoothstep(0.0, 0.3, s);
    float h = 0.64 * (1.0 - 0.09 * s * slope);
    float v = (-y + arc - 0.075 * s * s) / h;
    float tip = reach + 0.068 * sin(3.8 * v + p_fold) - 0.038 * v;
    float d = max(max(-x, x - tip), h * (abs(v - 0.5) - 0.5));
    float seam = abs(v - 0.5);
    float stripe = fillw((seam - p_band) * h, 0.16);
    vec3 dye = mix(c0, c1, stripe);
    float trim = min(abs(seam - p_band), abs(seam - 0.445));
    dye = mix(dye, c2, fillw((trim - 0.029) * h, 0.045));
    float diamond = abs(s - 0.34) * 1.55 + seam;
    dye = mix(dye, c2, fillw((diamond - 0.185) * h, 0.12) * p_canton);
    dye *= 0.84 + 0.16 * slope - 0.08 * s * z;
    float cloth = fillw(d, 0.36);
    float staff = fillw(pole, 0.08);
    vec3 rgb = mix(inked(metal, pole * 3.5), inked(dye, d * 1.8), cloth);
    return vec4(rgb, max(staff, cloth));
  }`,
});
