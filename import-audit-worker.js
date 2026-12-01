/* Header-only inspection, in a worker. For XLSX, read XML headers and only required shared strings, never inflate worksheet bodies. */
importScripts("registry-audit.js?v=4.13");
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
const attr=(s,k)=>(s.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))||[])[1];
const colNum=s=>{let n=0;for(const x of s)n=n*26+x.charCodeAt(0)-64;return n-1};
const xmlString=s=>{let out='';for(const m of s.replace(/<rPh\b[\s\S]*?<\/rPh>/g,'').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g))out+=xmlDec(m[1]);return out};
async function xlsxHeaders(file,role){
 const zip=await zipEntries(file),workbook=zip['xl/workbook.xml'],relationships=zip['xl/_rels/workbook.xml.rels'];
 if(!workbook||!relationships)throw Error('Не найдена структура книги Excel.');
 const wb=await readWhole(file,workbook),rs=await readWhole(file,relationships),rels=new Map();
 for(const x of rs.matchAll(/<Relationship\b([^>]*?)\/?>/g)){const id=attr(x[1],'Id'),target=attr(x[1],'Target');if(id&&target)rels.set(id,target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,''))}
 const sheets=[],required=new Set();
 for(const x of wb.matchAll(/<sheet\b([^>]*?)\/?>/g)){
  const name=xmlDec(attr(x[1],'name')||''),path=rels.get(attr(x[1],'r:id'));if(!zip[path])continue;
  if(sheets.length>=100)throw Error('В книге больше 100 листов. Оставьте нужные листы в копии файла.');
  const rows=[];let buf='';const max=role==='rules'&&/правил/i.test(name)&&!/как/i.test(name)?25:1;
  await streamText(file,zip[path],chunk=>{
   buf+=chunk;const re=/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;let m,last=0;
   while((m=re.exec(buf))){last=re.lastIndex;if(!m[1])continue;const row=[];
    for(const c of m[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const ref=attr(c[1],'r'),t=attr(c[1],'t');if(!ref||!c[2])continue;const col=colNum((ref.match(/^[A-Z]+/)||[''])[0]);if(col<0||col>16383)continue;const v=(c[2].match(/<v>([^<]*)<\/v>/)||[])[1];if(t==='s'&&/^\d+$/.test(v||'')){const id=+v;required.add(id);row[col]={id}}else if(t==='inlineStr')row[col]=xmlString(c[2]);else if(v!==undefined)row[col]=xmlDec(v)}
    if(row.some(v=>v!=null&&v!==''))rows.push(row);
    if(rows.length>=max)return false;
   }buf=buf.slice(last);
   if(buf.length>8*1024*1024)throw Error('Слишком большая строка заголовков.');
  });sheets.push({name,rows});
 }
 const shared=new Map();
 if(required.size){if(!zip['xl/sharedStrings.xml'])throw Error('Нет словаря строк Excel.');let buf='',i=0;
  await streamText(file,zip['xl/sharedStrings.xml'],chunk=>{buf+=chunk;const re=/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;let m,last=0;while((m=re.exec(buf))){last=re.lastIndex;if(required.has(i))shared.set(i,xmlString(m[1]||''));i++;if(shared.size===required.size)return false}buf=buf.slice(last);if(buf.length>8*1024*1024)throw Error('Слишком большая запись словаря.');});
  if(shared.size!==required.size)throw Error('Заголовки Excel повреждены.');
 }
 return sheets.map(s=>({name:s.name,rows:s.rows.map(r=>Array.from(r,v=>v&&typeof v==='object'?shared.get(v.id):v))}));
}
async function smallHeaders(file,role){
 importScripts('vendor/xlsx.full.min.js?v=0.18.5-local');
 if(file.size>25*1024*1024)throw Error('Для большого файла сохраните книгу в формате XLSX.');
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array',sheetRows:25,cellDates:true});
 return wb.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:true,defval:null})}));
}
self.onmessage=async e=>{try{
 const {file,role}=e.data;if(!(file instanceof File))throw Error('Выберите файл.');
 const sheets=await (/\.xls[xm]$/i.test(file.name)?xlsxHeaders(file,role):smallHeaders(file,role));
 const report=sheets.map(s=>{const c=RegistryAudit.classify(s.rows);return{name:s.name,type:c.type,columns:c.columns.length,duplicates:c.duplicates.length,hasDebt:c.hasDebt}});
 const rulesSheet=report.find(s=>/^правила$/i.test(s.name.trim()))||report.find(s=>/правил/i.test(s.name)&&!/как/i.test(s.name));
 self.postMessage({sheets:report,rulesSheet:rulesSheet?.name||null});
}catch(err){self.postMessage({error:err?.message||String(err)})}};
