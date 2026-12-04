// A gradient at each simplex lattice corner. Four compact-support lobes form continuous 3-D noise.
export const simplex = `
vec3 gradient3(vec3 cell){
 vec3 h=vec3(dot(cell,vec3(127.1,311.7,74.7)),dot(cell,vec3(269.5,183.3,246.1)),dot(cell,vec3(113.5,271.9,124.6)));
 return normalize(fract(sin(h)*43758.5453)*2.-1.+.0001);
}
float simplex3(vec3 p){
 vec3 i=floor(p+dot(p,vec3(1./3.))), x=p-i+dot(i,vec3(1./6.));
 vec3 rank=step(x.yzx,x.xyz), o1=min(rank,1.-rank.zxy),o2=max(rank,1.-rank.zxy);
 vec3 b=x-o1+1./6.,c=x-o2+1./3.,d=x-.5;
 vec4 w=max(.6-vec4(dot(x,x),dot(b,b),dot(c,c),dot(d,d)),0.);w*=w;
 return clamp(32.*dot(w*w,vec4(dot(gradient3(i),x),dot(gradient3(i+o1),b),dot(gradient3(i+o2),c),dot(gradient3(i+1.),d))),-1.,1.);
}`
export const finishShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse;uniform float time;varying vec2 vUv;
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
 float vignette=1.-.25*smoothstep(.18,.8,length(vUv-.5));
 float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(time*2.),vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(max(vec3(0.),c*vignette*(1.+.028*grain)),1.);}`,
}
