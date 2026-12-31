import * as XLSX from 'xlsx'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

/* ---------- Sumas y saldos (Excel / CSV) ---------- */
export async function parseSheet(file){
  const buf=await file.arrayBuffer();
  const wb=XLSX.read(buf,{type:'array'});
  const ws=wb.Sheets[wb.SheetNames[0]];
  const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
  return parseTrialBalance(rows);
}
function parseTrialBalance(rows){
  let head=-1,map={};
  for(let i=0;i<Math.min(rows.length,15);i++){
    const r=(rows[i]||[]).map(x=>String(x||'').toLowerCase());
    const idx=keys=>r.findIndex(c=>keys.some(k=>c.includes(k)));
    const cuenta=idx(['cuenta','cuentas','código','codigo','cta']);
    const debe=idx(['debe']),haber=idx(['haber']),saldo=idx(['saldo']),deudor=idx(['deudor']),acreedor=idx(['acreedor']);
    if(cuenta>=0&&(debe>=0||saldo>=0||deudor>=0)){head=i;map={cuenta,debe,haber,saldo,deudor,acreedor,titulo:idx(['título','titulo','descrip','concepto','nombre'])};break;}
  }
  const out=[];const start=head>=0?head+1:0;
  for(let i=start;i<rows.length;i++){
    const r=rows[i]||[];const get=j=>j>=0?r[j]:undefined;
    const code=String(get(map.cuenta)??'').trim();
    if(!/^\d{3,}/.test(code))continue;
    const n=(map.titulo>=0?String(get(map.titulo)??''):'').trim();
    const toN=x=>{if(x==null||x==='')return 0;if(typeof x==='number')return x;return parseFloat(String(x).replace(/\./g,'').replace(',','.').replace(/[^\d.\-]/g,''))||0;};
    let s;
    if(map.deudor>=0||map.acreedor>=0)s=toN(get(map.deudor))-toN(get(map.acreedor));
    else if(map.debe>=0||map.haber>=0)s=toN(get(map.debe))-toN(get(map.haber));
    else s=toN(get(map.saldo));
    out.push({c:code,n,s});
  }
  return out;
}

/* ---------- PDF (balance / cuenta de resultados PGC) ---------- */
const deacc=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function parseES(tok){let neg=/^\(.*\)$/.test(tok)||/-/.test(tok);tok=tok.replace(/[()\s]/g,'').replace(/−/g,'-');let t=tok.replace(/[^\d.,-]/g,'');if(t.indexOf(',')>=0)t=t.replace(/\./g,'').replace(',','.');else if((t.match(/\./g)||[]).length>1)t=t.replace(/\./g,'');let v=parseFloat(t.replace(/(?!^)-/g,''));if(isNaN(v))return null;return neg?-Math.abs(v):v;}
async function pdfToLines(buf){
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;const lines=[];
  for(let i=1;i<=pdf.numPages;i++){
    const pg=await pdf.getPage(i);const c=await pg.getTextContent();
    const items=c.items.map(it=>({str:it.str,x:it.transform[4],y:Math.round(it.transform[5])}));
    const byY={};
    items.forEach(it=>{const key=Object.keys(byY).find(k=>Math.abs(k-it.y)<=3);const kk=key!=null?key:it.y;(byY[kk]=byY[kk]||[]).push(it);});
    Object.keys(byY).sort((a,b)=>b-a).forEach(k=>{const row=byY[k].sort((a,b)=>a.x-b.x);const text=row.map(r=>r.str).join(' ').replace(/\s+/g,' ').trim();if(text)lines.push(text);});
  }
  return lines;
}
const NUMRE=/\(?-?\d[\d.]*(?:,\d{1,2})?\)?/g;
const ENUM=/^\s*(?:[IVXLCDM]{1,4}\.\s*|[A-Za-z]\.\d+\)\s*|[A-Za-z0-9]{1,3}[\).]\s+)/;
const KEEP_SIGN=new Set(['disponible','otrosFin']);
const PDF_FIELDS=[
  ['ventas',['importe neto de la cifra de negocios','cifra de negocios','ventas','ingresos por ventas']],
  ['aprovis',['aprovisionamientos','consumo de mercaderias','compras']],
  ['otrosIng',['otros ingresos de explotacion','otros ingresos']],
  ['personal',['gastos de personal','sueldos y salarios']],
  ['otrosGastos',['otros gastos de explotacion','servicios exteriores']],
  ['amort',['amortizacion del inmovilizado','amortizaciones','dotaciones para amortizacion']],
  ['ingFin',['ingresos financieros']],['gasFin',['gastos financieros']],
  ['impuesto',['impuesto sobre beneficios','impuestos sobre beneficios']],
  ['anc',['activo no corriente','inmovilizado']],['existencias',['existencias']],
  ['realizable',['deudores comerciales y otras cuentas a cobrar','deudores comerciales','deudores']],
  ['disponible',['efectivo y otros activos liquidos equivalentes','efectivo','tesoreria']],
  ['clientes',['clientes por ventas y prestaciones','clientes']],
  ['pn',['total patrimonio neto','patrimonio neto','fondos propios']],
  ['capital',['capital escriturado','capital social','capital']],['reservas',['reservas']],
  ['pnc',['total pasivo no corriente','pasivo no corriente']],
  ['deudaFinLP',['deudas con entidades de credito a largo','deudas a largo plazo']],
  ['pc',['total pasivo corriente','pasivo corriente']],['proveedores',['proveedores']],
  ['deudaFinCP',['deudas con entidades de credito a corto','deudas a corto plazo']],
];
function mapLines(lines){
  const used=new Set();const res={};const raw=[];
  lines.forEach(line=>{const clean=line.replace(ENUM,'');const nums=(clean.match(NUMRE)||[]).map(parseES).filter(v=>v!=null);
    if(nums.length>=2){const label=clean.replace(NUMRE,'').replace(/\.{2,}/g,' ').replace(/\s+/g,' ').trim();raw.push({label,nums,line});}});
  const matchStart=(dl,labels)=>labels.some(lab=>dl.startsWith(lab));
  PDF_FIELDS.forEach(([key,labels])=>{for(let i=0;i<raw.length;i++){if(used.has(i))continue;if(matchStart(deacc(raw[i].label),labels)){res[key]=KEEP_SIGN.has(key)?raw[i].nums[0]:Math.abs(raw[i].nums[0]);used.add(i);break;}}});
  let otrosFin=0;const extra=['diferencias de cambio','variacion de valor razonable en instrumentos','deterioro y rtdo. por enajenaciones de instrumentos','deterioro y resultado por enajenaciones de instrumentos'];
  raw.forEach(r=>{if(matchStart(deacc(r.label),extra))otrosFin+=r.nums[0];});
  if(otrosFin!==0)res.otrosFin=otrosFin;
  return {res,raw};
}
export async function parsePdfs(files){
  let lines=[];
  for(const f of files){const buf=await f.arrayBuffer();lines=lines.concat(await pdfToLines(buf));}
  return mapLines(lines);
}
