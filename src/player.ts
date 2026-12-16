import * as T from 'three/webgpu'
import {V,mesh,capsule,material,softSpot} from './court'
import {clamp,position,ease,shots} from './rally'

// Articulated figures. Racket targets and footwork are sampled by media time
// so posing a paused frame doesn't depend on the direction of playback.
export function player(scene:T.Scene,p:number){
  const group=new T.Group()
  scene.add(group)
  const skin=p?0xbb734a:0xeaa174, shirt=p?0xff2868:0x851c48, shorts=p?0xfff9ec:0x20405a
  const white=0xfcfdff, hair=p?0x261919:0x974b31, cap=0x294866
  const dot=(color:number,a:number,b=a,c=a,parent:T.Object3D=group)=>{
    const m=mesh(parent,new T.SphereGeometry(1,14,11),material(color))
    m.scale.set(a,b,c);return m
  }
  const body=capsule(group,shirt,.172,.238)
  const hips=dot(shorts,.202,.145,.144)
  const collar=dot(shirt,.233,.123,.16)
  const neck=capsule(group,skin,.071)
  const head=new T.Group();group.add(head)
  dot(skin,.114,.145,.122,head)
  dot(skin,.022,.031,.034,head).position.set(0,-.013,-.115)
  dot(hair,.125,.118,.125,head).position.set(0,.063,.024)
  for(const k of [-1,1]){
    dot(skin,.025,.037,.021,head).position.set(.112*k,0,.01)
    dot(hair,.011,.008,.008,head).position.set(.048*k,.015,-.112)
  }
  if(!p){
    dot(cap,.135,.099,.145,head).position.set(0,.097,0)
    dot(cap,.13,.014,.108,head).position.set(0,.08,-.124)
  }
  const racket=new T.Group();group.add(racket)
  // Origin is the centre of the strings. Local -Y points down the handle.
  const rim=mesh(racket,new T.TorusGeometry(.161,.014,8,42),material(p?0x487780:0x102035))
  rim.scale.y=1.27
  const stringPts=[]
  for(let i=-6;i<=6;i++){
    const x=.023*i,z=Math.sqrt(.16**2-x*x)
    stringPts.push(x,z*1.26,0,x,-z*1.26,0,z,x*1.26,0,-z,x*1.26,0)
  }
  const strings=new T.BufferGeometry()
  strings.setAttribute('position',new T.Float32BufferAttribute(stringPts,3))
  racket.add(new T.LineSegments(strings,new T.LineBasicMaterial({color:0xe3eced,transparent:true,opacity:.55})))
  for(const k of [-1,1])capsule(racket,0x142337,.012)(new V(k*.092,-.17,0),new V(0,-.332,0))
  capsule(racket,white,.022)(new V(0,-.32,0),new V(0,-.524,0))
  const shadow=softSpot(scene,1.4)
  const limbs=[-1,1].map(k=>({
    k,shoulder:dot(shirt,.097),sleeve:capsule(group,shirt,.099,.081),
    arm:capsule(group,skin,.072,.057),forearm:capsule(group,skin,.059,.039),
    elbow:dot(skin,.057),hand:dot(skin,.055,.069,.055),band:capsule(group,p?white:cap,.047),
    thigh:capsule(group,skin,.103,.068),pant:capsule(group,shorts,.125,.109),
    knee:dot(skin,.069),calf:capsule(group,skin,.073,.038),sock:capsule(group,white,.057,.049),
    foot:dot(white,.078,.069,.162),sole:dot(p?0xf4e1ba:0xaed4e3,.079,.027,.165)
  }))
  const sign=p?-1:1
  const contacts=shots.filter((_,i)=>i%2===p)
  const down=new V(0,1,0)
  // Use integrated court distance for the stride phase, even during scrubs.
  const step=[0]
  for(let f=1;f<=1966;f++){
    const a=position((f-1)/60,p),b=position(f/60,p)
    step.push(step[f-1]+Math.hypot(a.x-b.x,a.z-b.z)*2.3)
  }
  return (t:number)=>{
    const {x,z}=position(t,p)
    const a=position(t-.08,p),b=position(t+.08,p)
    const vel=new V(b.x-a.x,0,b.z-a.z).multiplyScalar(6.25)
    const speed=clamp(vel.length()/4.7),dir=vel.normalize()
    const f=Math.min(1965,t*60),phase=T.MathUtils.lerp(step[Math.floor(f)],step[Math.ceil(f)],f%1)
    const s=contacts.reduce((a,b)=>Math.abs(a.t-t)<Math.abs(b.t-t)?a:b)
    const dt=t-s.t,side=s.side
    const swing=ease(1-Math.abs(dt)/.47)
    const service=p===0?1-ease(t/.45):0
    const dive=p?ease((t-31.52)/.47):0
    const slide=p?Math.exp(-(((t-23.84)/.29)**2)):0
    const lunge=clamp((1.15-s.y)*1.15+.18)*swing
    const up=p?0:ease((t-32)/.49)
    const forward=new V(0,0,-sign)
    const right=new V(sign,0,0)
    const y=.886-.236*lunge-.37*slide+.058*speed*Math.abs(Math.sin(phase))+.16*service
    const hip=new V(x,y,z).addScaledVector(dir,-.075*speed)
    hip.lerp(new V(x-.13,.205+.46*Math.sin(dive*Math.PI),z),dive)
    hips.position.copy(hip)
    const chest=hip.clone().add(new V(side*swing*.132,.503-lunge*.092-service*.15,-sign*(.116+lunge*.17+service*.22))).addScaledVector(dir,.092*speed)
    chest.lerp(hip.clone().add(new V(.49,0,.15)),dive)
    body(hip,chest);collar.position.copy(chest)
    const chin=chest.clone().add(new V(.23*dive,.229*(1-dive),-.075*sign))
    head.position.copy(chin);neck(chest,chin)
    head.rotation.set(-.08-swing*.18,(p?Math.PI:0)-side*sign*swing*.58,-1.4*dive,'YXZ')
    const target=new V(s.x-x,s.y,s.z-z)
    const ready=new V(.11*sign,1.36,-.78*sign)
    const wind=clamp(-dt/.3),follow=clamp(dt/.31)
    const stroke=target.clone().add(new V(-side*(follow*1.56+wind*.36),wind*.49+follow*.77,sign*(wind*.93-follow*.32)))
    if(dt<0)stroke.y+=.16*Math.sin(wind*Math.PI)
    const center=ready.lerp(stroke,ease(1-Math.abs(dt)/.61))
    center.lerp(new V(-.55,1.01,-.34),service)
    center.lerp(new V(.85,1.97,-.13),up)
    center.lerp(new V(1.68,.23,.36),dive)
    center.x+=x;center.z+=z
    const handDir=new V(.1,.89,-.45).lerp(new V(side,.12+wind*.44+follow*1.3,sign*(wind-.29)),swing)
    handDir.lerp(new V(-.8,-.6,0),service).lerp(new V(.86,.49,0),up).lerp(new V(1,0,0),dive).normalize()
    const grip=center.clone().addScaledVector(handDir,-.44)
    racket.position.copy(center)
    const normal=new V().crossVectors(handDir,forward).normalize()
    racket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(normal,handDir,new V().crossVectors(normal,handDir)))
    for(const l of limbs){
      const k=l.k
      const shoulder=chest.clone().addScaledVector(right,k*.203*(1-dive))
      shoulder.z+=k*.19*side*swing+k*.173*dive
      const hand=k===1?grip:chest.clone().addScaledVector(right,-.33).addScaledVector(forward,.51)
      if(k<0){
        hand.y-=.14
        hand.lerp(grip.clone().addScaledVector(handDir,.09),side===-sign&&s.name!=='Backhand slice'?swing:0)
        hand.addScaledVector(right,-swing*.16)
        hand.lerp(new V(x+.46,1.58,z),service)
        hand.lerp(new V(x+.71,.14,z-.23),dive)
      }
      const elbow=shoulder.clone().lerp(hand,.52)
      elbow.y-=Math.sqrt(Math.max(.004,.34**2-shoulder.distanceToSquared(hand)/4))*(1-dive)
      elbow.addScaledVector(right,k*.09)
      l.shoulder.position.copy(shoulder);l.hand.position.copy(hand);l.elbow.position.copy(elbow)
      l.arm(shoulder,elbow);l.sleeve(shoulder,shoulder.clone().lerp(elbow,.56));l.forearm(elbow,hand)
      l.band(elbow.clone().lerp(hand,.58),elbow.clone().lerp(hand,.82))
      const thigh=hip.clone().addScaledVector(right,k*.108)
      const stride=Math.sin(phase)*k*speed
      const foot=new V(x,.087,z).addScaledVector(right,k*(.333-.167*speed+.31*lunge+.17*slide)).addScaledVector(dir,stride*.503)
      foot.y+=Math.max(0,Math.cos(phase)*k)*.33*speed*(1-lunge)+service*(k===1?.49:.13)
      foot.lerp(new V(x-.94,.13+.5*Math.sin(dive*Math.PI)+.12*(1+k),z+.22*k-.15),dive)
      const knee=thigh.clone().lerp(foot,.5).addScaledVector(forward,Math.sqrt(Math.max(.003,.437**2-thigh.distanceToSquared(foot)/4)))
      knee.y=Math.max(.11,knee.y)
      l.thigh(thigh,knee);l.pant(thigh,thigh.clone().lerp(knee,.55));l.calf(knee,foot);l.knee.position.copy(knee)
      l.sock(knee.clone().lerp(foot,.55),foot)
      l.foot.position.copy(foot).addScaledVector(forward,.051)
      l.foot.rotation.y=l.sole.rotation.y=-.23*k+.9*dive
      l.sole.position.copy(l.foot.position).addScaledVector(down,-.046)
    }
    shadow.position.set(x,.016,z)
  }
}
