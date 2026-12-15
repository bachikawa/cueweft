#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const {parse, compare, maxBytes}=require("./core.js");
const usage="node cli.js ORIGINAL.srt TRANSLATION.vtt [minimumMs=300]";
const args=process.argv.slice(2);
if(args.length===1 && args[0]==="--help"){
  console.log(usage);
} else {
  try {
    if (args.length<2 || args.length>3 || (args[2]!==undefined && !/^\d{1,5}$/.test(args[2]))) throw Error(usage);
    const pair=args.slice(0,2).map((file,i)=>{
      const side=i?"B":"A";
      let text;
      try {
        const stat=fs.statSync(file);
        if(!stat.isFile() || stat.size>maxBytes) throw Error();
        text=new TextDecoder("utf-8",{fatal:true}).decode(fs.readFileSync(file));
      }catch {throw Error(side+" · Expected a readable UTF-8 file up to 4 MiB");}
      return parse(text,side);
    });
    const result=compare(...pair,Number(args[2]??300));
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.gaps.length || result.tracks.some(t=>t.empty) ? 1 : 0;
  }catch(e){console.error(e.message);process.exitCode=2;}
}
