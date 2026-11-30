/* Reference only: the sand field from the Intuition prototype landing (prototype version 19).
   Copied verbatim. Depends on prototype globals: route, MO (motion on), V. Adapt, do not paste.
   The app's port is src/screens/landing/field.ts. */
const MODES={hero:[[3,5,-1],[2,7,1],[4,7,-1],[3,8,1]],s3:[[5,7,-1],[4,9,1]],s4:[[3,4,-1],[2,5,1]],s5:[{c:1,n:4,k:15},{c:1,n:6,k:19},{c:1,n:2,k:23}],s6:[[1,6,1],[3,7,-1]],s7:[[2,5,-1],[3,7,1],[4,5,-1]]};
class Field{
 constructor(){const cv=document.createElement('canvas');cv.className='ld-field';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);this.cv=cv;
  this.cur=MODES.hero[0];this.prev=this.cur;this.mix=1;this.sec='hero';this.mi=0;this.tMode=0;this.drive=1;this.dim=1;this.dimT=1;this.alpha=1;this.boost=0;this.px=-1e4;this.py=-1e4;this.t0=performance.now();this.fit(true);
  addEventListener('pointermove',e=>{this.px=e.clientX;this.py=e.clientY},{passive:true});
  this.loop=this.loop.bind(this);this.running=false}
 fit(force){const w=innerWidth,h=innerHeight;if(!force&&w===this.w&&Math.abs(h-this.h)<120)return;const d=Math.min(devicePixelRatio||1,2);this.w=w;this.h=h;this.cv.width=w*d;this.cv.height=h*d;this.ctx=this.cv.getContext('2d');this.ctx.setTransform(d,0,0,d,0,0);
  const N=Math.min(18000,Math.round(w*h/(this.den||80)));if(N!==this.N){this.N=N;this.p=new Float32Array(N*2);this.v=new Float32Array(N*2);this.scatter()}}
 scatter(){for(let i=0;i<this.N;i++){this.p[2*i]=Math.random()*this.w;this.p[2*i+1]=Math.random()*this.h;this.v[2*i]=this.v[2*i+1]=0}}
 /* plate displacement for one mode. Square-plate Chladni modes, or a circular plate (Bessel J_n, far-field form) */
 ps(M,x,y){const w=this.w,h=this.h;if(M.c){const R=Math.max(w,h)*.5,dx=(x-w/2)/R,dy=(y-h/2)/R,r=Math.hypot(dx,dy)+1e-4,th=Math.atan2(dy,dx),kr=M.k*r;return Math.cos(kr-M.n*Math.PI/2-Math.PI/4)/Math.sqrt(1+kr*.35)*Math.cos(M.n*th)*1.6}
  const S=Math.max(w,h),u=(x-(w-S)/2)/S*Math.PI,v=(y-(h-S)/2)/S*Math.PI,[n,m,s]=M;return Math.cos(n*u)*Math.cos(m*v)+s*Math.cos(m*u)*Math.cos(n*v)}
 psi(x,y){return this.mix>=1?this.ps(this.cur,x,y):this.ps(this.prev,x,y)*(1-this.mix)+this.ps(this.cur,x,y)*this.mix}
 setSec(sec){if(sec===this.sec)return;this.sec=sec;this.mi=0;this.go(MODES[sec][0])}
 go(M){this.prev=this.cur;this.cur=M;this.mix=0;this.tMode=0;this.boost=1}
 step(dt){const{p,v,N,w,h}=this,e=1.5;
  this.tMode+=dt;if(this.mix<1)this.mix=Math.min(1,this.mix+dt/1.4);
  const L=MODES[this.sec];if(L.length>1&&this.tMode>6.5){this.mi=(this.mi+1)%L.length;this.go(L[this.mi])}
  this.boost*=Math.pow(.35,dt);
  /* the tone: a steady hum with a soft beat on top, louder while the frequency glides to a new mode */
  const T=(performance.now()-this.t0)/1000,beat=Math.pow(Math.max(0,Math.sin(T*Math.PI*1.25)),6);
  const drive=(.32+.5*beat+1.3*this.boost)*this.drive;this.beat=beat;
  const K=(this.K||2.6)*drive,G=this.G||.9,px=this.px,py=this.py;
  for(let i=0;i<N;i++){const j=2*i;let x=p[j],y=p[j+1];const a=this.psi(x,y),a2=a*a,gx=(this.psi(x+e,y)**2-a2)/e,gy=(this.psi(x,y+e)**2-a2)/e;
   /* grains are thrown where the plate moves, and drift to the still nodal lines */
   const amp=Math.abs(a);let vx=v[j]*.82-gx*G*Math.min(1,drive*1.4)*14+(Math.random()-.5)*K*amp,vy=v[j+1]*.82-gy*G*Math.min(1,drive*1.4)*14+(Math.random()-.5)*K*amp;
   const dx=x-px,dy=y-py,d2=dx*dx+dy*dy;if(d2<6400){vx+=(Math.random()-.5)*3;vy+=(Math.random()-.5)*3}
   x+=vx;y+=vy;if(x<0){x=-x;vx=-vx}else if(x>w){x=2*w-x;vx=-vx}if(y<0){y=-y;vy=-vy}else if(y>h){y=2*h-y;vy=-vy}
   p[j]=x;p[j+1]=y;v[j]=vx;v[j+1]=vy}}
 draw(){const c=this.ctx,{p,v,N,w,h}=this;c.clearRect(0,0,w,h);const T=(performance.now()-this.t0)/1000;
  /* a slow band of light passing over the sand */
  const lx=w*(.5+.55*Math.sin(T*.13)),ly=h*(.5+.45*Math.cos(T*.09)),LR=Math.max(w,h)*.7;
  const al=this.alpha*this.dim,buckets=[[],[],[]];
  for(let i=0;i<N;i++){const j=2*i,x=p[j],y=p[j+1],sp=Math.abs(v[j])+Math.abs(v[j+1]),ld=1-Math.min(1,Math.hypot(x-lx,y-ly)/LR);const b=sp>1.2?2:(ld>.55?1:0);buckets[b].push(x,y)}
  const cols=['rgba(167,172,175,','rgba(216,232,236,','rgba(242,242,238,'],A=[.55,.75,.95],q=w<860?1.2:1.4;
  for(let b=0;b<3;b++){const B=buckets[b];c.fillStyle=cols[b]+(A[b]*al)+')';for(let k=0;k<B.length;k+=2)c.fillRect(B[k],B[k+1],q,q)}}
 start(){if(this.running)return;this.running=true;this.last=performance.now();requestAnimationFrame(this.loop)}
 loop(n){if(route!=='landing'){this.running=false;this.cv.style.display='none';return}this.cv.style.display='';
  const dt=Math.min(.05,(n-this.last)/1000);this.last=n;this.fit();this.dim+=(this.dimT-this.dim)*Math.min(1,dt*4);
  if(MO){this.step(dt);this.draw();requestAnimationFrame(this.loop)}else{this.settle();this.running=false}}
 settle(){this.mix=1;this.boost=0;const d=this.drive;this.drive=.6;for(let k=0;k<160;k++)this.step(1/60);this.drive=d;for(let i=0;i<this.N*2;i++)this.v[i]=0;this.draw()}}
let FIELD=null;Object.defineProperty(window,'__fd',{get:()=>({F:FIELD,M:MODES})});
