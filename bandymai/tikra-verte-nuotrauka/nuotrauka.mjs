import {fieldsFor, combineFields} from "./ocr-fields.mjs?v=apziura";

const $ = id => document.getElementById(id);
const status = $("ocr-busena"), host = $("ocr-fields"), zone = $("skelbimo-bandymas");
const camera = $("ocr-camera"), upload = $("ocr-upload"), demo = $("ocr-demo"), confirm = $("ocr-confirm");
const list = $("ocr-kadru-sarasas"), photos = $("ocr-kadrai");
const fields = {name:$("ocr-model"), year:$("ocr-year"), distance:$("ocr-distance"), price:$("ocr-price")};
const fieldNames = {name:"modelis",year:"metai",distance:"rida",price:"kaina"};
const CDN = "https://cdn.jsdelivr.net/npm/";
const MAX = 8, maxBytes = 12 * 1024 * 1024;
const supported = /^image\/(?:png|jpeg|webp|bmp|gif|x-ms-bmp)$/;
const selected = [], exterior = $("auto-foto"), resets = [];
let photoBusy = false;
let busy = false, number = 0, library, worker, workerIdle, progressLabel = "";

function ocrLibrary() {
  return library || (library = new Promise((resolve,reject) => {
    const s = document.createElement("script"); s.src = CDN + "tesseract.js@6.0.1/dist/tesseract.min.js";
    s.integrity = "sha384-" + $("ocr-script").dataset.sha384; s.crossOrigin = "anonymous";
    s.onload = () => resolve(window.Tesseract);
    s.onerror = () => { library = null; s.remove(); reject(Error("OCR komponento nepavyko atsiųsti")); };
    document.head.append(s);
  }));
}
function endWorker() {
  clearTimeout(workerIdle);
  if (!worker) return;
  const old = worker;
  worker = null;
  void old.terminate().catch(() => {});
}
async function getWorker() {
  if (worker) return worker;
  const T = await ocrLibrary();
  const next = await T.createWorker("lit",1,{
    workerPath: CDN + "tesseract.js@6.0.1/dist/worker.min.js",
    corePath: CDN + "tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js",
    langPath: CDN + "@tesseract.js-data/lit@1.0.0/4.0.0_best_int",
    logger: ({status:s,progress:q}) => {
      if (s === "recognizing text" && busy) status.textContent = progressLabel + " " + Math.round(q * 100) + " %.";
    },
    errorHandler: () => {},
  });
  worker = next;
  await next.setParameters({tessedit_pageseg_mode:T.PSM.SPARSE_TEXT});
  return next;
}
async function imageCanvas(blob, limit) {
  if (!blob || !supported.test(blob.type) || !blob.size || blob.size > maxBytes)
    throw Error("Tinka JPG, PNG arba WebP failai iki 12 MB.");
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const w=im.naturalWidth,h=im.naturalHeight;
    if (!w || !h || w*h > 36000000) throw Error("Nuotrauka per didelė.");
    const scale = Math.min(1,limit/Math.max(w,h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1,Math.round(w*scale)); canvas.height=Math.max(1,Math.round(h*scale));
    const ctx = canvas.getContext("2d"); ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(im,0,0,canvas.width,canvas.height);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
function clearResult() {
  $("skelbimoRezultatas").replaceChildren();
  $("gBusena").textContent = "";
}
function syncControls() {
  for (const b of [camera, upload]) b.disabled = busy || photoBusy || selected.length >= MAX;
  demo.disabled = busy || photoBusy;
  demo.hidden = selected.length !== 0;
  confirm.disabled = busy || photoBusy;
  for (const i of Object.values(fields)) i.disabled = busy;
  for (const b of list.querySelectorAll("button")) b.disabled = busy || photoBusy;
  for (const b of exterior.querySelectorAll("button[data-pasirinkti]")) b.disabled = busy || photoBusy;
  camera.textContent = selected.length ? "Fotografuoti dar vieną kadrą" : "Fotografuoti skelbimą";
  upload.textContent = selected.length ? "Pridėti nuotraukų ar ekrano kopijų" : "Įkelti nuotraukas ar ekrano kopijas";
}
function render(note = "") {
  const {values,conflicts} = combineFields(selected.map(s => s.fields));
  const seen = Object.values(values).filter(v => v !== null && v !== "").length;
  list.replaceChildren();
  $("ocr-kadru-kiekis").textContent = "Skelbimo kadrai: " + selected.length + " iš " + MAX;
  photos.hidden = !selected.length;
  for (const shot of selected) {
    const li = document.createElement("li"), caption = document.createElement("span");
    const count = Object.values(shot.fields).filter(v => v !== null && v !== "").length;
    caption.textContent = "Kadras " + shot.id + " · " + (count ? "laukų nuskaityta: " + count : "duomenų neperskaityta");
    const drop = document.createElement("button"); drop.type = "button"; drop.textContent = "Pašalinti";
    drop.setAttribute("aria-label","Pašalinti skelbimo kadrą " + shot.id);
    drop.addEventListener("click",() => {
      if (busy || photoBusy) return;
      selected.splice(selected.indexOf(shot),1);
      if (!selected.length) { number = 0; resets.forEach(reset => reset()); $("auto-foto-busena").textContent=""; }
      clearResult(); render("Kadras pašalintas.");
      const next = list.querySelector("button");
      (next || (getComputedStyle(camera).display === "none" ? upload : camera)).focus();
    });
    li.append(caption,drop); list.append(li);
  }
  for (const [k,i] of Object.entries(fields)) i.value = values[k] ?? "";
  host.hidden = exterior.hidden = !selected.length;
  const mismatches = conflicts.map(k => fieldNames[k]).join(", ");
  status.textContent = [
    note,
    selected.length ? ("Rasta " + seen + " iš 4 laukų.") : "",
    conflicts.length ? "Kadrų duomenys nesutampa (" + mismatches + "). Tuščius laukus patikslinkite." : "",
    selected.length === MAX ? "Norėdami pridėti naują kadrą, pašalinkite vieną iš įkeltų." : "",
  ].filter(Boolean).join(" ");
  syncControls();
}
async function addFrames(sources) {
  if (busy || photoBusy || !sources.length) return;
  const allowed = sources.slice(0,MAX-selected.length);
  if (!allowed.length) return;
  let unreadable=0, failed=0, engineUnavailable = false;
  busy = true;
  clearTimeout(workerIdle);
  zone.setAttribute("aria-busy","true");
  syncControls();
  clearResult();
  try {
    for (const [index,source] of allowed.entries()) {
      progressLabel = "Skaitomas kadras " + (index + 1) + " iš " + allowed.length + ".";
      status.textContent = progressLabel;
      let canvas;
      try { canvas = await imageCanvas(await source(),1800); }
      catch { failed++; continue; }
      let parsed;
      try {
        const w = await getWorker();
        const result = await w.recognize(canvas);
        parsed = fieldsFor(result.data.text);
      } catch {
        endWorker();
        engineUnavailable = true;
        break;
      } finally { canvas.width = canvas.height = 1; }
      if (!Object.values(parsed).some(v => v !== null && v !== "")) unreadable++;
      selected.push({id:++number,fields:parsed});
    }
  } finally {
    busy = false; zone.removeAttribute("aria-busy");
    workerIdle = setTimeout(endWorker,45000);
    const notes = [];
    if (sources.length > allowed.length) notes.push("Daugiausia galima pridėti " + MAX + " kadrus.");
    if (failed) notes.push("Nepavyko atidaryti failų: " + failed + ". Tinka JPG, PNG arba WebP iki 12 MB.");
    if (unreadable) notes.push("Kai kuriuose kadruose neįskaitėme duomenų. Pabandykite ryškesnę nuotrauką.");
    if (engineUnavailable) notes.push("Teksto nuskaitymas nepasileido. Pabandykite dar kartą arba įklijuokite tekstą.");
    if (engineUnavailable) $("bandymoTekstas").open = true;
    render(notes.join(" "));
  }
}
upload.addEventListener("click",() => $("ocr-file").click());
camera.addEventListener("click",() => $("ocr-capture").click());
for (const id of ["ocr-file","ocr-capture"]) $(id).addEventListener("change",e => {
  const files = Array.from(e.target.files || []);
  e.target.value = "";
  void addFrames(files.map(f => () => f));
});
demo.addEventListener("click",() => {
  if (selected.length) return;
  const sources = ["pavyzdys-virsus.png","pavyzdys-duomenys.png"];
  void addFrames(sources.map(url => async () => {
    const r = await fetch(url,{credentials:"omit"});
    if (!r.ok) throw Error("Pavyzdžio failo nėra");
    return r.blob();
  }));
});
confirm.addEventListener("click",() => {
  if (busy || photoBusy || !selected.length) return;
  for (const i of Object.values(fields)) {
    if (!i.value.trim() || !i.checkValidity()) { status.textContent="Patikrinkite pažymėtą lauką."; i.focus(); return; }
  }
  $("gKaina").value = fields.price.value;
  $("gKaina").dataset.ranka = "1";
  $("gTekstas").value = fields.name.value + "\nKaina: " + fields.price.value.replace(".",",") +
    " €\nPagaminimo metai: " + fields.year.value + "\nRida: " + fields.distance.value + " km";
  $("gMygtukas").click();
  $("bandymoTekstas").open = false;
  const result = $("skelbimoRezultatas");
  if (result.childNodes.length) { result.tabIndex=-1; result.focus({preventScroll:true}); }
});

// The local cutout never becomes a listing OCR input or a price signal.
for (const cell of document.querySelectorAll("[data-vaizdas]")) {
  const buttons = [...cell.querySelectorAll("button[data-pasirinkti]")];
  const mini = cell.querySelector(".tv-auto-mini"), label = cell.dataset.vaizdas;
  const notice = $("auto-foto-busena");
  const uploadLabel = buttons[0].getAttribute("aria-label");
  let preview;
  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    preview = null;
    mini.replaceChildren(); mini.hidden = true;
    buttons[0].textContent = "Įkelti"; buttons[0].setAttribute("aria-label",uploadLabel);
  }
  resets.push(reset);
  for (const button of buttons) {
    const input=cell.querySelector(`input[data-pasirinkti="${button.dataset.pasirinkti}"]`);
    button.addEventListener("click",() => input.click());
    input.addEventListener("change",async () => {
      const file = input.files[0]; input.value = "";
      if (!file || busy || photoBusy || !selected.length) return;
      photoBusy = true; syncControls();
      const existingDrop = mini.querySelector("button");
      if (existingDrop) existingDrop.disabled = true;
      notice.textContent = "Atskiriamas automobilis nuo fono: " + label.toLocaleLowerCase("lt") + ". Pirmą kartą gali užtrukti.";
      let canvas;
      try {
        try {canvas=await imageCanvas(file,1280);}
        catch (err) {notice.textContent=err.message; return;}
        // Let the status paint before the on-device model works.
        await new Promise(resolve => setTimeout(resolve,35));
        const {isolateCar} = await import("./auto-vaizdas.mjs?v=4");
        const out = await isolateCar(canvas);
        if (out.status !== "ok") {
          notice.textContent = out.status === "ambiguous"
            ? "Matosi keli galimi automobiliai. Įkelkite vieno automobilio nuotrauką."
            : "Automobilio aiškiai neatpažinome. Įkelkite stambesnę ir ryškesnę nuotrauką.";
          return;
        }
        reset(); preview=URL.createObjectURL(out.blob);
        const im=document.createElement("img"); im.src=preview; im.alt=label + ": išskirtas automobilis";
        const remove=document.createElement("button"); remove.type="button"; remove.textContent="Pašalinti";
        remove.setAttribute("aria-label","Pašalinti vaizdą: " + label);
        remove.addEventListener("click",() => {
          reset(); notice.textContent = "Vaizdas pašalintas: " + label + "."; buttons[0].focus();
        });
        mini.replaceChildren(im,remove); mini.hidden = false;
        buttons[0].textContent = "Keisti"; buttons[0].setAttribute("aria-label","Keisti vaizdą: " + label);
        notice.textContent = "Automobilis atskirtas nuo fono: " + label.toLocaleLowerCase("lt") + ".";
      } catch {
        notice.textContent = "Automobilio atpažinimo nepavyko paleisti. Bandykite dar kartą arba tęskite be išorės nuotraukų.";
      } finally {
        if (canvas) canvas.width=canvas.height=1;
        if (existingDrop) existingDrop.disabled = false;
        photoBusy = false; syncControls();
      }
    });
  }
}
syncControls();
