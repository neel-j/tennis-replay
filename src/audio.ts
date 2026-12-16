import {Vector3,type Camera} from 'three/webgpu'
import {ballAt,shots} from './rally'

export function sound(camera:Camera){
  let ctx:AudioContext|undefined, on=false
  const events=shots.flatMap(s=>[s.t,s.bounce]).slice(1)
  function impact(t:number,bounce:boolean){
    if(!ctx)return
    const {x,y,z}=ballAt(t)
    const p=new Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse)
    const at=ctx.currentTime
    const pan=new PannerNode(ctx,{panningModel:'HRTF',positionX:p.x*2,positionY:p.y,positionZ:p.z,rolloffFactor:.32,refDistance:12})
    pan.connect(ctx.destination)
    const amp=new GainNode(ctx);amp.connect(pan)
    amp.gain.setValueAtTime(bounce?.19:.32,at)
    amp.gain.exponentialRampToValueAtTime(.0001,at+.18)
    const tone=ctx.createOscillator()
    tone.frequency.setValueAtTime(bounce?175:360,at)
    tone.frequency.exponentialRampToValueAtTime(bounce?79:156,at+.065)
    tone.connect(amp);tone.start();tone.stop(at+.2)
    const noise=ctx.createBuffer(1,Math.ceil(.05*ctx.sampleRate),ctx.sampleRate)
    const values=noise.getChannelData(0)
    for(let i=0;i<values.length;i++)values[i]=(Math.random()-.5)*Math.exp(-i/700)
    const src=ctx.createBufferSource();src.buffer=noise
    src.connect(amp);src.start()
  }
  return {
    toggle(){
      ctx??=new AudioContext()
      on=!on
      if(on)void ctx.resume()
      return on
    },
    step(prev:number,t:number){
      if(!on||t-prev>.18||t<=prev)return
      events.forEach((e,i)=>{if(prev<e&&t>=e)impact(e,i%2===0)})
    }
  }
}
