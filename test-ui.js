"use strict";
// Dependency-free event smoke test. Not a rendering or screen-reader test.
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm");
const read = file=>fs.readFileSync(__dirname + "/" + file,"utf8");
class Element {
  constructor() { this.children=[];this.files=[];this.value="";this.textContent="";this.clientWidth=390; }
  setAttribute(key,value){this[key]=value;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  click(){}
  remove(){}
  focus(){}
  getContext(){return {scale(){},fillText(){},fillRect(){},strokeRect(){}}}
}
const refs = Object.fromEntries([...read("index.html").matchAll(/ id="([a-z]+)"/g)].map(m=>[m[1],new Element()]));
refs.min.value="300";
const fakeDocument={body:new Element(),documentElement:{},getElementById:id=>refs[id],createElement:()=>new Element(),querySelectorAll:()=>[]};
let exported;
const env={document:fakeDocument,navigator:{language:"en"},window:{addEventListener(){}},devicePixelRatio:2,
   TextDecoder,Blob,URL:{createObjectURL(blob){exported=blob;return "blob:test";}},setTimeout(){}};
vm.runInNewContext(read("core.js")+"\n"+read("app.js"),env);
const supply=(data)=>[{size:Buffer.byteLength(data),arrayBuffer:async()=>Buffer.from(data)}];
(async()=>{
 assert.equal(refs.error.textContent,"");
 assert.equal(refs.list.children.length,2);
 refs.min.value="2000";refs.min.onchange();assert.equal(refs.list.children.length,0);
 refs.a.files=supply(read("example.srt"));await refs.a.onchange();assert(refs.result.hidden);
 refs.b.files=supply(read("example.vtt"));await refs.b.onchange();
 refs.min.value="300";refs.min.onchange();assert.equal(refs.list.children.length,2);
 refs.lang.onclick();assert.equal(fakeDocument.documentElement.lang,"ja");
 refs.save.onclick();
 const text=await exported.text();assert.equal(JSON.parse(text).gaps[0].ms,1500);
 assert.doesNotMatch(text,/Train|example|閉まる/);
 refs.b.files=supply("00:20.000 --> 00:21.000\n<script>alert(1)</script>");await refs.b.onchange();
 assert.equal(refs.list.children.at(-1).children[1].children.at(-1).textContent,"<script>alert(1)</script>");
 refs.b.files=supply("WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:900000\n\n00:01.000 --> 00:02.000\nx");
 await refs.b.onchange();assert(refs.result.hidden);assert.match(refs.error.textContent,/X-TIMESTAMP-MAP/);
 refs.b.files=supply("00:00.000 --> 00:01.000\n<i></i>");await refs.b.onchange();assert.match(refs.warning.textContent,/B 1/);
 refs.a.files=[];refs.b.files=[];refs.reset.onclick();assert.equal(refs.list.children.length,2);
 console.log("UI events / sample / settings / files / export / errors / reset: OK (mock DOM)");
})().catch(e=>{ console.error(e);process.exitCode=1; });
