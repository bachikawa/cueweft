(function app(){
  "use strict";
  const {parse,clock,compare,maxBytes}=cueweft();
  const $=id=>document.getElementById(id);
  const demo=["1\n00:00:00,000 --> 00:00:04,000\nMeet me at the west gate.\n\n2\n00:00:04,500 --> 00:00:06,000\n[Train bell]\n\n3\n00:00:06,500 --> 00:00:07,500\nNot this one.\n\n4\n00:00:07,500 --> 00:00:09,500\nThe next one.\n","WEBVTT\n\n00:00.000 --> 00:02.000\n西口で\n\n00:02.000 --> 00:04.000\n待ってて。\n\n00:06.500 --> 00:09.500\nこの電車じゃなくて次のだよ。\n\n00:10.000 --> 00:11.000\n［ドアが閉まる］\n"];
  const translations=[...document.querySelectorAll("[data-ja]")].map(el=>[el,el.textContent]);
  let ja=navigator.language.startsWith("ja");
  let tracks, report, showing, readId=0, example=true;
  const say=(en,jp)=>ja ? jp : en;
  const sec=ms=>Number((ms/1000).toFixed(3)) + say(" s"," 秒");
  const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};

  function draw(){
    if(!tracks || $("result").hidden) return;
    const canvas=$("plot"), scale=Math.min(3,devicePixelRatio||1), w=canvas.clientWidth;
    if(!w) return;
    canvas.width=w*scale;canvas.height=128*scale;
    const ctx=canvas.getContext("2d");
    if(!ctx) return;
    ctx.scale(scale,scale);
    ctx.fillStyle="#112e30";ctx.fillRect(0,0,w,128);
    const limit=tracks.flatMap(t=>t.cues).reduce((n,c)=>Math.max(c.end,n),1);
    const x=t=>40+t/limit*(w-56);
    ctx.font="12px monospace";
    for(let i=0,n=w>520?5:2;i<=n;i++){
      const time=Math.round(limit*i/n);
      ctx.fillStyle="#3c595c";ctx.fillRect(x(time),27,1,85);
      ctx.textAlign=i===0?"left":i===n?"right":"center";
      ctx.fillStyle="#f5f7e9";ctx.fillText(clock(time).split(".")[0],x(time),18);
    }
    ctx.textAlign="left";ctx.font="bold 16px system-ui";
    tracks.forEach((t,i)=>{
      const y=34+i*42;
      ctx.fillStyle=i?"#ffa983":"#74dbc0";ctx.fillText(i?"B":"A",13,y+20);
      for(const c of t.cues)ctx.fillRect(x(c.start),y,Math.max(1,x(c.end)-x(c.start)),26);
      ctx.fillStyle="#112e30";
      for(const c of t.cues)if(x(c.end)-x(c.start)>5)ctx.fillRect(x(c.start),y,1.5,26);
    });
    ctx.strokeStyle="#fff4a0";ctx.lineWidth=2;
    for(const g of report.gaps)ctx.strokeRect(x(g.start),g.only==="A"?73:31,Math.max(1,x(g.end)-x(g.start)),32);
  }
  function append(){
    const end=Math.min(report.gaps.length,showing+20);
    for(;showing<end;showing++){
      const g=report.gaps[showing];
      const row=document.createElement("li");
      const left=document.createElement("div"),right=document.createElement("div");
      const label=el("strong",g.only+say(" only · "," のみ · ")+sec(g.ms));
      label.className=g.only;
      left.append(label);
      right.append(el("code",clock(g.start)+" → "+clock(g.end)));
      const on=tracks[g.only==="A"?0:1].cues;
      let count=0;
      for(const c of on) {
        if(c.end<=g.start || c.start>=g.end) continue;
        if(++count>3)continue;
        const p=el("p",c.body.length>500?c.body.slice(0,500)+"…":c.body);
        p.dir="auto";
        right.append(el("small",g.only+" · L"+c.line),p);
      }
      if(count>3)right.append(el("small","+"+(count-3)+say(" more cues"," 件")));
      row.append(left,right);$("list").append(row);
    }
    $("more").hidden=showing>=report.gaps.length;
  }
  function render(){
    if(!tracks) return;
    report=compare(...tracks,Number($("min").value));
    $("result").hidden=false;
    $("shared").textContent=say("Both: ","両方に表示：")+sec(report.sharedMs);
    $("notice").textContent=example?say(
      "Example · Both tracks have four cues. The split and merge are fine. B skips the train bell; A skips the closing doors.",
      "比較例｜どちらも字幕は4件。分割と結合に問題はありません。Bには発車ベル、Aにはドアの音の字幕がありません。"):"";
    $("totals").replaceChildren(...report.tracks.map(t=>el("div", t.track+" · "+t.nonempty+
      say(" cues · "," 件 · ")+t.track+say(" only "," のみ ")+sec(t.onlyMs))));
    const [a,b]=tracks.map(t=>t.empty);
    $("warning").textContent=a+b?say("Ignored empty cues: ","本文のない字幕を除外：")+"A "+a+" / B "+b:"";
    $("count").textContent=report.gaps.length+say(" runs to review. "," 区間が該当。")+
      report.shorterRuns+say(" shorter runs hidden. Totals include all runs."," 区間を非表示。集計には含みます。");
    $("list").replaceChildren();showing=0;append();draw();
  }
  async function loadFiles(){
    const id=++readId;
    tracks=report=null;
    $("error").textContent=$("notice").textContent="";
    $("result").hidden=true;
    $("list").replaceChildren();
    $("plot").width=1;
    const files=[$("a").files[0],$("b").files[0]];
    example=!files[0]&&!files[1];
    if(!example&&!files.every(Boolean)){
      $("notice").textContent=say("Choose the other track to compare.","もう片方の字幕ファイルを選んでください。");
      return;
    }
    try {
      const pair=example?demo:await Promise.all(files.map(async(f,i)=>{
        const side=i?"B":"A";
        if(f.size>maxBytes)throw Error(side+" · "+say("Limit: 4 MiB","上限は 4 MiB です"));
        try{return new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());}
        catch{throw Error(side+" · "+say("Cannot read as UTF-8","UTF-8 として読めません"));}
      }));
      if(id!==readId) return;
      tracks=pair.map((s,i)=>parse(s,i?"B":"A"));
      render();
    }catch(e){
      if(id!==readId) return;
      tracks=report=null;
      $("result").hidden=true;
      $("error").textContent=say("Stopped. ","比較できません。")+e.message;
    }
  }
  function locale(){
    document.documentElement.lang=ja?"ja":"en";
    for(const [e,en] of translations)e.textContent=say(en,e.dataset.ja);
    $("lang").textContent=say("日本語","English");
    $("pair").setAttribute("aria-label",say("Subtitle files","字幕ファイル"));
    if(tracks)render();else loadFiles();
  }
  $("reset").onclick=()=>{$("a").value=$("b").value="";$("min").value="300";loadFiles();};
  $("a").onchange=$("b").onchange=loadFiles;
  $("min").onchange=render;
  $("lang").onclick=()=>{ja=!ja;locale();};
  $("more").onclick=()=>{
    const first=showing;append();
    const next=$("list").children[first];
    if(next){next.tabIndex=-1;next.focus();}
  };
  $("save").onclick=()=>{
    if(!report) return;
    const link=document.createElement("a");
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+"\n"],{type:"application/json"}));
    link.href=url;link.download="cueweft.json";document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  window.addEventListener("resize",draw);
  locale();
})();
