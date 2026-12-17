import { useEffect, useRef, useState } from "react";

export default function Scanner({ paused, read }: { paused:boolean; read:(value:string)=>void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error,setError] = useState(false);
  const handler = useRef({paused,read});
  useEffect(()=>{handler.current={paused,read}},[paused,read]);
  useEffect(()=>{
    let stream:MediaStream | undefined, stopped=false, timer:number, last="";
    const el=video.current!;
    async function start(){
      try {
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
        if(stopped){ stream.getTracks().forEach(t=>t.stop()); return; }
        el.srcObject=stream;
        await el.play();
        const decode=(await import("jsqr")).default;
        const canvas=document.createElement("canvas");
        const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
        const tick=()=>{
          if(stopped) return;
          if(!handler.current.paused && el.videoWidth && el.readyState>=2){
            const scale=Math.min(1,720/Math.max(el.videoWidth,el.videoHeight));
            const w=canvas.width=Math.round(el.videoWidth*scale),h=canvas.height=Math.round(el.videoHeight*scale);
            ctx.drawImage(el,0,0,w,h);
            const data=decode(ctx.getImageData(0,0,w,h).data,w,h)?.data || "";
            if(data && data!==last) handler.current.read(data);
            last=data;
          }
          timer=window.setTimeout(tick,200);
        };
        tick();
      } catch {
        stream?.getTracks().forEach(t=>t.stop());
        if(!stopped) setError(true);
      }
    }
    void start();
    return ()=>{stopped=true; clearTimeout(timer); stream?.getTracks().forEach(t=>t.stop());};
  },[]);
  if(error) return <p role="alert">No pudimos abrir la cámara. Usá HTTPS y permití el acceso, o buscá por número o código.</p>;
  return <video hidden={paused} ref={video} muted playsInline autoPlay aria-label="Lector de QR" />;
}
