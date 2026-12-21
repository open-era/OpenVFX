import { defineShape } from '../core/define.ts';

/** A pear-shaped pad with a waxy rim, staggered areoles and paired edge spines. */
export const pearPad = defineShape({
  name: 'pear-pad',
  about: 'A fleshy prickly pear paddle with a narrow foot and paired needles.',
  params: { needles: 0.16, trim: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y / 0.88;
    float radius = 0.7 + 0.105*y;
    vec2 q = vec2(uv.x/radius, y);
    float d = (length(q) - 1.0) * 0.74;
    float shade = smoothstep(0.59, 0.67, length(q + vec2(0.34, -0.14))*0.71);
    float wax = smoothstep(0.68, 0.75, length(q - vec2(0.24, -0.16))) * (1.0 - shade);
    vec3 skin = mix(mix(c0, c2, wax*0.73), c1, shade*0.88);
    float row = floor(uv.y/0.36 + 0.5);
    vec2 spot = vec2(mod(uv.x + 0.2 + mod(row, 2.0)*0.2, 0.4) - 0.2, uv.y - row*0.36);
    float eye = length(spot*vec2(1.0, 0.8));
    float mask = 1.0 - smoothstep(0.71, 0.79, length(q));
    skin = mix(skin, c1*0.56, fillw(eye-0.073, 0.09)*mask);
    skin = mix(skin, c2, fillw(length(spot-vec2(-0.018,0.022))-0.042, 0.06)*mask);
    float h = clamp(floor((uv.y+0.14)/0.36 + 0.5)*0.36-0.14, -0.5, 0.58);
    float foot = (0.7+0.105*h/0.88)*sqrt(1.0-pow(abs(h/0.88),2.0));
    vec2 r = vec2(abs(uv.x)-foot, uv.y-h);
    float tine = abs(r.y - 0.46*r.x) + 0.16*r.x - 0.052;
    float fork = abs(r.y + 0.38*r.x) + 0.23*r.x - 0.041;
    float spines = max(max(-r.x-0.04,r.x-p_needles), min(tine, fork));
    float cut = length(vec2(uv.x, uv.y + 1.0 - p_trim)) - p_trim;
    float body = max(cut, d);
    float pin = max(cut, spines);
    return vec4(mix(c2,inked(skin,body),fillw(body,0.36)),max(fillw(body,0.36),fillw(pin,0.045)));
  }`,
});

export const pearFlower = defineShape({
  name: 'pear-flower',
  about: 'A cup of three overlapping petals with a bright pollen centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 side = vec2(abs(uv.x), uv.y);
    float outer = length(vec2((side.x-0.42-0.53*side.y)*1.6, side.y+0.08)) - 0.59;
    float inner = length(vec2(uv.x*1.72,uv.y-0.12))-0.72;
    float d = min(inner,outer);
    vec3 petal = mix(c1,c0,fillw(inner,0.22));
    float centre = length((uv+vec2(0.0,0.27))*vec2(0.86,1.3))-0.3;
    return vec4(inked(mix(petal,c2,fillw(centre,0.23)),d),fillw(d,0.42));
  }`,
});
