// Shared by the browser and Node. No imports, side effects or network access.
function cueweft(){
  "use strict";

  const maxBytes = 4 * 1024 * 1024;
  const stamp = /^(?:(\d{1,6}):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/;
  function time(s) {
    const m = stamp.exec(s);
    if (!m) return NaN;
    return ((Number(m[1] || 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 + Number(m[4]);
  }
  function clock(ms) {
    const two = v => String(v).padStart(2, "0");
    return two(Math.floor(ms / 3600000)) + ":" + two(Math.floor(ms / 60000) % 60) + ":" +
      two(Math.floor(ms / 1000) % 60) + "." + String(ms % 1000).padStart(3, "0");
  }
  function parse(text, side) {
    function fail(line, reason) {
      throw new Error(side + " · L" + line + " · " + reason);
    }
    if (text.length > maxBytes || text.includes("\0") || text.includes("\uFFFD")) fail(1, "Use UTF-8, ≤ 4 MiB");
    const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
    const vtt = /^WEBVTT(?:[ \t]|$)/.test(lines[0]);
    const cues = [];
    let i = 0, empty = 0;
    if (vtt) {
      while (i < lines.length && lines[i].trim()) {
        if (/^\s*X-TIMESTAMP-MAP\b/i.test(lines[i])) fail(i+1, "Use standalone WebVTT without X-TIMESTAMP-MAP");
        if (lines[i].includes("-->")) fail(i+1, "Separate WEBVTT header with a blank line");
        i++;
      }
    }
    while (i < lines.length) {
      if (!lines[i].trim()) { i++; continue; }
      const first = i;
      while (i < lines.length && lines[i].trim()) i++;
      const head = lines[first].trim();
      if (vtt && /^(NOTE(?:[ \t].*)?|STYLE|REGION)$/.test(head)) {
        for (let k = first; k < i; k++) if (lines[k].includes("-->")) fail(k+1, "Check block separator");
        continue;
      }
      const j = first + Number(!head.includes("-->"));
      if ((j > first && !vtt && !/^\d+$/.test(head)) || j >= i) fail(first+1, "Expected cue timing");
      const parts = lines[j].trim().split(/[ \t]+/);
      const start = time(parts[0]), end = time(parts[2]);
      if (parts[1] !== "-->" || !(end > start) || parts.slice(3).some(p => !p.includes(":") || p.includes("-->"))) {
        fail(j+1, "Check start --> end (mm:ss.mmm or hh:mm:ss,mmm)");
      }
      for (let k = j+1; k < i; k++) {
        if (/^\s*\d[^\s]*\s*-->/.test(lines[k])) fail(k+1, "Missing blank line between cues");
      }
      const body = lines.slice(j+1,i).join("\n");
      // Ignore common styling, voice and karaoke tags when testing for visible text.
      const visible = body.replace(/<(?:\/?(?:b|i|u|font|c|v|lang|ruby|rt)(?:[.\s][^<>]*)?|\d[\d:.]*)>/gi, "")
        .replace(/[\s\u200B-\u200F\u2060\uFEFF]|&(?:nbsp|lrm|rlm);/gi, "");
      if (visible) cues.push({start,end,line:j+1,body});
      else empty++;
      if (cues.length + empty > 50000) fail(j+1, "Limit: 50,000 cues");
    }
    if (!cues.length && !empty) fail(1, "No cues found");
    return {cues, empty};
  }

  // Union each track first. E.g. two overlapping speakers do not double-count time.
  function union(cues) {
    const spans = [];
    for (const {start,end} of cues.slice().sort((a,b) => a.start - b.start)) {
      const prev = spans[spans.length-1];
      if (prev && start <= prev.end) prev.end = Math.max(prev.end, end);
      else spans.push({start,end});
    }
    return spans;
  }
  function difference(here, other, only) {
    const out = [];
    let j = 0;
    function add(start, end) {
      if (end > start) out.push({only, start, end, ms:end-start});
    }
    for (const s of here) {
      let pos = s.start;
      while (j < other.length && other[j].end <= pos) j++;
      for (let i = j; i < other.length && other[i].start < s.end; i++) {
        add(pos, other[i].start);
        pos = Math.max(pos, other[i].end);
      }
      add(pos,s.end);
    }
    return out;
  }
  function compare(A,B,minMs=300) {
    if (!Number.isSafeInteger(minMs) || minMs < 1 || minMs > 60000) throw new Error("Minimum: 1–60,000 ms");
    const a = union(A.cues), b = union(B.cues);
    const left = difference(a,b,"A"), right = difference(b,a,"B");
    const included = left.concat(right).filter(g => g.ms >= minMs).sort((x,y) => x.start-y.start);
    const duration = arr => arr.reduce((sum,x) => sum+x.end-x.start,0);
    // Explicit allowlist: no filenames, identifiers, attributes, or cue strings in a report.
    return {schema:"cueweft/1",minMs,
      tracks:[
        {track:"A",nonempty:A.cues.length,empty:A.empty,totalMs:duration(a),onlyMs:duration(left)},
        {track:"B",nonempty:B.cues.length,empty:B.empty,totalMs:duration(b),onlyMs:duration(right)}
      ],
      sharedMs:duration(a)-duration(left), shorterRuns:left.length+right.length-included.length,
      gaps:included};
  }
  return {parse, compare, clock, maxBytes};
}
if (typeof module !== "undefined") module.exports = cueweft();
