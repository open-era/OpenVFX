import { defineShape } from '../core/define.ts';

/** The cap bends back up at the corners; the finial at y=.84 is the flake's landing point. */
export const shrineLamp = defineShape({
  name: 'snowlit-shrine-lamp',
  about: 'Stone lantern with stepped foot, carved collar, swept roof and a bud finial.',
  params: { kindle: 0 },
  glsl: `float slab(vec2 q, vec2 b) {
    vec2 d = abs(q) - b;
    return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
  }
  vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float shaft = slab(uv + vec2(0.0, 0.54), vec2(0.116 - 0.10*(y+0.54), 0.246));
    float step1 = slab(uv + vec2(0.0, 0.754), vec2(0.265, 0.062));
    float step2 = slab(uv + vec2(0.0, 0.85), vec2(0.365, 0.054));
    float bowl = max(abs(y + 0.301)-0.098, x - 0.277 - 1.38*(y+0.301));
    float ledge = slab(uv + vec2(0.0, 0.203), vec2(0.485, 0.056));
    float frame = slab(uv - vec2(0.0, 0.05), vec2(0.367, 0.24));
    float lintel = slab(uv - vec2(0.0, 0.30), vec2(0.445, 0.055));
    float arch = 0.324 + 0.94*pow(max(0.0,x-0.36),2.0);
    float cap = max(max(arch-y,y-arch-0.064-0.27*pow(max(0.0,1.0-x/0.68),2.0)),x-0.69);
    float neck = slab(uv - vec2(0.0,0.628),vec2(0.12,0.052));
    float bud = max(length(uv-vec2(0.0,0.722))-0.089, y-0.76);
    bud = min(bud, max(x + 0.73*(y-0.85), 0.74-y));
    float base = min(min(shaft,step1),min(step2,bowl));
    float body = min(min(base,ledge),min(frame,lintel));
    float d = min(body,min(cap,min(neck,bud)));
    float snow = min(max(cap, arch+0.024+0.21*pow(max(0.0,1.0-x/0.68),2.0)-y), max(ledge,-0.18-y));
    float trim = min(min(ledge,step1),min(neck,lintel));
    vec3 stone = mix(c0,c1,0.18+0.26*clamp(-uv.x*3.0,0.0,1.0));
    stone = mix(stone, c1*(0.64+0.36*p_kindle), 0.76*fillw(trim,0.09));
    stone = mix(stone, c0*0.26, fillw(frame,0.38));
    stone = mix(stone, c2, fillw(snow,0.052)*0.93);
    stone = mix(stone, mix(c1,c2,p_kindle), fillw(bud,0.12));
    return vec4(inked(stone,d*2.1),fillw(d,0.22));
  }`,
});

export const shrinePaper = defineShape({
  name: 'snowlit-shrine-paper',
  about: 'A three-pane screen flooding with light from the wick outward.',
  params: { kindle: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float d = max(max(q.x-0.81,q.y-0.47),0.045-abs(q.x-0.396));
    d = max(d,0.036-abs(uv.y-0.207));
    float lit = p_kindle*(1.0-0.54*length(uv));
    vec3 paper = mix(c0*0.28, mix(c1,c2,smoothstep(0.39,0.98,lit)),smoothstep(0.0,0.48,lit));
    return vec4(inked(paper,d*2.7),fillw(d,0.12));
  }`,
});

export const shrineCrystal = defineShape({
  name: 'snowlit-shrine-crystal',
  about: 'Six branching arms of ice with a faceted heart.',
  params: { weight: 0.066 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = abs(uv);
    vec2 normal = vec2(0.8660254,-0.5);
    p -= 2.0 * max(0.0,dot(p,normal)) * normal;
    p.x = abs(p.x);
    float stem = length(p-vec2(0.0,clamp(p.y,0.0,0.862)))-p_weight;
    vec2 v = p-vec2(0.0,0.436);
    vec2 arm = vec2(0.7071068,0.7071068);
    float fork = length(v-arm*clamp(dot(v,arm),0.0,0.354))-0.84*p_weight;
    float hub = abs(p.y-0.238)-0.7*p_weight;
    float d = min(min(stem,fork),hub);
    vec3 ice = mix(c0,c1,smoothstep(0.0,0.78,p.y));
    return vec4(inked(ice,d*2.0),fillw(d,0.12));
  }`,
});

export const shrineRadiance = defineShape({
  name: 'snowlit-shrine-radiance',
  about: 'Diffuse light with a narrow horizontal gleam around the newly lit window.',
  params: { softness: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float light = pow(max(0.0,1.0-r*r),3.0)*0.74 + halo(length(uv*vec2(1.0,5.0)),0.96)*0.26;
    float rim = length(uv*vec2(0.89,1.0))-0.60;
    return vec4(mix(c1,c0,min(1.0,r*1.7)), mix(fillw(rim,0.15),light,p_softness));
  }`,
});
