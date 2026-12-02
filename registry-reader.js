/* Streaming XLSX reader shared in behavior with the unchanged calculation engine.
   No network, no persistent storage; selected file and sheet only. */
(function(root){
'use strict';
const BIG_SIZE = 25 * 1024 * 1024;
const utf8 = new TextDecoder("utf-8");
const tick = () => new Promise(r => setTimeout(r, 0));
const xmlDec = s => s.indexOf("&") < 0 ? s : s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[e]);
async function zipEntries(file) {
  const tl = Math.min(file.size, 70000);
  const tail = new DataView(await file.slice(file.size - tl).arrayBuffer());
  let p = tl - 22; while (p >= 0 && tail.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error("это не файл .xlsx");
  const cnt = tail.getUint16(p + 10, true), cdSize = tail.getUint32(p + 12, true), cdOff = tail.getUint32(p + 16, true);
  if (cdOff === 0xFFFFFFFF || cnt === 0xFFFF) throw new Error("архив слишком большой (zip64), сохраните файл в Excel заново");
  const cd = new DataView(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const out = {}; let q = 0;
  for (let k = 0; k < cnt && q + 46 <= cd.byteLength; k++) {
    if (cd.getUint32(q, true) !== 0x02014b50) break;
    const method = cd.getUint16(q + 10, true), csize = cd.getUint32(q + 20, true), usize = cd.getUint32(q + 24, true);
    const nl = cd.getUint16(q + 28, true), xl = cd.getUint16(q + 30, true), cl = cd.getUint16(q + 32, true), off = cd.getUint32(q + 42, true);
    out[utf8.decode(new Uint8Array(cd.buffer, cd.byteOffset + q + 46, nl))] = { method, csize, usize, off };
    q += 46 + nl + xl + cl;
  }
  return out;
}
async function entryStream(file, ent, prog) {
  const lh = new DataView(await file.slice(ent.off, ent.off + 30).arrayBuffer());
  const start = ent.off + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
  let s = file.slice(start, start + ent.csize).stream();
  if (prog) { let n = 0; s = s.pipeThrough(new TransformStream({ transform(c, k) { n += c.length; prog(ent.csize ? n / ent.csize : 1); k.enqueue(c); } })); }
  if (ent.method === 8) s = s.pipeThrough(new DecompressionStream("deflate-raw"));
  else if (ent.method !== 0) throw new Error("неизвестный способ сжатия в файле");
  return s.pipeThrough(new TextDecoderStream());
}
async function streamText(file, ent, onText, prog) {
  const rd = (await entryStream(file, ent, prog)).getReader();
  let t0 = performance.now();
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    if (onText(value) === false) { try { await rd.cancel(); } catch (e) {} break; }
    if (performance.now() - t0 > 80) { await tick(); t0 = performance.now(); }
  }
}
async function readWhole(file, ent) { let s = ""; await streamText(file, ent, t => { s += t; }); return s; }
const isDateFmt = (id, code) => {
  if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
  if (!code) return false;
  return /[dmyhs]/i.test(code.replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, ""));
};
async function bigOpen(file, prog) {
  const entries = await zipEntries(file);
  const wbEnt = entries["xl/workbook.xml"]; if (!wbEnt) throw new Error("в файле нет книги Excel");
  const wbx = await readWhole(file, wbEnt);
  const relEnt = entries["xl/_rels/workbook.xml.rels"];
  const rels = {}; if (relEnt) { const rx = await readWhole(file, relEnt); for (const m of rx.matchAll(/<Relationship\b([^>]*?)\/?>/g)) { const id = (m[1].match(/\bId="([^"]*)"/) || [])[1], tg = (m[1].match(/\bTarget="([^"]*)"/) || [])[1]; if (id && tg) rels[id] = tg.startsWith("/") ? tg.slice(1) : "xl/" + tg.replace(/^\.\//, ""); } }
  const sheets = []; let k = 0;
  for (const m of wbx.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    k++; const nm = (m[1].match(/\bname="([^"]*)"/) || [])[1] || "Лист" + k, rid = (m[1].match(/\br:id="([^"]*)"/) || [])[1];
    const path = rels[rid] || "xl/worksheets/sheet" + k + ".xml"; if (entries[path]) sheets.push({ name: xmlDec(nm), path, size: entries[path].usize });
  }
  if (!sheets.length) throw new Error("в файле нет листов");
  const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(wbx);
  const isDate = [];
  if (entries["xl/styles.xml"]) {
    const sx = await readWhole(file, entries["xl/styles.xml"]), fm = {};
    for (const m of sx.matchAll(/<numFmt\b([^>]*?)\/?>/g)) { const id = (m[1].match(/numFmtId="(\d+)"/) || [])[1], c = (m[1].match(/formatCode="([^"]*)"/) || [])[1]; if (id) fm[id] = xmlDec(c || ""); }
    const blk = (sx.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/) || [])[1] || "";
    for (const m of blk.matchAll(/<xf\b([^>]*?)\/?>/g)) { const id = (m[1].match(/numFmtId="(\d+)"/) || [])[1]; isDate.push(id != null && isDateFmt(+id, fm[id])); }
  }
  const shared = [];
  if (entries["xl/sharedStrings.xml"]) {
    let buf = ""; const re = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;
    await streamText(file, entries["xl/sharedStrings.xml"], t => {
      buf += t; re.lastIndex = 0; let last = 0, m;
      while ((m = re.exec(buf))) {
        last = re.lastIndex; let s = "";
        if (m[1]) { const body = m[1].indexOf("<rPh") >= 0 ? m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, "") : m[1]; for (const x of body.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) if (x[1]) s += x[1]; }
        shared.push(xmlDec(s));
      }
      buf = buf.slice(last);
    }, prog);
  }
  return { entries, sheets, date1904, isDate, shared };
}
const colNum = s => { let n = 0; for (let i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; };
function serialToDate(v, d1904) {
  const u = new Date(Math.round((v - (d1904 ? 24107 : 25569)) * 864e5));
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds());
}
const hasVal = vals => { for (let i = 0; i < vals.length; i++) { const v = vals[i]; if (v != null && (typeof v !== "string" || v.trim() !== "")) return true; } return false; };
/* читает лист потоком: onHeader(vals) для первой непустой строки, onRow(i, vals) для остальных непустых; false из onRow останавливает чтение */
async function forEachDataRow(file, ctx, path, onHeader, onRow, prog) {
  let buf = "", header = false, i = -1;
  const rowRe = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  const { shared, isDate, date1904 } = ctx;
  await streamText(file, ctx.entries[path], t => {
    buf += t; rowRe.lastIndex = 0; let last = 0, m;
    while ((m = rowRe.exec(buf))) {
      last = rowRe.lastIndex; const body = m[1]; if (!body) continue;
      const vals = []; cellRe.lastIndex = 0; let c;
      while ((c = cellRe.exec(body))) {
        const body2 = c[2]; if (!body2) continue;
        const at = c[1], ref = at.match(/\br="([A-Z]+)/); if (!ref) continue;
        const ci = colNum(ref[1]), ty = (at.match(/\bt="(\w+)"/) || [])[1];
        let v = null;
        if (ty === "inlineStr") { let s = ""; for (const x of body2.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) if (x[1]) s += x[1]; v = xmlDec(s); }
        else {
          const vm = body2.match(/<v>([^<]*)<\/v>/); if (!vm) continue; const raw = vm[1];
          if (ty === "s") v = shared[+raw];
          else if (ty === "str" || ty === "e") v = xmlDec(raw);
          else if (ty === "b") v = raw === "1";
          else { const num = parseFloat(raw); if (isFinite(num)) { const sm = at.match(/\bs="(\d+)"/); v = sm && isDate[+sm[1]] ? serialToDate(num, date1904) : num; } }
        }
        if (v !== undefined && v !== null) vals[ci] = v;
      }
      if (!hasVal(vals)) continue;
      if (!header) { header = true; onHeader(vals); continue; }
      i++; if (onRow(i, vals) === false) return false;
    }
    buf = buf.slice(last);
  }, prog);
}

root.FlowRegistryReader={BIG_SIZE,bigOpen,forEachDataRow,hasVal};
})(typeof globalThis!=='undefined'?globalThis:this);
