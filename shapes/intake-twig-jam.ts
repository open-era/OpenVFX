import { defineShape } from '../core/define.ts';

export const intakeRack = defineShape({
  name: 'intake-rack',
  about: 'A bolted rim around parallel chamfered bars with deep open slots.',
  params: { bars: 7 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    vec2 corner = q - vec2(.84, .77);
    float rim = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - .12;
    float inset = max(q.x - .83, q.y - .71);
    float pitch = 1.66 / (p_bars + 1.0);
    float slot = fract((uv.x + .83) / pitch + .5) - .5;
    float bar = (abs(slot) - .18) * pitch;
    vec3 metal = mix(c1 * .32, c0 * .79, smoothstep(-.22, .06, slot));
    metal = mix(metal, c2, .84 * fillw(abs(slot - .074) - .071, .08));
    vec3 col = mix(c1 * .095, metal, fillw(bar, .07));
    vec3 frame = mix(c0 * .55, c2 * .86, smoothstep(.005, .045, inset));
    frame = mix(frame, c1, .82 * stroke(rim + .048, .018));
    float bolt = length((q - vec2(.883,.79)) * vec2(1.0,.61));
    frame = mix(frame, c1 * .19, fillw(bolt - .039, .065));
    frame = mix(frame, c2, fillw(bolt - .021, .04));
    col = mix(col, frame, fillw(-inset, .08));
    return vec4(inked(col, rim), fillw(rim, .18));
  }`,
});

export const intakeCurrent = defineShape({
  name: 'intake-current',
  about: 'A narrowing flood tongue with a scalloped upstream edge, racing seams and a foamy high water mark.',
  params: { level: .3, phase: 0, churn: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = p_phase;
    float x = uv.x;
    float y = uv.y;
    float wobble = .03 * sin(x * 16.0 + t) + .018 * sin(x * 28.0 - t * 1.4);
    float crest = y - p_level - wobble * p_churn + .18 * x * x;
    float foot = -.87 + .36 * x * x - y + .045 * sin(x * 19.0 - t);
    float bank = abs(x) - .83 + .12 * y + .038 * sin(10.0 * y - t + x * 4.0);
    float d = max(max(crest, foot), bank);
    float lane = (x * (1.0 + .17 * y) + .022 * sin(y * 8.0 - t + x * 6.0)) * 10.0;
    float run = y * 2.6 - t * .36 + 7.0 * hash21(vec2(floor(lane), .5));
    float streak = length(vec2((fract(lane) - .5) * 3.1, fract(run) - .5));
    float current = .5 + .5 * sin(lane * 2.7 + sin(y * 6.0 - t));
    vec3 water = mix(c1 * .9, c0 * .8, .35 + .31 * current + .25 * y);
    water = mix(water, c0, .88 * fillw(streak - .39, .16));
    water = mix(water, c2, fillw(streak - .18, .08));
    float foam = min(abs(crest + .045) - .028, abs(crest + .132 + wobble) - .012);
    water = mix(water, c2, fillw(foam, .045));
    water = mix(water, c0, .8 * stroke(d + .033, .029));
    return vec4(inked(water, d), fillw(d, .16));
  }`,
});

export const snaggedTwig = defineShape({
  name: 'snagged-twig',
  about: 'Broken tapered wood with an angled fork, a short spur and a wet upper edge.',
  params: { fork: 1, side: 1, bend: .06, girth: 1 },
  glsl: `float twigStick(vec2 p, vec2 a, vec2 b, float r, float tip) {
    vec2 ab = b - a;
    float u = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return length(p - a - u * ab) - mix(r, tip, u) * p_girth;
  }
  float twigHull(vec2 p) {
    vec2 joint = vec2(-.19, p_bend);
    vec2 knot = vec2(.36, -.04);
    float trunk = min(twigStick(p, vec2(-.84,-.05), joint, .086,.07),
                      twigStick(p, joint, knot, .07,.057));
    trunk = min(trunk, twigStick(p, knot, vec2(.89,.064), .057,.029));
    vec2 elbow = joint + vec2(.23,.29) * p_fork;
    float fork = min(twigStick(p, joint, elbow, .06,.042),
                     twigStick(p, elbow, joint + vec2(.59,.41) * p_fork, .042,.021));
    float spur = twigStick(p, knot, vec2(.61,-.29), .043,.018);
    return min(trunk, min(fork,spur));
  }
  vec4 shape(vec2 uv) {
    vec2 p = uv * vec2(1.15 * p_side,.78);
    float d = twigHull(p);
    float shade = twigHull(p - vec2(.009,-.029));
    vec3 wood = mix(c1 * .14, c0, fillw(d + .025, .045));
    wood = mix(wood, c2, .59 * fillw(-shade, .045) * fillw(d + .017, .04));
    return vec4(inked(wood, (d - .026) * 1.8), fillw(d - .026, .055));
  }`,
});
