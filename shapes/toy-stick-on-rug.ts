import { defineShape } from '../core/define.ts';

export const playRug = defineShape({
  name: 'play-rug',
  about: 'Woven diamonds, a double selvedge and combed bundles of yarn along both short ends.',
  params: { fringe: 0.095, rows: 7, weave: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    vec2 box = a - vec2(0.79, 0.87);
    float hem = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.046;
    float strand = uv.y * 10.0 + 0.5;
    float tuft = floor(strand);
    float seed = hash21(vec2(tuft, sign(uv.x) + PLAY));
    float across = a.x - 0.82;
    float knot = abs(fract(strand + across * (seed - 0.5) * 2.1) - 0.5);
    float yarn = max(max(knot - 0.33 + 0.09 * sin(across * 38.0), abs(tuft) - 8.1) * 0.1,
                     max(-across, across - p_fringe * (0.72 + seed * 0.28)));
    float edge = min(hem, yarn);
    vec2 lattice = vec2(uv.x, uv.y * 0.68) * p_rows * 0.55;
    vec2 tile = abs(fract(lattice + 0.5) - 0.5);
    float diamond = tile.x + tile.y;
    float motifs = fillw(abs(diamond - 0.40) - 0.067, 0.085) + fillw(diamond - 0.14, 0.08);
    vec3 wool = mix(c0 * 0.78, mix(c1, c2, 0.58), 0.08 + 0.59 * min(motifs, 1.0));
    float rim = max((a.x - 0.69) * 1.35, a.y - 0.73);
    float braid = fillw(abs(rim - 0.08) - 0.045, 0.09);
    float seam = fillw(abs(rim) - 0.013, 0.045) + fillw(abs(rim - 0.154) - 0.014, 0.04);
    vec3 cloth = mix(wool, c1, braid * 0.8);
    cloth = mix(cloth, c2, min(1.0, seam * 0.86));
    float stitch = abs(fract((uv.y + uv.x * 1.4) * 15.0) - 0.5);
    cloth = mix(cloth, c2, braid * fillw(stitch - 0.13, 0.06) * 0.65);
    float grain = hash21(mod(floor(uv * vec2(103.0, 71.0)), 29.0));
    cloth *= (0.74 + p_weave * 0.105 * (grain - 0.5)) * (0.88 + 0.12 * smoothstep(-0.92, 0.5, uv.y));
    vec3 yarnCol = mix(c1, c2, 0.45 + 0.45 * seed);
    vec3 col = mix(yarnCol, cloth, fillw(hem, 0.08));
    return vec4(inked(col, edge * 2.8), fillw(edge, 0.115));
  }`,
});

export const playStick = defineShape({
  name: 'play-stick',
  about: 'Rounded painted dowel with a ribbed grip, twin collars and a glossy ball stop.',
  params: { radius: 0.08, bands: 4, grip: 0.38, shade: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float r = p_radius;
    vec2 q = vec2(uv.x, uv.y * 2.45 * r + p_shade * r);
    float body = length(vec2(max(abs(q.x) - 0.71, 0.0), q.y)) - r;
    vec2 tip = q - vec2(0.71, 0.0);
    float ball = length(tip) - 1.58 * r;
    vec2 butt = q + vec2(0.72, 0.0);
    float endCap = length(butt) - 1.32 * r;
    float wrap = max(max(-0.69 - q.x, q.x + 0.69 - p_grip), abs(q.y) - 1.17 * r);
    float d = min(min(body, wrap), min(ball, endCap));
    float y = q.y / r;
    float t = (q.x + 0.69 - p_grip) / (1.28 - p_grip);
    float band = abs(fract(t * p_bands + 0.16 * y) - 0.5);
    vec3 paint = mix(c0, c1, fillw(band - 0.12, 0.09));
    float trim = abs(abs(q.x - 0.052) - 0.48) - 0.017;
    paint = mix(paint, c2, fillw(trim, 0.055));
    float ridge = 0.5 + 0.5 * cos(31.416 * (q.x + 0.69) / p_grip);
    vec3 grip = mix(c1, c2, 0.2 + 0.32 * ridge);
    paint = mix(paint, grip, fillw(wrap, 0.06));
    float bevel = min(abs(q.x + 0.69 - p_grip), abs(q.x - 0.565));
    paint = mix(paint, c2, fillw(bevel - 0.024, 0.035));
    float lightSide = smoothstep(-1.05, 0.47, y);
    paint *= 0.46 + 0.53 * lightSide;
    paint = mix(paint, c2, 0.52 * fillw(abs(y - 0.51) - 0.105, 0.1));
    vec2 cap = q.x > 0.0 ? tip / (1.58 * r) : butt / (1.32 * r);
    float capD = min(ball, endCap);
    float sheen = clamp(1.0 - length(cap + vec2(0.27, -0.35)) * 0.74, 0.0, 1.0);
    vec3 lacquer = mix(c1 * 0.45, c0, sheen);
    lacquer = mix(lacquer, c2, fillw(length(cap + vec2(0.32, -0.43)) - 0.235, 0.14));
    paint = mix(paint, lacquer, fillw(capD, 0.06));
    float dist = d / (2.45 * r);
    return vec4(inked(paint, dist * 0.58), fillw(dist, 0.25));
  }`,
});

export const stickGleam = defineShape({
  name: 'stick-gleam',
  about: 'A narrow reflection crossing polished wood, with a four-point glint at the end.',
  params: { sweep: 0.5, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = mix(-0.77, 0.80, p_sweep);
    vec2 delta = uv - vec2(x, 0.17);
    float streak = max(abs(delta.x - delta.y * 0.094) - 0.063 * p_shine, abs(delta.y) - 0.224);
    float glint = pow(max(0.0, 1.0 - abs(x - 0.65) * 3.9), 2.0);
    vec2 rays = abs(delta * vec2(6.2, 1.0));
    float sparkle = sqrt(rays.x) + sqrt(rays.y) - 0.82 * glint * p_shine;
    float edge = min(streak, sparkle);
    float mask = smoothstep(0.0, 0.19, p_sweep) * (1.0 - smoothstep(0.86, 1.0, p_sweep));
    return vec4(mix(c0, c1, glint), fillw(edge, 0.08) * mask);
  }`,
});
