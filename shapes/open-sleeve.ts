import { defineShape } from '../core/define.ts';

// Orthographic section of an open sleeve. The two projected mouths overlap
// only where a ray clears BOTH lips; everywhere else it hits an inner wall.
export const openSleeve = defineShape({
  name: 'open-sleeve',
  about: 'Turned hollow drum with a bevel, recessed flutes and a polished inner surface.',
  params: { height: 0.29, depth: 0.63, bore: 0.74, angle: 0, count: 8 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.12;
    float h = p_height;
    float z = p_depth;
    float x = clamp(q.x, -1.0, 1.0);
    float f = sqrt(max(0.0, 1.0-x*x));
    vec2 top = vec2(q.x, (q.y-h)/z);
    float r = length(top);
    float bottom = length(vec2(q.x, (q.y+h)/z));
    float outside = length(vec2(q.x, max(abs(q.y)-h, 0.0)/z))-1.0;
    float hole = p_bore-max(r, bottom);
    float d = max(outside, hole);

    // Unroll the near wall and foreshorten each flute as it turns away.
    float a = asin(x)-p_angle;
    float v = (q.y+z*f)/h;
    float cell = abs(fract(a*p_count/6.2831853+0.5)-0.5);
    float flute = max((cell-0.32)*0.64, (abs(v)-0.61)*h);
    float key = smoothstep(-0.94,-0.38,x)*(1.0-smoothstep(-0.32,0.85,x));
    vec3 side = mix(c1*0.52,c0,0.25+0.75*key);
    side *= 0.66+0.34*f;
    float mainSlot = 1.0-smoothstep(0.23,0.48,abs(fract(a/6.2831853+0.5)-0.5)*p_count);
    vec3 cut = mix(c1*0.36,c0*0.6,key);
    cut = mix(cut,c2*(0.64+0.36*f),mainSlot);
    side = mix(side,cut,fillw(flute,0.15));
    side = mix(side,c2,0.66*fillw(max(abs(flute)-0.009,-v*h),0.06));
    side = mix(side,c2,fillw(max(abs(v+0.79)*h-0.018,abs(x)-0.98),0.08));
    side *= 1.0-0.44*smoothstep(0.72,0.98,v);
    side = mix(side,c0,0.36*fillw(abs(x+0.44)-0.058,0.15));

    float back = sqrt(max(0.0,p_bore*p_bore-x*x));
    float innerV = (q.y-z*back)/h;
    float shade = smoothstep(-0.92,0.87,innerV);
    vec3 inner = mix(c1,c0,smoothstep(-0.25,0.8,x)*0.72)*(0.24+0.48*shade);
    inner = mix(inner,c0*0.75,fillw(abs(innerV+0.81)*h-0.016,0.08));
    inner *= 1.0-0.38*smoothstep(0.6,1.0,innerV);

    float bevel = (r-p_bore)/(1.0-p_bore);
    float shine = pow(abs(dot(top,vec2(-0.83,0.557)))/max(0.001,r),12.0);
    vec3 lip = mix(c0,c2,0.27+0.54*shine);
    lip = mix(lip,c1*0.56,1.0-smoothstep(0.05,0.17,bevel));
    lip = mix(lip,c2,smoothstep(0.84,0.94,bevel));
    lip *= 1.0-0.28*fillw(abs(bevel-0.74)*0.24-0.008,0.06);
    vec3 paint = mix(side,lip,fillw(r-1.0,0.22));
    paint = mix(paint,inner,fillw(r-p_bore,0.22));
    return vec4(inked(paint,d),fillw(d,0.28));
  }`,
});

export const sleeveIndex = defineShape({
  name: 'sleeve-index',
  about: 'A split registration stripe and short radial graduations on the turning lip.',
  params: { height: 0.29, depth: 0.63, bore: 0.74, angle: 0, count: 8 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.12;
    vec2 top = vec2(q.x, (q.y-p_height)/p_depth);
    float a = atan(top.x,-top.y+0.00001)-p_angle;
    float r = length(top);
    float radial = (r-p_bore)/(1.0-p_bore);
    float tick = abs(fract(a*p_count/6.2831853+0.5)-0.5);
    float groove = max((tick-0.087)*0.6,(abs(radial-0.45)-0.2)*(1.0-p_bore));
    float stripe = abs(fract(a/6.2831853+0.5)-0.5)*6.2831853;
    float index = max(stripe-0.205,(abs(radial-0.52)-0.435)*(1.0-p_bore));
    vec3 col = mix(c1,c0,fillw(index,0.1));
    col = mix(col,c2,fillw(abs(stripe-0.126)-0.026,0.08));
    return vec4(col,fillw(min(index,groove),0.11));
  }`,
});
