import { FFmpeg } from "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js";
import { toBlobURL } from "https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js";

const $ = id => document.getElementById(id);
const fileInput=$("videoFile"), video=$("preview"), info=$("fileInfo"), status=$("status");
let selectedFile=null, duration=0, ffmpeg=null, loading=null, objectUrl=null;
const setStatus=t=>status.textContent=t;
const fmt=s=>{const n=Math.max(0,Number(s)||0);return `${Math.floor(n/60)}m ${(n%60).toFixed(1)}s`};
fileInput.addEventListener("change",()=>{
  const f=fileInput.files?.[0]; if(!f)return;
  selectedFile=f; if(objectUrl)URL.revokeObjectURL(objectUrl);
  objectUrl=URL.createObjectURL(f); video.src=objectUrl; video.hidden=false;
  info.textContent=f.name+" · "+(f.size/1024/1024).toFixed(1)+" MB";
  video.onloadedmetadata=()=>{duration=video.duration;$("start").value="0";$("end").value=duration.toFixed(1);$("manual").disabled=false;$("auto").disabled=duration<3;setStatus("Video pronto · durata "+fmt(duration));};
});
async function getEngine(){
  if(ffmpeg?.loaded)return ffmpeg;
  if(loading)return loading;
  loading=(async()=>{
    setStatus("Caricamento motore video… Al primo avvio potrebbe volerci qualche minuto.");
    const engine=new FFmpeg();
    const workerURL = "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/worker.js";
const workerURL = await toBlobURL(
  "https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/worker.js",
  "text/javascript"
);

await engine.load({
  classWorkerURL: workerURL,
  coreURL: await toBlobURL(base + "/ffmpeg-core.js", "text/javascript"),
  wasmURL: await toBlobURL(base + "/ffmpeg-core.wasm", "application/wasm")
});
  classWorkerURL: await toBlobURL(workerURL, "text/javascript"),
  coreURL: await toBlobURL(base + "/ffmpeg-core.js", "text/javascript"),
  wasmURL: await toBlobURL(base + "/ffmpeg-core.wasm", "application/wasm")
});
    const base="https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd";
    await engine.load({coreURL:await toBlobURL(base+"/ffmpeg-core.js","text/javascript"),wasmURL:await toBlobURL(base+"/ffmpeg-core.wasm","application/wasm")});
    ffmpeg=engine; return engine;
  })();
  try{return await loading;}finally{loading=null;}
}
const safeName=s=>s.replace(/[^\w.-]+/g,"_").slice(0,40)||"clip";
async function makeClip(start,end,label,index,total){
  const engine=await getEngine();
  const ext=(selectedFile.name.split(".").pop()||"mp4").toLowerCase().replace(/[^a-z0-9]/g,"");
  const input="input."+ext, output=`clip_${index}.mp4`;
  await engine.writeFile(input,new Uint8Array(await selectedFile.arrayBuffer()));
  setStatus(`Creazione clip ${index} di ${total}…\nIntervallo: ${fmt(start)} – ${fmt(end)}`);
  await engine.exec(["-ss",String(start),"-i",input,"-t",String(end-start),"-map","0:v:0?","-map","0:a:0?","-c:v","libx264","-preset","ultrafast","-crf","23","-c:a","aac","-movflags","+faststart",output]);
  const data=await engine.readFile(output);
  const blob=new Blob([data.buffer],{type:"video/mp4"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=`${safeName(selectedFile.name.replace(/\.[^.]+$/,""))}_${label}.mp4`;a.textContent="Scarica "+a.download;
  $("downloads").appendChild(a);
  await engine.deleteFile(input);await engine.deleteFile(output);
}
async function run(jobs){
  if(!selectedFile)return;
  $("manual").disabled=true;$("auto").disabled=true;$("progress").style.display="block";$("bar").style.width="0%";$("downloads").innerHTML="";
  try{for(let i=0;i<jobs.length;i++){await makeClip(jobs[i][0],jobs[i][1],jobs[i][2],i+1,jobs.length);$("bar").style.width=((i+1)/jobs.length*100)+"%";}
    setStatus(`Completato! ${jobs.length} clip pronte. Tocca i link per salvarle.`);}
  catch(e){console.error(e);setStatus("Errore durante il taglio: "+(e?.message||e)+"\nProva con un video più corto o più leggero.");}
  finally{$("manual").disabled=false;$("auto").disabled=duration<3;}
}
$("manual").addEventListener("click",()=>{
  const s=Number($("start").value),e=Number($("end").value);
  if(!Number.isFinite(s)||!Number.isFinite(e)||s<0||e<=s||e>duration){setStatus("Intervallo non valido. Controlla inizio e fine.");return;}
  run([[s,e,"manuale"]]);
});
$("auto").addEventListener("click",()=>{
  if(duration<3){setStatus("Il video deve durare almeno 3 secondi.");return;}
  const part=duration/3;
  run([[0,part,"parte_1"],[part,part*2,"parte_2"],[part*2,duration,"parte_3"]]);
});
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
