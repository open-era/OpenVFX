import { defineShape } from '../core/define.ts';

// The stain, the cooling wake and the fire sample the same meandering line.
export const oilFlare = defineShape({
  name: 'parchment-oil-flare',
  about: 'A folded sheet, a wet trail turning to char, or a bank of windblown flame on that trail.',
  params: { layer: 0, seed: 0, front: 0, trail: 0.6, depth: 0.13, height: 0.56, curl: 0.08, bend: 0.1, time: 0, sheet: 0.48 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x + 0.065 * uv.y;
    float y = uv.y + 0.12 - x * 0.055;
    float seed = p_seed;
    vec2 q = vec2(x,y);
    float grain = vnoise(q * vec2(52.,97.) + seed);
    float ridge = vnoise(q * 16. + seed);
    float fibre = 0.018 * (grain - 0.5) + 0.028 * (ridge - 0.5);
    float line = p_bend * (0.66*sin(5.8*x+seed) + 0.34*sin(11.*x+2.3)) - 0.035;
    float z = y - line;
    float behind = p_front - x;
    float heat = clamp(1.0 - abs(behind - 0.12) / p_trail, 0., 1.);
    if (p_layer < 0.5) {
      float edge = abs(x) - 0.88 + 0.018*cos(12.*y) + fibre;
      float end = abs(y) - p_sheet + 0.019*sin(8.*x+seed) + fibre;
      float corner = x+y - 0.88 - p_sheet + 0.18;
      float d = max(max(edge,end), corner);
      float fold = smoothstep(-0.008,0.008,min(x-0.702,y-p_sheet+0.18));
      float shade = 0.54 + 0.07*grain + 0.09*ridge - 0.28*sin(4.5*y+0.32*x);
      shade -= 0.23*smoothstep(-0.14,-0.012,d);
      float frame = abs(max(edge+0.074-fibre,end+0.066-fibre));
      float rules = stroke(frame,0.014) * (1.-fold);
      vec2 cell = vec2(x*13.,y*10.);
      float ink = smoothstep(0.25,0.39,hash21(floor(cell)+seed));
      ink *= fillw(abs(fract(cell.y)*0.1-0.05)-0.011,0.025) * (1.-smoothstep(0.52,0.70,abs(x)));
      ink *= 1.-smoothstep(p_sheet-0.17,p_sheet-0.11,abs(y));
      vec3 paper = mix(c0,c1,clamp(shade,0.,1.));
      float border = smoothstep(-0.165,-0.068,d);
      paper = mix(paper,c2,0.64*border);
      paper = mix(paper,c2*0.38,0.72*max(ink,rules));
      paper = mix(paper,c1*0.56,fold);
      paper *= 0.9+0.10*grain;
      return vec4(inked(paper,d*2.),fillw(d,0.18));
    }
    float width = p_depth * (0.93+0.20*sin(x*19.+seed)+0.26*(ridge-0.5));
    float bank = abs(z) - width + 1.4*fibre;
    float slick = max(bank,length(vec2(max(abs(x)-0.64,0.),z*0.63))-0.145+fibre);
    if (p_layer < 1.5) {
      float burnt = smoothstep(-0.025,0.045,behind+fibre);
      float rim = fillw(abs(bank+0.038)-0.013,0.026) * smoothstep(0.29,0.57,ridge);
      vec3 wet = mix(c1*0.23,c0,0.11+0.12*ridge);
      wet = mix(wet,c2,0.87*rim);
      vec3 coal = c1*(0.026+0.085*grain+0.042*ridge);
      float ash = (grain - 0.5)*0.05 + (ridge - 0.5)*0.055;
      float scar = slick + burnt * (ash - 0.012);
      float seam = fillw(abs(scar+0.021)-0.011,0.023);
      coal = mix(coal,c2,(0.13+0.79*max(rim,seam))*heat);
      return vec4(inked(mix(wet,coal,burnt),scar*2.6),fillw(scar,0.10));
    }
    float h = max(0.,z+p_depth*0.58);
    float t = p_time;
    float root = x + h*0.19 + p_curl*h*(sin(13.*h-2.*t+seed)+0.45*sin(19.*h+3.*t));
    float dist = p_front - root;
    float fuel = smoothstep(-0.82,-0.65,root) * (1.-smoothstep(0.66,0.83,root));
    float wave = smoothstep(-0.075,0.10,dist) * (1.-smoothstep(0.13*p_trail,p_trail,dist));
    float flame = fuel * wave;
    float noise = vnoise(vec2(root*19.+seed,h*6.-t));
    float tips = 0.56 + 0.21*sin(36.*root+seed+t) + 0.12*sin(57.*root-1.4*t) + 0.33*(noise-0.5);
    float high = p_height * flame * tips;
    float base = z+p_depth*0.58;
    float fire = max(base-high,-base-p_depth*flame*0.28) + 0.028*(noise-0.5);
    fire = max(fire,0.016-0.28*flame);
    float hot = clamp((high-base)/(0.03+high),0.,1.);
    vec3 col = mix(c2,c1,smoothstep(0.08,0.62,hot));
    col = mix(col,c0,smoothstep(0.58,0.93,hot+0.14*(noise-0.5)));
    return vec4(inked(col,fire*2.7),fillw(fire,0.13));
  }`,
});
