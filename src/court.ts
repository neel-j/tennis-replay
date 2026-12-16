import * as T from 'three/webgpu'
import {positionWorld, cameraPosition, vec3, texture, uv, float} from 'three/tsl'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export const V=T.Vector3
const white=0xf3fcff
export function material(color:number) { return new T.MeshStandardMaterial({color,roughness:.72}) }
export function mesh(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0) {
  const a=new T.Mesh(g,m)
  a.position.set(x,y,z)
  a.castShadow=a.receiveShadow=true
  parent.add(a)
  return a
}
export function capsule(parent:T.Object3D, color:number, radius:number, end=radius){
  const a=mesh(parent,new T.CylinderGeometry(end,radius,1,12),material(color))
  const up=new V(0,1,0),dir=new V()
  return (start:T.Vector3,finish:T.Vector3)=>{
    dir.subVectors(finish,start)
    a.position.lerpVectors(start,finish,.5)
    a.scale.y=dir.length()+.012
    a.quaternion.setFromUnitVectors(up,dir.normalize())
  }
}
function courtMap(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=4096
  const ctx=c.getContext('2d')!
  ctx.translate(1024,2048)
  ctx.scale(2048/18,4096/36)
  ctx.fillStyle='#3886a2';ctx.fillRect(-9,-18,18,36)
  ctx.fillStyle='#2e61ab';ctx.fillRect(-5.485,-11.885,10.97,23.77)
  ctx.fillStyle='#fafcff'
  function stripe(x:number,z:number,w:number,l:number){ctx.fillRect(x-w/2,z-l/2,w,l)}
  stripe(0,0,.054,12.8)
  for(const sign of [-1,1]){
    stripe(0,6.4*sign,8.23,.065)
    stripe(0,11.847*sign,10.97,.08)
    stripe(0,11.75*sign,.06,.24)
    stripe(sign*5.455,0,.06,23.76)
    stripe(sign*4.09,0,.06,23.76)
    ctx.save()
    ctx.rotate(sign===1?0:Math.PI)
    ctx.scale(.01,.01)
    ctx.fillStyle='#ffffff99';ctx.font='800 91px Arial';ctx.textAlign='center'
    ctx.fillText('M I A M I',0,1605)
    ctx.restore()
  }
  const px=ctx.getImageData(0,0,c.width,c.height)
  let seed=97
  for(let i=0;i<px.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const n=(seed/4294967296-.5)*24
    for(let j=0;j<3;j++)px.data[i+j]+=n
  }
  ctx.putImageData(px,0,0)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  return tex
}
export function softSpot(parent:T.Object3D,size:number,bright=false){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')!, grad=ctx.createRadialGradient(48,48,0,48,48,48)
  const color=bright?'215,255,40':'0,10,30'
  grad.addColorStop(0,'rgba('+color+',.87)');grad.addColorStop(.35,'rgba('+color+',.34)');grad.addColorStop(1,'rgba('+color+',0)')
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
  const sprite=mesh(parent,new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:bright?.85:.65
  }))
  sprite.castShadow=sprite.receiveShadow=false
  sprite.rotation.x=-Math.PI/2
  return sprite
}
export function court(scene:T.Scene){
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,col:number)=>
    mesh(scene,new T.BoxGeometry(w,h,d),material(col),x,y,z)
  mesh(scene,new RoundedBoxGeometry(18.16,.46,36.16,3,.09),material(0x163750),0,-.26)
  mesh(scene,new RoundedBoxGeometry(18.12,.13,36.12,3,.04),material(0x65aec0),0,-.07)
  // TSL surface shading: cool grazing reflections and two soft banks of court lighting.
  const ground=new T.MeshStandardNodeMaterial()
  const view=cameraPosition.sub(positionWorld).normalize()
  const rim=float(1).sub(view.y.abs()).pow(4)
  const spread=positionWorld.x.div(11).pow(2).add(positionWorld.z.div(24).pow(2))
  const light=float(1.12).sub(spread.mul(.26))
  const reflection=view.reflect(vec3(0,1,0)).dot(vec3(-.45,.72,-.53).normalize()).max(0).pow(12)
  ground.colorNode=texture(courtMap(),uv()).rgb.mul(light)
  ground.emissiveNode=vec3(.12,.22,.33).mul(rim.mul(.53).add(reflection.mul(.14)))
  ground.roughness=.84
  const court=mesh(scene,new T.PlaneGeometry(18,36),ground)
  court.rotation.x=-Math.PI/2;court.castShadow=false
  const netHeight=(x:number)=>.914+.156*(x/6.4)**2
  const lines:number[]=[]
  for(let i=0;i<=256;i++){
    const x=i/20-6.4
    lines.push(x,.025,0,x,netHeight(x),0)
    if(i<256)for(let j=0;j<19;j++)lines.push(x,netHeight(x)*j/19,0,x+.05,netHeight(x+.05)*j/19,0)
  }
  const grid=new T.BufferGeometry()
  grid.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  scene.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:0x091727,transparent:true,opacity:.48})))
  const rail=new T.CatmullRomCurve3(Array.from({length:33},(_,i)=>new V(i*.4-6.4,netHeight(i*.4-6.4),0)))
  mesh(scene,new T.TubeGeometry(rail,40,.037,8),material(white))
  box(0,.46,0,.06,.92,.04,white)
  for(const sign of [-1,1]){
    const x=sign*6.4
    mesh(scene,new T.CylinderGeometry(.068,.078,1.16,14),material(0x132633),x,.58)
    box(x,.058,0,.26,.116,.32,0x132633)
    box(x,1.11,0,.14,.04,.14,white)
    // Courtside benches, cushions and small courtside coolers
    for(const z of [-4.2,4.2]){
      const x=sign*8.23
      for(const dz of [-1.03,1.03])box(x,.24,z+dz,.58,.48,.095,0xd5e3ea)
      box(x,.48,z,.59,.12,2.48,white)
      box(x+sign*.29,.79,z,.1,.54,2.48,0x192f52)
      for(let i=-1;i<2;i++) box(x,.565,z+i*.8,.53,.07,.76,0x253f66)
      box(x,.24,z+Math.sign(z)*1.66,.5,.48,.55,0x173765)
      box(x,.48,z+Math.sign(z)*1.66,.53,.07,.58,white)
    }
  }
  for(const i of [-1,1])for(const j of [-1,1]){
    capsule(scene,0xdde8f4,.04)(new V(-7.55+i*.55,0,.57*j),new V(-7.55+i*.37,2.08,.38*j))
  }
  for(let i=1;i<=6;i++)box(-7+.03*i,.3*i,0,.11,.045,1.1-.05*i,white)
  box(-7.55,1.99,0,.92,.16,.98,0x14253b)
  box(-7.86,2.32,0,.16,.76,.9,0x173363)
  const sun=new T.DirectionalLight(0xfff6e6,2.05)
  sun.position.set(8,13,6)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:.2,far:48})
  sun.shadow.normalBias=.019;sun.shadow.bias=-.00025;sun.shadow.radius=2
  scene.add(sun,new T.HemisphereLight(0xf2faff,0xbccdff,1.65))
}
