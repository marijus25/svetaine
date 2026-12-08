import {fieldsFor} from "./ocr-fields.mjs";
const $=id=>document.getElementById(id);
const status=$("ocr-busena"), host=$("ocr-fields"), zone=$("skelbimo-bandymas");
const controls=["ocr-upload","ocr-camera","ocr-demo"].map($);
const fields={name:$("ocr-model"),year:$("ocr-year"),distance:$("ocr-distance"),price:$("ocr-price")};
const CDN="https://cdn.jsdelivr.net/npm/";
let library;
const ocrLibrary=()=>library || (library=new Promise((resolve,reject)=>{
  const s=document.createElement("script"); s.src=CDN+"tesseract.js@6.0.1/dist/tesseract.min.js";
  s.integrity="sha384-"+$("ocr-script").dataset.sha384; s.crossOrigin="anonymous";
  s.onload=()=>resolve(window.Tesseract); s.onerror=()=>{library=null; s.remove(); reject(Error("OCR komponento nepavyko atsiųsti"));};
  document.head.append(s);
}));
$("ocr-upload").addEventListener("click",()=>$("ocr-file").click());
$("ocr-camera").addEventListener("click",()=>$("ocr-capture").click());
const valid=/^image\/(?:png|jpeg|webp|bmp|gif|x-ms-bmp)$/;
async function normalizedImage(blob) {
  const url=URL.createObjectURL(blob);
  try {
    const im=new Image(); im.src=url; await im.decode();
    const w=im.naturalWidth,h=im.naturalHeight;
    if(!w||!h||w*h>36000000) throw Error("Vaizdas per didelis");
    const scale=Math.min(1,1800/Math.max(w,h));
    const canvas=document.createElement("canvas"); canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
    const ctx=canvas.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(im,0,0,canvas.width,canvas.height);
    return canvas;
  } finally {URL.revokeObjectURL(url);}
}
let busy=false;
async function read(blobPromise) {
  if(busy)return;
  busy=true; host.hidden=true;
  $("skelbimoRezultatas").replaceChildren();
  $("gBusena").textContent="";
  for(const b of controls)b.disabled=true;
  status.textContent="Ruošiamas teksto skaitymas…";
  zone.setAttribute("aria-busy","true");
  let worker;
  try {
    const blob=await blobPromise;
    if(!valid.test(blob.type)||!blob.size||blob.size>12*1024*1024)throw Error("Pasirinkite JPG, PNG arba WebP vaizdą iki 12 MB");
    const [image,T]=await Promise.all([normalizedImage(blob),ocrLibrary()]);
    worker=await T.createWorker("lit",1,{
      workerPath: CDN+"tesseract.js@6.0.1/dist/worker.min.js",
      corePath: CDN+"tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js",
      langPath: CDN+"@tesseract.js-data/lit@1.0.0/4.0.0_best_int",
      logger: ({status:s,progress:q})=>{if(s==="recognizing text") status.textContent="Skaitomas tekstas: "+Math.round(q*100)+" %.";},
      errorHandler:()=>{},
    });
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SPARSE_TEXT});
    const result=await worker.recognize(image);
    const parsed=fieldsFor(result.data.text);
    for(const k of Object.keys(fields))fields[k].value=parsed[k]??"";
    const seen=Object.values(parsed).filter(x=>x!==null&&x!=="").length;
    host.hidden=false;
    status.textContent=seen===4 ? "Rasti visi keturi laukai. Patikrinkite juos prieš skaičiuodami."
       : "Rasti "+seen+" iš 4 laukų. Įrašykite trūkstamus duomenis arba pabandykite ryškesnę nuotrauką.";
  }catch(err){
    status.textContent=err.message.startsWith("Pasirinkite")?err.message
      :"Nuotraukos perskaityti nepavyko. Galite išbandyti kitą vaizdą arba įklijuoti tekstą.";
    $("bandymoTekstas").open=true;
  }finally{
    if(worker)await worker.terminate().catch(()=>{});
    zone.removeAttribute("aria-busy");
    for(const b of controls)b.disabled=false;
    busy=false;
  }
}
for(const id of ["ocr-file","ocr-capture"])$(id).addEventListener("change",e=>{
  const file=e.target.files?.[0]; e.target.value=""; if(file)read(file);
});
$("ocr-demo").addEventListener("click",()=>read(fetch("pavyzdys.png",{credentials:"omit"}).then(r=>{if(!r.ok)throw Error("Nėra vaizdo");return r.blob();})));
$("ocr-confirm").addEventListener("click",()=>{
  for(const input of Object.values(fields)){
    if(!input.value.trim()||!input.checkValidity()){status.textContent="Patikrinkite pažymėtą lauką.";input.focus();return;}
  }
  $("gKaina").value=fields.price.value;
  $("gKaina").dataset.ranka="1";
  $("gTekstas").value=fields.name.value+"\nKaina: "+fields.price.value.replace(".",",")+" €\nPagaminimo metai: "+fields.year.value+"\nRida: "+fields.distance.value+" km";
  $("gMygtukas").click();
  $("bandymoTekstas").open=false;
  const result=$("skelbimoRezultatas");
  if(result.childNodes.length){result.tabIndex=-1;result.focus({preventScroll:true});}
});
for (const b of controls) b.disabled=false;
