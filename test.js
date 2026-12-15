"use strict";
const fs = require("node:fs");
const api = require("./core.js");
const demo = ["example.srt","example.vtt"].map(f=>fs.readFileSync(__dirname + "/" + f,"utf8"));
function checks(api,demo) {
 const {parse,compare,clock}=api;
 const [en,ja]=demo;
 const out=[];
 function eq(label,got,want) {
   if (JSON.stringify(got)!==JSON.stringify(want)) throw new Error(label+" failed: "+JSON.stringify(got));
   out.push(label);
 }
 function rejects(label,source) {
   let caught=false;
   try{parse(source,"A");}catch(e){caught=e.message.startsWith("A · L");}
   eq(label,caught,true);
 }
 const track=(...pairs)=>({cues:pairs.map(([start,end])=>({start,end})),empty:0});
 const all=track([0,4000]);
 eq("join",compare(all,track([0,2000],[2000,4000])).gaps,[]);
 eq("overlapping speakers",compare(track([2000,4000],[0,3000]),all).sharedMs,4000);
 eq("hole",compare(all,track([0,2000],[2500,4000]),500).gaps,[{only:"A",start:2000,end:2500,ms:500}]);
 eq("threshold does not change raw stats",compare(all,track([0,2000],[2500,4000]),501).tracks[0].onlyMs,500);
 eq("suppressed",compare(all,track([0,2000],[2500,4000]),501).shorterRuns,1);
 eq("touching not overlap",compare(all,track([4000,5000])).sharedMs,0);
 eq("time formatting",clock(360000079),"100:00:00.079");
 const example=compare(parse("\uFEFF"+en.replace(/\n/g,"\r\n"),"A"),parse(ja,"B"));
 eq("same row count but gaps on both tracks",example.gaps.map(g=>[g.only,g.start,g.ms]),[["A",4500,1500],["B",10000,1000]]);
 eq("example shared",example.sharedMs,7000);
 const notes="WEBVTT\n\nNOTE memo\nline\n\nSTYLE\n::cue {color:red}\n\nREGION\nid:abc\n\nPrivateCueId\n00:00.000 --> 00:04.000 align:start\n<v Name>PRIVATE</v>\nline";
 const t=parse(notes,"B");
 eq("metadata, multiline, settings",t.cues[0].body,"<v Name>PRIVATE</v>\nline");
 eq("report contains no cue text or private data",/PRIVATE|Name|memo|PrivateCueId/.test(JSON.stringify(compare(track([300,500]),t))),false);
 eq("empty tag does not cover",parse("00:01.000 --> 00:03.000\n<i>&nbsp;</i>\u200b","A").empty,1);
 rejects("end before start","1\n00:00:02,000 --> 00:00:01,999\nA");
 rejects("bad seconds","00:60.000 --> 01:01.000\nx");
 rejects("ambiguous precision","00:01.00 --> 00:02.000\nx");
 rejects("adjacent headers","00:01.000 --> 00:02.000\nx\n00:03.000 --> 00:04.000\ny");
 rejects("unseparated header","WEBVTT\n00:01.000 --> 00:02.000\nx");
 rejects("mapped HLS","WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:900000\n\n00:01.000 --> 00:02.000\nx");
 rejects("invalid block","hello");
 rejects("invalid encoding","\0hello");
 for(const n of [0,NaN,0.1,60001]){
   let caught=false;
   try{compare(t,t,n);}catch{caught=true;}
   eq("invalid minimum "+n,caught,true);
 }
 // Deterministic oracle independent of interval subtraction.
 let seed=591;
 function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
 function randomTrack(){
   return track(...Array.from({length:rand(9)},()=>{
     const start=rand(45); return [start,start+1+rand(18)];
   }));
 }
 for(let i=0;i<1000;i++){
   const a=randomTrack(),b=randomTrack(),r=compare(a,b,1);
   let both=0;
   for(let ms=0;ms<64;ms++){
     const has=s=>s.cues.some(c=>c.start<=ms&&ms<c.end), A=has(a),B=has(b);
     if(A&&B) both++;
     const expected=A===B?null:A?"A":"B";
     const got=r.gaps.filter(g=>g.start<=ms&&ms<g.end);
     if(got.length>1 || (got[0]?.only??null)!==expected) throw Error("1 ms oracle: "+i);
   }
   if(r.sharedMs!==both) throw Error("union measure: "+i);
 }
 out.push("1,000 seeded interval pairs / 64,000 ms oracle");
 return out;
}
for (const test of checks(api,demo)) console.log("ok:",test);
