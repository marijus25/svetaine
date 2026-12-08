"use strict";
const cdn="https://cdn.jsdelivr.net/npm/";
const wasm=cdn+"@tensorflow/tfjs-backend-wasm@4.22.0/dist/";
const modelURL="https://www.kaggle.com/models/tensorflow/deeplab/tfjs/pascal/1/";
let ready;
async function asset(url, integrity) {
  const res=await fetch(url,{credentials:"omit",signal:AbortSignal.timeout(45000),integrity});
  if (!res.ok) throw Error("Komponentas nepasiekiamas.");
  return res.arrayBuffer();
}
async function lib(url, integrity) {
  const buf=await asset(url,integrity);
  const local=URL.createObjectURL(new Blob([buf],{type:"text/javascript"}));
  try {importScripts(local);} finally {URL.revokeObjectURL(local);}
}
async function modelFile(name, hash) {
  const buf=await asset(modelURL+name+"?tfjs-format=file");
  const digest=[...new Uint8Array(await crypto.subtle.digest("SHA-256",buf))].map(x=>x.toString(16).padStart(2,"0")).join("");
  if (digest !== hash) throw Error("Modelio failo kontrolinė suma nesutampa.");
  return buf;
}
async function prepare() {
  const [json,weightData]=await Promise.all([
    modelFile("model.json","66a2de3503ffd282e42ed21d034a09a94fae4953ac0314e5f99b514fff8f23f6"),
    modelFile("group1-shard1of1","8ca98457ecf6fbd685f514b1de414eff880aad53337a2acc3c021a6e235ab68c"),
    (async()=>{
      await lib(cdn+"@tensorflow/tfjs@4.22.0/dist/tf.min.js","sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre");
      try {
        await lib(wasm+"tf-backend-wasm.min.js","sha384-8zJmraBl5B7v26aoZux6x4HhlWKyW2wD1RVC4LUkQxHS99ATPEvmsTL6D44t0Acv");
        self.tf.wasm.setThreadsCount(1); self.tf.wasm.setWasmPaths(wasm);
        if (await self.tf.setBackend("wasm")) return;
      } catch { /* Let the CPU worker try as a fallback without blocking the page. */ }
      await self.tf.setBackend("cpu");
    })(),
  ]);
  const {modelTopology,weightsManifest}=JSON.parse(new TextDecoder().decode(json));
  return self.tf.loadGraphModel(self.tf.io.fromMemory({modelTopology,weightData,weightSpecs:weightsManifest[0].weights}));
}
self.onmessage=async({data:{w,h,rgb}})=>{
  try {
    ready ||= prepare();
    const model=await ready;
    const input=self.tf.tensor4d(rgb,[1,h,w,3],"int32");
    let out;
    try {
      out=await model.executeAsync(input,"SemanticPredictions");
      const labels=Uint8Array.from(out.dataSync());
      if (labels.length !== w*h) throw Error("Netinkamas modelio atsakymas.");
      self.postMessage({labels},[labels.buffer]);
    } finally {input.dispose(); out?.dispose();}
  } catch (e) {self.postMessage({error:e.message || "Nepavyko paleisti modelio."});}
};
