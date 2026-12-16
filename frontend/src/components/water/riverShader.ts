// A night river seen from the bank. The surface is a flat plane; waves only bend its normals, which keeps it
// cheap enough for phones. Ripples start where the visitor points.
export const RIPPLES = 12;
export const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
export const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float time; uniform float moon; uniform vec3 ripple[${RIPPLES}];

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// Value noise with its slope, so a wave needs one lookup instead of three.
vec3 noise(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
}
vec3 sky(vec3 d){
  vec3 c=mix(vec3(.020,.085,.105),vec3(.030,.045,.085),smoothstep(0.,.5,d.y));
  c+=vec3(.05,.42,.36)*exp(-pow((d.x-moon)*1.5,2.))*exp(-max(d.y,0.)*4.5)*.85;   // glow on the horizon
  c+=vec3(.75,1.,.93)*smoothstep(.99935,.99965,dot(d,normalize(vec3(moon,.19,1.))));  // moon
  return c;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*size)/size.y;
  vec3 ray=normalize(vec3(uv.x,uv.y-.20,1.05)), eye=vec3(0.,1.,0.);
  vec3 col;
  if(ray.y>-.004){col=sky(ray);}
  else{
    float dist=eye.y/-ray.y; vec2 w=eye.xz+ray.xz*dist;
    // The current bends around slow eddies, then carries four sizes of wave towards the viewer.
    vec2 eddy=noise(w*.22+vec2(0.,time*.05)).yz*.55;
    vec2 q=w+eddy, slope=vec2(0.); float amp=.30,freq=.9;
    mat2 turn=mat2(.80,.60,-.60,.80);
    for(int i=0;i<4;i++){
      float fade=1./(1.+dist*dist*freq*freq*.0035);
      vec3 n=noise(q*vec2(freq,freq*.62)+vec2(time*.13*freq,time*(.42+.10*float(i))));
      slope+=n.yz*amp*fade; q=turn*q; amp*=.56; freq*=1.95;
    }
    for(int i=0;i<${RIPPLES};i++){
      float age=time-ripple[i].z; if(age<0.||age>4.)continue;
      vec2 d=w-ripple[i].xy; float r=length(d)+.0001,x=r-age*.95;
      slope+=d/r*sin(x*17.)*exp(-x*x*9.)*exp(-age*1.15)*.75/(1.+dist*.08);
    }
    vec3 n=normalize(vec3(-slope.x*.30,1.,-slope.y*.30));
    float fres=.03+.97*pow(1.-max(dot(n,-ray),0.),5.);
    vec3 ref=reflect(ray,n); ref.y=abs(ref.y);
    vec3 deep=mix(vec3(.012,.070,.082),vec3(.030,.215,.200),smoothstep(-.5,.9,slope.y+slope.x*.4));
    col=mix(deep,sky(ref),fres);
    float spark=max(dot(ref,normalize(vec3(moon,.19,1.))),0.);
    col+=vec3(.55,1.,.88)*(pow(spark,380.)*1.5+pow(spark,26.)*.22);              // moonlight on the crests
    col+=vec3(.07,.72,.55)*pow(clamp(slope.y*.55+.12,0.,1.),3.)*.60/(1.+dist*.09);  // green light through them
    col=mix(col,sky(vec3(ray.x,.0,ray.z)),1.-exp(-dist*.030));
  }
  col+=(hash(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(pow(col,vec3(.86)),1.);
}`;
