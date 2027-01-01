/* Local XLSX reader. Only header-mapped 2027 budget data is extracted. No network requests. */
const BudgetImport=(()=>{
const decoder=new TextDecoder();
function zipEntries(buffer){
 const bytes=new Uint8Array(buffer),d=new DataView(buffer);let e=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(d.getUint32(i,true)===0x06054b50&&i+22+d.getUint16(i+20,true)===bytes.length){e=i;break}
 if(e<0)throw Error('Not a valid XLSX ZIP file.');
 if(d.getUint16(e+4,true)||d.getUint16(e+6,true))throw Error('Multi-part ZIP is not supported.');
 const total=d.getUint16(e+10,true),files=new Map();let p=d.getUint32(e+16,true);
 for(let i=0;i<total;i++){
  if(d.getUint32(p,true)!==0x02014b50)throw Error('Invalid XLSX directory.');
  const flag=d.getUint16(p+8,true),method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),unpacked=d.getUint32(p+24,true),n=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),offset=d.getUint32(p+42,true),name=decoder.decode(bytes.slice(p+46,p+46+n));p+=46+n+extra+comment;
  files.set(name,{flag,method,size,unpacked,offset});
 }
 return {read(name){const f=files.get(name);if(!f)return null;if(f.flag&1)throw Error('Encrypted Excel files are not supported.');if(f.unpacked>25*1024*1024)throw Error('Excel component exceeds 25 MB.');const off=f.offset;if(d.getUint32(off,true)!==0x04034b50)throw Error('Invalid ZIP header.');const start=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true);if(start+f.size>bytes.length)throw Error('Truncated XLSX file.');const packed=bytes.subarray(start,start+f.size);let out;if(f.method===0)out=packed;else if(f.method===8)out=globalThis.WLInflate(packed);else throw Error('Unsupported ZIP compression.');if(out.length!==f.unpacked)throw Error('Invalid decompressed Excel component.');return decoder.decode(out)}}
}
const nodes=(el,tag)=>Array.from(el.getElementsByTagNameNS('*',tag));
function xml(str){if(!str)throw Error('Missing XLSX component.');const d=new DOMParser().parseFromString(str,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('Invalid XML in XLSX.');return d}
const txt=(el,tag)=>nodes(el,tag).map(x=>x.textContent).join('');
const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const cols=['dmm','code dpg','pi nom','ju code','ju nom',...Array.from({length:12},(_,i)=>'2027_'+String(i+1).padStart(2,'0'))];
const legacyKey=(gd,pi,ju,task)=>JSON.stringify([gd,pi,ju,task].map(norm));
const key=(dmm,dpg,ju,task)=>'dmm-dpg:'+legacyKey(dmm,dpg,ju,task);
function matrixToBudget(rows){
 let headers=null,hi=-1;
 for(let i=0;i<Math.min(rows.length,50);i++){let h=rows[i].cells.map(norm);if(cols.every(c=>h.includes(c))){if(cols.some(c=>h.filter(v=>v===c).length!==1))throw Error('Duplicate required column in header.');headers=Object.fromEntries([...cols,'gd','pi'].map(c=>[c,h.indexOf(c)]));hi=i;break}}
 if(!headers)return null;
 let result=[],seen=new Set(),blanks=0,negatives=0;
 for(const row of rows.slice(hi+1)){
  const read=c=>row.cells[headers[c]], fields=['dmm','code dpg','pi nom','ju code','ju nom'].map(c=>String(read(c)??'').trim());
  if(!fields.some(Boolean)){if(cols.slice(5).some(c=>String(read(c)??'').trim()!==''))throw Error('Row '+row.num+': budget without identifiers.');continue}
  if(fields.some(x=>!x))throw Error('Row '+row.num+': incomplete DMM / Code DPG / PI Nom / JU fields.');
  const [gd,pi,project,ju,task]=fields, id=key(gd,pi,ju,task);
  if(seen.has(id))throw Error('Row '+row.num+': duplicate DMM + Code DPG + JU Code + JU Nom. Review the source before import.');
  seen.add(id);
  const months=cols.slice(5).map(c=>{const raw=read(c);if(raw===null||raw===undefined||String(raw).trim()===''){blanks++;return 0}let val=typeof raw==='number'?raw:Number(String(raw).trim().replace(',','.'));if(!Number.isFinite(val))throw Error('Row '+row.num+': invalid JH value in '+c+'.');if(val<0)negatives++;return val});
  const oldGD=String(read('gd')??'').trim(),oldPI=String(read('pi')??'').trim();
  const legacyId=oldGD&&oldPI?legacyKey(oldGD,oldPI,ju,task):null;
  result.push({id,gd,pi,project,ju,task,months,...(legacyId?{legacyId}:{})});
 }
 if(!result.length)throw Error('No budget detail rows found.');
 return {rows:result,blanks,negatives}
}
function pathResolve(target,base){const out=target.startsWith('/')?[]:base.split('/');for(const x of target.split('/')){if(!x||x==='.')continue;if(x==='..')out.pop();else out.push(x)}return out.join('/')}
async function read(file){
 if(file.size>15*1024*1024)throw Error('Maximum workbook size is 15 MB.');
 const z=zipEntries(await file.arrayBuffer()),workbook=xml(z.read('xl/workbook.xml')),rels=xml(z.read('xl/_rels/workbook.xml.rels')),targets=new Map(nodes(rels,'Relationship').map(n=>[n.getAttribute('Id'),pathResolve(n.getAttribute('Target'),'xl')]));
 let strs=[];const rawShared=z.read('xl/sharedStrings.xml');if(rawShared)strs=nodes(xml(rawShared),'si').map(n=>txt(n,'t'));
 const sheets=nodes(workbook,'sheet').sort((a,b)=>Number(b.getAttribute('name')==='BD')-Number(a.getAttribute('name')==='BD'));
 let matches=[];
 for(const sh of sheets){
  const rid=sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sh.getAttribute('r:id'),target=targets.get(rid);if(!target)continue;
  const doc=xml(z.read(target));let rows=[];
  for(const r of nodes(doc,'row')){
   const cells=[];
   for(const c of nodes(r,'c')){
    const ref=c.getAttribute('r')||'', letters=ref.match(/^[A-Z]+/i)?.[0];if(!letters)continue;let col=0;for(const ch of letters.toUpperCase())col=col*26+ch.charCodeAt(0)-64;col--;
    const v=txt(c,'v'),t=c.getAttribute('t');
    if(t==='e')cells[col]='#EXCEL_ERROR';
    else if(t==='s')cells[col]=strs[Number(v)]??'';
    else if(t==='inlineStr')cells[col]=txt(c,'t');
    else if(v==='')cells[col]=nodes(c,'f').length?'#UNCACHED_FORMULA':null;
    else if(t==='str'||t==='d'||t==='b')cells[col]=v;
    else cells[col]=Number.isFinite(Number(v))?Number(v):v;
   }
   rows.push({num:Number(r.getAttribute('r')),cells});
  }
  const parsed=matrixToBudget(rows);if(parsed)matches.push({...parsed,sheet:sh.getAttribute('name')});
  if(matches.length&&sh.getAttribute('name')==='BD')return matches[0];
 }
 if(matches.length!==1)throw Error(matches.length?'Multiple sheets match the budget structure. Keep matching data on BD.':'Required headers not found: DMM, Code DPG, PI Nom, JU Code, JU Nom and 2027_01–2027_12.');
 return matches[0]
}
return {read,matrixToBudget,key,legacyKey,cols};
})();
