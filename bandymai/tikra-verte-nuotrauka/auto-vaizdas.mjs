import {dominantCar} from "./auto-mask.mjs?v=1";

let worker,timer;
function closeWorker() {
  clearTimeout(timer);
  if (worker) {worker.terminate(); worker=null;}
}
function selectLabels(w,h,rgb) {
  clearTimeout(timer);
  worker ||= new Worker(new URL("./auto-segment-worker.js?v=1",import.meta.url));
  return new Promise((resolve,reject) => {
    const fail=(message)=>{closeWorker(); reject(Error(message));};
    timer=setTimeout(()=>fail("Vaizdo patikra užtruko per ilgai."),55000);
    worker.onerror=e=>fail(e.message || "Vaizdo patikra nepasileido.");
    worker.onmessage=({data})=>{
      if (data.error) {fail(data.error); return;}
      clearTimeout(timer); timer=setTimeout(closeWorker,30000);
      resolve(data.labels);
    };
    worker.postMessage({w,h,rgb},[rgb.buffer]);
  });
}
function makeCanvas(w,h) {
  const c=document.createElement("canvas"); c.width=w; c.height=h;
  return c;
}
export async function isolateCar(input) {
  const ratio=257/Math.max(input.width,input.height);
  const w=Math.max(1,Math.round(ratio*input.width)), h=Math.max(1,Math.round(ratio*input.height));
  if (w<24 || h<24) return {status:"unknown"};
  const small=makeCanvas(w,h), sample=small.getContext("2d",{willReadFrequently:true});
  sample.drawImage(input,0,0,w,h);
  const flat=sample.getImageData(0,0,w,h).data;
  const rgb=new Int32Array(w*h*3);
  for (let i=0;i<w*h;i++) for (let c=0;c<3;c++) rgb[3*i+c]=flat[4*i+c];
  small.width=small.height=1;
  const labels=await selectLabels(w,h,rgb);
  const crop=dominantCar(labels,w,h);
  if (!crop || crop.status !== "ok") return {status:crop?.status || "unknown"};

  const mask=makeCanvas(w,h), ctx=mask.getContext("2d");
  const alpha=ctx.createImageData(w,h);
  for (let i=0;i<crop.mask.length;i++) if (crop.mask[i]) alpha.data[4*i+3]=255;
  ctx.putImageData(alpha,0,0);
  const x0=Math.floor(crop.left/w*input.width), y0=Math.floor(crop.top/h*input.height);
  const dw=Math.ceil((crop.right+1)/w*input.width)-x0, dh=Math.ceil((crop.bottom+1)/h*input.height)-y0;
  const scale=Math.min(1,640/Math.max(dw,dh));
  const out=makeCanvas(Math.max(1,Math.round(dw*scale)),Math.max(1,Math.round(dh*scale)));
  const outCtx=out.getContext("2d");
  outCtx.drawImage(input,x0,y0,dw,dh,0,0,out.width,out.height);
  outCtx.globalCompositeOperation="destination-in";
  outCtx.imageSmoothingEnabled=false;
  outCtx.drawImage(mask,0,0,w,h,-x0*out.width/dw,-y0*out.height/dh,input.width*out.width/dw,input.height*out.height/dh);
  const blob=await new Promise(resolve=>out.toBlob(resolve,"image/png"));
  out.width=out.height=mask.width=mask.height=1;
  if (!blob) throw Error("No cutout.");
  return {status:"ok",blob};
}
