import { defineShape } from '../core/define.ts';

// Both leaves share a fixed inner margin. The moving roll hides the still-wound
// part of the design instead of stretching the writing as the leaves open.
const leaf = { gap: 0.06, span: 0.7, high: 0.49, edge: 0.7, radius: 0.07 };

export const twinVellum = defineShape({
  name: 'twin-vellum',
  about: 'Deckled leaves with an inset border, fibre grain and a shadow under each advancing curl.',
  params: { ...leaf, grain: 0.13, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x) - p_gap;
    vec2 paper = vec2(x,uv.y) + vec2(sign(uv.x)*2.0,p_seed);
    float tooth = vnoise(paper*45.0) - 0.5;
    float curl = max(0.0,p_edge-x)/p_radius;
    float bend = exp(-curl*0.78);
    float y = abs(uv.y) - 0.027*bend + 0.015*tooth;
    float d = max(max(-x+tooth*0.009,x-p_edge),y-p_high);
    float border = min(min(x,p_span-x),p_high-y);
    float fiber = vnoise(paper*vec2(34.0,145.0)) + 0.65*tooth;
    float age = 1.0-smoothstep(0.0,0.18,border);
    float low = 1.0-smoothstep(0.38,0.78,max(c2.r,max(c2.g,c2.b)));
    vec3 sheet = mix(c2,c0,0.30 + low*0.48 + age*0.18);
    sheet *= 1.0 + 0.65*low;
    sheet = mix(sheet,c1,0.18*age);
    sheet *= 1.0 - p_grain*(0.87-fiber) - 0.40*bend;
    float trim = max(stroke(border-0.049,0.042),stroke(border-0.089,0.009));
    float corner = abs(x-0.088)+abs(y-p_high+0.088);
    trim = max(trim,fillw(corner-0.04,0.04));
    sheet = mix(sheet,c1*0.93,trim);
    return vec4(inked(sheet,d),fillw(d,0.19));
  }`,
});

export const twinScript = defineShape({
  name: 'twin-script',
  about: 'A compass seal and short broken pen strokes uncovered behind each spindle.',
  params: { ...leaf, lines: 5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x)-p_gap;
    vec2 q = vec2(x/p_span-0.5,uv.y/p_high);
    vec2 badge = vec2(q.x*p_span,(q.y-0.39)*p_high);
    badge /= min(p_high,p_span*0.78);
    float r = length(badge);
    float rim = stroke(r-0.225,0.033);
    vec2 a = abs(badge);
    float star = fillw(min(a.x+0.30*a.y,a.y+0.30*a.x)-0.065,0.09)*fillw(r-0.195,0.15);
    float rule = max(abs(q.y-0.39)-0.016,abs(q.x)-0.31);
    float wings = fillw(max(rule,0.26-r),0.07);
    float spacing = max(0.70*p_high/p_lines,2.0*PIXEL);
    float row = (0.01-q.y)*p_high/spacing;
    float n = floor(row);
    float seed = p_seed+sign(uv.x)*2.0;
    float len = 0.19+0.13*hash21(vec2(n,seed));
    float ripple = PIXEL > 0.0 ? 0.0 : 0.07*sin(55.0*q.x+n);
    float w = abs(fract(row)-0.5+ripple)*spacing;
    float line = max(w-max(0.16*spacing,0.51*PIXEL),abs(q.x)-len);
    float words = vnoise(vec2(q.x*19.0,seed+3.0*n));
    float strokes = fillw(line,0.025)*step(0.0,n)*step(n+1.0,p_lines)*step(-0.71,q.y)*smoothstep(0.10,0.28,words);
    float mask = fillw(x-p_edge,0.09);
    vec3 paint = mix(c0*0.46,c1*0.82,max(star,rim));
    return vec4(paint,max(max(star,rim),max(wings,strokes))*mask);
  }`,
});

export const twinSpindles = defineShape({
  name: 'twin-spindles',
  about: 'Two upright cylinders with changing radii, turning seams, collars and coiled paper ends.',
  params: { ...leaf, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = (abs(uv.x)-p_gap-p_edge)/p_radius;
    float h = (abs(uv.y)-p_high)/p_radius;
    float z = sqrt(max(0.0,1.0-x*x));
    float angle = asin(clamp(x,-1.0,1.0));
    float seam = abs(fract((angle+p_turn)*0.159155)-0.5);
    float light = clamp(0.82*z+0.36*x,0.0,1.0);
    vec3 tube = mix(c1*0.92,c0,smoothstep(0.20,0.72,light));
    tube = mix(tube,c2,0.78*pow(light,5.0));
    tube *= 1.0-0.55*(1.0-smoothstep(0.009,0.04,seam));
    float binding = abs(h+0.34);
    tube = mix(tube,mix(c1*0.46,c2,light),1.0-smoothstep(0.11,0.18,binding));
    float body = max(abs(x)-1.0,h-0.48-0.24*z);
    float neck = max(abs(x)-0.45,h-1.37);
    float tip = length(vec2(x,h-1.27))-0.56;
    float band = max(abs(x)-1.10,abs(h-0.30)-0.19);
    float d = min(min(body,band),min(neck,tip));
    vec3 metal = mix(c1*0.36,c0,0.24+0.63*light);
    metal = mix(metal,c2,0.78*fillw(abs(x-0.23)-0.12,0.08));
    vec3 paint = mix(tube,metal,step(0.0,h-0.08));
    vec2 cap = vec2(x,(h-0.56)*3.4);
    float coil = length(cap);
    float arc = abs(fract(1.55*coil-atan(cap.y,cap.x+0.0001)*0.159155)-0.5);
    vec3 endPaper = mix(c0,c1*0.45,0.8*(1.0-smoothstep(0.05,0.17,arc)));
    paint = mix(paint,endPaper,step(coil,0.99));
    d = min(d,(coil-1.0)*0.48);
    return vec4(inked(paint,d*p_radius),fillw(d*p_radius,0.075));
  }`,
});
