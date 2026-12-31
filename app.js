/* ===========================================================================
   PANEL FINANCIERO · motor de análisis y diagnóstico
   - De sumas y saldos / mayor -> Balance y Cuenta de Resultados (PGC español)
   - Ratios, diagnóstico, previsión de tesorería (13 semanas) y valoración (DCF + múltiplos)
   Todo se calcula a partir de los datos que cargue el usuario. Nada inventado.
   =========================================================================== */
'use strict';

/* ----------------------------- Utilidades ------------------------------- */
const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const $=(s,r=document)=>r.querySelector(s);
const el=(t,a={},...kids)=>{const n=document.createElement(t);for(const k in a){if(k==='class')n.className=a[k];else if(k==='html')n.innerHTML=a[k];else if(k.startsWith('on'))n.addEventListener(k.slice(2),a[k]);else n.setAttribute(k,a[k]);}for(const c of kids.flat()){if(c==null||c===false)continue;n.append(c.nodeType?c:document.createTextNode(c));}return n;};
const eur=(v)=>{if(v==null||isNaN(v))return '—';return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);};
const eur0=(v)=>{if(v==null||isNaN(v))return '—';return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(v);};
const num=(v,d=2)=>{if(v==null||isNaN(v)||!isFinite(v))return '—';return new Intl.NumberFormat('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);};
const pct=(v,d=2)=>{if(v==null||isNaN(v)||!isFinite(v))return '—';return num(v,d)+' %';};
const safe=(a,b)=>(b===0||b==null||isNaN(b))?NaN:a/b;

/* --------------------------- Estado / almacén --------------------------- */
const DB_KEY='panel-financiero-v1';
let DB={companies:[],ui:{theme:'auto',company:'__all__',view:'dashboard'}};
function load(){try{const r=localStorage.getItem(DB_KEY);if(r)DB=JSON.parse(r);}catch(e){}if(!DB.ui)DB.ui={theme:'auto',company:'__all__',view:'dashboard'};if(!DB.companies)DB.companies=[];}
function save(){try{localStorage.setItem(DB_KEY,JSON.stringify(DB));}catch(e){}}

/* Una "company" = {id,name, periods:[{year,month,accounts:[{c,n,s}], manual:{...}|null}]}
   s = saldo neto (deudor positivo, acreedor negativo). */

/* ------------------------- Clasificador PGC ----------------------------- */
// Devuelve las masas de balance y las líneas de PyG a partir de cuentas.
function fromAccounts(accounts){
  const b={anc:0,existencias:0,realizable:0,disponible:0,pn:0,pnc:0,pc:0,
           clientes:0,proveedores:0,deudaFinCP:0,deudaFinLP:0,reservas:0,capital:0,hpActivo:0,res129:0};
  const p={ventas:0,varExist:0,trabajos:0,aprovis:0,otrosIng:0,personal:0,otrosGastos:0,amort:0,ingFin:0,gasFin:0,impuesto:0};
  const pre=(code,arr)=>arr.some(x=>code.startsWith(x));
  for(const a of accounts){
    const code=String(a.c||'').replace(/\D/g,'');const s=+a.s||0; if(!code)continue;
    const g=code[0];
    if(code.startsWith('129')){ b.res129+=-s; continue; } // resultado del ejercicio (si ya está cerrado)
    // ---- BALANCE ----
    if(g==='2'){ b.anc+=s; }                            // inmovilizado neto (28/29 ya vienen negativos)
    else if(g==='3'){ b.existencias+=s; }
    else if(g==='5'){
      if(code.startsWith('57')) b.disponible+=s;        // caja y bancos
      else if(pre(code,['53','54'])) b.realizable+=s;   // inversiones financieras CP
      else if(s>=0) b.realizable+=s;                     // deudor
      else { b.pc+=-s; if(pre(code,['50','51','52'])) b.deudaFinCP+=-s; } // acreedor
    }
    else if(g==='4'){
      if(code.startsWith('43')){ if(s>=0){b.realizable+=s;b.clientes+=s;} else b.pc+=-s; }
      else if(code.startsWith('40')){ if(s<0){b.pc+=-s;b.proveedores+=-s;} else b.realizable+=s; }
      else if(code.startsWith('41')){ if(s<0)b.pc+=-s; else b.realizable+=s; }
      else if(code.startsWith('47')){ if(s>=0){b.realizable+=s;b.hpActivo+=s;} else b.pc+=-s; }
      else { if(s>=0)b.realizable+=s; else b.pc+=-s; }   // 44,46,48,49... por signo
    }
    else if(g==='1'){
      if(pre(code,['10'])) {b.pn+=-s;b.capital+=-s;}
      else if(pre(code,['11'])) {b.pn+=-s;b.reservas+=-s;}
      else if(pre(code,['12','13'])) b.pn+=-s;           // resultados previos, subvenciones
      else if(pre(code,['14'])) b.pnc+=-s;               // provisiones LP
      else if(pre(code,['15','16','17','18'])) {b.pnc+=-s;b.deudaFinLP+=-s;} // deuda LP
      else b.pn+=-s;
    }
    // ---- CUENTA DE RESULTADOS ----
    else if(g==='6'){
      if(pre(code,['60','61'])) p.aprovis+=s;
      else if(code.startsWith('64')) p.personal+=s;
      else if(code.startsWith('68')) p.amort+=s;
      else if(code.startsWith('66')) p.gasFin+=s;
      else if(code.startsWith('630')) p.impuesto+=s;
      else if(pre(code,['62','65','63','69'])) p.otrosGastos+=s;
      else p.otrosGastos+=s;
    }
    else if(g==='7'){
      if(code.startsWith('70')) p.ventas+=-s;
      else if(code.startsWith('71')) p.varExist+=-s;
      else if(code.startsWith('73')) p.trabajos+=-s;
      else if(code.startsWith('76')) p.ingFin+=-s;
      else if(pre(code,['74','75'])) p.otrosIng+=-s;
      else p.otrosIng+=-s;
    }
  }
  const st=finalize(b,p);
  // el resultado del ejercicio forma parte del patrimonio neto (esté en 129 o en los grupos 6/7)
  st.b.pn+=(b.res129||0)+st.p.neto;
  st.b.pasivoTotalPN=st.b.pn+st.b.pasivo;
  st.b.descuadre=st.b.activo-st.b.pasivoTotalPN;
  return st;
}

function fromManual(m){
  const b={anc:+m.anc||0,existencias:+m.existencias||0,realizable:+m.realizable||0,disponible:+m.disponible||0,
           pn:+m.pn||0,pnc:+m.pnc||0,pc:+m.pc||0,clientes:+m.clientes||0,proveedores:+m.proveedores||0,
           deudaFinCP:+m.deudaFinCP||0,deudaFinLP:+m.deudaFinLP||0,reservas:+m.reservas||0,capital:+m.capital||0,hpActivo:0};
  const p={ventas:+m.ventas||0,varExist:0,trabajos:0,aprovis:+m.aprovis||0,otrosIng:+m.otrosIng||0,
           personal:+m.personal||0,otrosGastos:+m.otrosGastos||0,amort:+m.amort||0,ingFin:+m.ingFin||0,
           gasFin:+m.gasFin||0,otrosFin:+m.otrosFin||0,impuesto:+m.impuesto||0};
  return finalize(b,p);
}

function finalize(b,p){
  b.ac=b.existencias+b.realizable+b.disponible;
  b.activo=b.anc+b.ac;
  b.pasivo=b.pnc+b.pc;
  b.deudaFin=b.deudaFinCP+b.deudaFinLP;
  b.pasivoTotalPN=b.pn+b.pasivo;
  b.descuadre=b.activo-b.pasivoTotalPN;
  p.ebit=p.ventas+p.varExist+p.trabajos+p.otrosIng-p.aprovis-p.personal-p.otrosGastos-p.amort;
  p.resFin=p.ingFin-p.gasFin+(p.otrosFin||0);
  p.ebt=p.ebit+p.resFin;
  p.neto=p.ebt-p.impuesto;
  p.ebitda=p.ebit+p.amort;
  return {b,p};
}

/* Consolidación de grupo (suma de sociedades para un periodo). */
function statementsFor(companyId,year,month){
  let list=DB.companies;
  if(companyId!=='__all__')list=list.filter(c=>c.id===companyId);
  let accAll=[],manAll=null,found=false,prev=null;
  const B={anc:0,existencias:0,realizable:0,disponible:0,pn:0,pnc:0,pc:0,clientes:0,proveedores:0,deudaFinCP:0,deudaFinLP:0,reservas:0,capital:0,hpActivo:0};
  const P={ventas:0,varExist:0,trabajos:0,aprovis:0,otrosIng:0,personal:0,otrosGastos:0,amort:0,ingFin:0,gasFin:0,impuesto:0};
  for(const c of list){
    const per=(c.periods||[]).find(x=>x.year==year&&x.month==month);
    if(!per)continue;found=true;
    const st=per.accounts&&per.accounts.length?fromAccounts(per.accounts):(per.manual?fromManual(per.manual):null);
    if(!st)continue;
    for(const k in B)B[k]+=st.b[k]||0;
    for(const k in P)P[k]+=st.p[k]||0;
  }
  if(!found)return null;
  return finalize(B,P);
}

/* --------- periodos disponibles (para selectores) ---------- */
function availablePeriods(companyId){
  let list=DB.companies; if(companyId!=='__all__')list=list.filter(c=>c.id===companyId);
  const set=new Set();
  list.forEach(c=>(c.periods||[]).forEach(p=>set.add(p.year+'-'+p.month)));
  return [...set].map(s=>s.split('-').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
function prevYearStatements(companyId,year,month){ return statementsFor(companyId,year-1,month); }
function prevMonthStatements(companyId,year,month){ let m=month-1,y=year; if(m<1){m=12;y--;} return statementsFor(companyId,y,m); }

/* ------------------------------ RATIOS ---------------------------------- */
// Cada ratio: valor, formato y evaluación (semáforo + comentario).
function annual(v,month){return v*(12/(month||12));}

function computeRatios(st,month,prevY){
  const b=st.b,p=st.p;
  const vAnual=annual(p.ventas,month), cAnual=annual(p.aprovis,month), gfAnual=annual(p.gasFin,month);
  const netoAnual=annual(p.neto,month), ebitAnual=annual(p.ebit,month), ebitdaAnual=annual(p.ebitda,month);
  const t=0.25;
  const R=[];
  const add=(name,group,value,fmt,ev)=>R.push({name,group,value,fmt,...ev});
  const L=(level,comment)=>({level,comment});

  const liq=safe(b.ac,b.pc);
  add('Liquidez','Liquidez',liq,'x', liq>=1.5?L('good','Capacidad holgada para atender las deudas a corto plazo.'):liq>=1.1?L('warn','Puede haber síntomas de liquidez ajustada. Vigilar plazos de cobro y pago.'):L('bad','Liquidez insuficiente para atender las deudas a corto plazo. Recomendaciones: ampliar capital, reconvertir deuda a largo, mejorar plazos de cobro.'));
  const tes=safe(b.realizable+b.disponible,b.pc);
  add('Tesorería','Liquidez',tes,'x', tes>=1?L('warn','Puede indicar infrautilización del realizable y el disponible.'):tes>=0.75?L('good','Equilibrio razonable entre disponible+realizable y deuda a corto.'):L('bad','Tensión de tesorería a corto plazo.'));
  const di=safe(b.disponible,b.pc);
  add('Disponibilidad inmediata','Liquidez',di,'x', di<0?L('bad','Déficit de tesorería.'):di>=0.3?L('warn','Exceso de disponible ocioso.'):L('good','Nivel de caja razonable frente a la deuda inmediata.'));
  const ta=safe(b.ac-b.existencias,b.pc);
  add('Test ácido','Liquidez',ta,'x', ta>=1?L('warn','Posible infrautilización de activos corrientes líquidos.'):ta>=0.8?L('good','Buena cobertura de la deuda a corto sin contar existencias.'):L('bad','Cobertura escasa de la deuda a corto sin contar existencias.'));

  const cap=safe(b.pn,b.activo);
  add('Capitalización','Estructura',cap,'x', cap>=0.4?L('good','Estructura capitalizada y equilibrada.'):cap>=0.25?L('warn','Capitalización ajustada.'):L('bad','La empresa está descapitalizada. Recomendaciones: ampliar capital o vender activos.'));
  add('Autofinanciación','Estructura',safe(b.pn,b.activo)*100,'%',L('neu','Peso de los fondos propios sobre el activo total.'));
  const cob=safe(b.pn+b.pnc,b.anc)*100;
  add('Cobertura','Estructura',cob,'%', cob>=100?L('good','Valor óptimo: los recursos permanentes financian el inmovilizado (fondo de maniobra positivo).'):L('bad','El inmovilizado se financia con deuda a corto. Fondo de maniobra negativo.'));

  const end=safe(b.pasivo,b.pn);
  add('Endeudamiento','Endeudamiento',end,'x', end<=1?L('good','Nivel de endeudamiento contenido.'):end<=2?L('warn','Endeudamiento moderado-alto.'):L('bad','Elevado nivel de endeudamiento.'));
  add('Endeudamiento a corto','Endeudamiento',safe(b.pc,b.pn)*100,'%',L('neu','Deuda a corto plazo sobre fondos propios.'));
  add('Endeudamiento a largo','Endeudamiento',safe(b.pnc,b.pn)*100,'%',L('neu','Deuda a largo plazo sobre fondos propios.'));
  add('Debt to Equity','Endeudamiento',safe(b.deudaFin,b.pn),'x',L('neu','Deuda financiera sobre fondos propios.'));
  const cal=safe(b.pc,b.pasivo)*100;
  add('Calidad de la deuda','Endeudamiento',cal,'%', cal<=50?L('good','Predomina la deuda a largo plazo.'):L('warn','Valor elevado de deuda a corto plazo. Recomendación: reconvertir deuda de corto a largo.'));
  const coste=safe(gfAnual,b.deudaFin)*100;
  add('Coste de la deuda','Endeudamiento',coste,'%', coste<=4?L('good','Coste financiero contenido.'):L('warn','Coste de la deuda elevado.'));
  const capdev=safe(netoAnual+p.amort,b.deudaFin);
  add('Capacidad de devolución','Endeudamiento',capdev,'x', capdev<=0?L('bad','Dificultades para devolver la deuda. Recomendaciones: alargar plazos, reducir préstamos, aumentar el flujo de caja.'):capdev>=0.2?L('good','Genera caja suficiente para amortizar deuda en plazo razonable.'):L('warn','Capacidad de devolución ajustada.'));

  const sol=safe(b.activo,b.pasivo)*100;
  add('Solvencia','Solvencia',sol,'%', sol>=150?L('good','Solvencia holgada.'):L('warn','La empresa presenta solvencia ajustada. Lo ideal es un valor superior al 150 %.'));
  add('Solvencia a corto','Solvencia',safe(b.ac,b.pc),'x',L('neu','Activo corriente sobre pasivo corriente.'));
  add('Solvencia a largo','Solvencia',safe(b.anc,b.pnc),'x',L('neu','Activo no corriente sobre pasivo no corriente.'));

  add('Fondo de Maniobra','Magnitudes',b.ac-b.pc,'€', (b.ac-b.pc)>=0?L('good','Situación de equilibrio normal: el activo corriente supera al pasivo corriente.'):L('bad','Fondo de maniobra negativo: el pasivo corriente supera al activo corriente.'));
  add('NOF','Magnitudes',b.existencias+b.clientes-b.proveedores,'€',L('neu','Necesidades operativas de fondos (existencias + clientes − proveedores).'));
  add('Periodo medio de cobro','Actividad',safe(b.clientes,vAnual)*365,'días',L('neu','Días que tardan en cobrarse las ventas.'));
  add('Periodo medio de pago','Actividad',safe(b.proveedores,cAnual)*365,'días',L('neu','Días que se tarda en pagar a proveedores.'));
  add('Periodo de almacén','Actividad',safe(b.existencias,cAnual)*365,'días',L('neu','Días de permanencia de las existencias.'));

  if(prevY){
    add('Crecimiento del Activo','Crecimiento',safe(b.activo-prevY.b.activo,prevY.b.activo)*100,'%',L('neu','Variación del activo total respecto al año anterior.'));
    add('Crecimiento del Pasivo','Crecimiento',safe(b.pasivo-prevY.b.pasivo,prevY.b.pasivo)*100,'%',L('neu','Variación del pasivo respecto al año anterior.'));
    add('Crecimiento de las Ventas','Crecimiento',safe(p.ventas-prevY.p.ventas,prevY.p.ventas)*100,'%',L('neu','Variación de las ventas respecto al año anterior.'));
    add('Crecimiento del Beneficio','Crecimiento',safe(p.neto-prevY.p.neto,Math.abs(prevY.p.neto))*100,'%',L('neu','Variación del resultado respecto al año anterior.'));
  }

  add('Gastos Financieros / Ventas','Rentabilidad',safe(p.gasFin,p.ventas)*100,'%', safe(p.gasFin,p.ventas)*100<=3?L('good','Valor óptimo.'):L('warn','Los gastos financieros pesan sobre las ventas.'));
  add('EBITDA','Rentabilidad',ebitdaAnual,'€', ebitdaAnual>=0?L('good','Resultado operativo antes de amortizaciones positivo.'):L('bad','EBITDA negativo: la explotación no genera caja.'));
  const apal=safe(p.ebt,p.ebit)*safe(b.activo,b.pn);
  add('Apalancamiento financiero','Rentabilidad',apal,'x', apal>1?L('good','La deuda mejora la rentabilidad financiera (el rendimiento supera el coste financiero).'):apal>0?L('warn','La deuda no aporta apalancamiento positivo.'):L('bad','El apalancamiento financiero juega en contra.'));
  const roic=safe(ebitAnual*(1-t),b.pn+b.deudaFin)*100;
  add('ROIC','Rentabilidad',roic,'%',L(roic>=0?'good':'bad','Rentabilidad del capital invertido.'));
  const roe=safe(netoAnual,b.pn)*100;
  add('ROE (Rent. Financiera)','Rentabilidad',roe,'%',L(roe>=0?'good':'bad','Rentabilidad para el accionista.'));
  const roa=safe(ebitAnual,b.activo)*100;
  add('ROA (Rent. Económica)','Rentabilidad',roa,'%',L(roa>=0?'good':'bad','Rentabilidad del activo.'));
  const rcd=safe(roa,coste);
  add('ROA / Coste de la deuda','Rentabilidad',rcd,'x', roa>=coste?L('good','El ROA supera el coste de la deuda: el apalancamiento es favorable.'):L('bad','El ROA es menor que el coste de la deuda. ¡ALERTA!'));

  // X1..X4 para Altman (modelo Z'' para servicios y Z para industria)
  const X1=safe(b.ac-b.pc,b.activo), X2=safe(b.reservas,b.activo), X3=safe(ebitAnual,b.activo), X4=safe(b.pn,b.pasivo), X5=safe(vAnual,b.activo);
  const zServ=6.56*X1+3.26*X2+6.72*X3+1.05*X4;
  add('Índice Z (Altman) · Servicios','Insolvencia',zServ, 'z', zServ>2.6?L('good','Zona segura.'):zServ>1.1?L('warn','Zona de incertidumbre.'):L('bad','Probabilidad de quiebra financiera muy alta.'));
  const zInd=1.2*X1+1.4*X2+3.3*X3+0.6*X4+1.0*X5;
  add('Índice Z (Altman) · Industria','Insolvencia',zInd,'z', zInd>2.9?L('good','Zona segura.'):zInd>1.81?L('warn','Zona de incertidumbre.'):L('bad','La probabilidad de insolvencia es muy elevada.'));

  const deudaNeta=b.deudaFin-b.disponible;
  const ev=b.pn+deudaNeta;
  add('Valor de empresa (EV) · contable','Valoración',ev,'€',L('neu','Fondos propios + deuda financiera neta (aprox. contable).'));
  add('EV / EBITDA','Valoración',safe(ev,ebitdaAnual),'x',L('neu','Múltiplo de valor sobre EBITDA.'));

  return R;
}

/* ---------------------------- DIAGNÓSTICO ------------------------------- */
function diagnose(st,ratios){
  const get=n=>{const r=ratios.find(x=>x.name.startsWith(n));return r?r.value:NaN;};
  const clamp=(x)=>Math.max(0,Math.min(100,x));
  const band=(v,lo,hi)=>clamp((v-lo)/(hi-lo)*100); // lo->0, hi->100
  const liq=get('Liquidez'), sol=get('Solvencia')/1, end=get('Endeudamiento'), roe=get('ROE'), roa=get('ROA ('), zs=get('Índice Z (Altman) · Servicios');
  const pil=[
    {k:'Liquidez',s:band(liq,0.6,1.6)},
    {k:'Solvencia',s:band(sol,90,170)},
    {k:'Endeudamiento',s:clamp(100-band(end,0.8,3.5))},
    {k:'Rentabilidad',s:band(roe,-10,18)},
    {k:'Actividad',s:band(roa,-6,12)},
  ];
  const score=Math.round(pil.reduce((a,b)=>a+b.s,0)/pil.length);
  const level=score>=70?'good':score>=45?'warn':'bad';
  const label=score>=70?'Empresa sana':score>=45?'En vigilancia':'En riesgo';
  const alerts=ratios.filter(r=>r.level==='bad').sort((a,b)=>a.name.localeCompare(b.name));
  return {score,level,label,pil,alerts,altman:zs};
}

/* ----------------------- PREVISIÓN DE TESORERÍA ------------------------- */
function forecastDefaults(st,month){
  const vAnual=annual(st.p.ventas,month), cAnual=annual(st.p.aprovis,month);
  const perAnual=annual(st.p.personal,month), otrAnual=annual(st.p.otrosGastos,month), gfAnual=annual(st.p.gasFin,month);
  const cobro=vAnual*1.21/52;                 // ventas con IVA, semanal
  const provSem=cAnual*1.21/52;
  const nomSem=perAnual/52;
  const otrSem=(otrAnual*1.21+gfAnual)/52;
  const weeks=[];
  for(let i=1;i<=13;i++){
    weeks.push({w:i,cobros:Math.round(cobro), pagosProv:Math.round(provSem), nominas:Math.round(nomSem), otros:Math.round(otrSem), impuestos: (i===6||i===11)?Math.round(vAnual*0.04):0});
  }
  return {saldoInicial:Math.round(st.b.disponible),weeks};
}
function runForecast(fc,scenario){
  const f=scenario==='opt'?{ing:1.1,gas:0.97}:scenario==='pes'?{ing:0.85,gas:1.05}:{ing:1,gas:1};
  let saldo=fc.saldoInicial, min=saldo, minW=0, rows=[];
  fc.weeks.forEach(w=>{
    const ing=w.cobros*f.ing;
    const gas=(w.pagosProv+w.nominas+w.otros+w.impuestos)*f.gas;
    saldo+=ing-gas;
    if(saldo<min){min=saldo;minW=w.w;}
    rows.push({w:w.w,ing,gas,neto:ing-gas,saldo});
  });
  let runway=null; for(const r of rows){if(r.saldo<0){runway=r.w;break;}}
  return {rows,min,minW,runway,saldoFinal:saldo};
}

/* ----------------------------- VALORACIÓN ------------------------------- */
function valuation(st,month,params){
  const b=st.b;
  const ebitA=annual(st.p.ebit,month), ebitdaA=annual(st.p.ebitda,month), ventasA=annual(st.p.ventas,month), netoA=annual(st.p.neto,month);
  const t=params.tax/100, wacc=params.wacc/100, g=params.g/100, gt=params.gt/100, N=params.n;
  const capex=params.capex, dNOF=params.dnof;
  const fcf0=ebitA*(1-t)+st.p.amort*(12/(month||12))-capex-dNOF;
  let pv=0, flows=[];
  for(let i=1;i<=N;i++){const f=fcf0*Math.pow(1+g,i);const d=f/Math.pow(1+wacc,i);pv+=d;flows.push({i,f,d});}
  const fcfN=fcf0*Math.pow(1+g,N);
  const tv=(wacc>gt)?fcfN*(1+gt)/(wacc-gt):NaN;
  const pvTv=isNaN(tv)?NaN:tv/Math.pow(1+wacc,N);
  const evDCF=pv+(isNaN(pvTv)?0:pvTv);
  const deudaNeta=b.deudaFin-b.disponible;
  const eqDCF=evDCF-deudaNeta;
  const evEbitda=ebitdaA*params.mEbitda, evVentas=ventasA*params.mVentas, perEq=netoA*params.mPer;
  const eqEbitda=evEbitda-deudaNeta, eqVentas=evVentas-deudaNeta;
  const eqs=[eqDCF,eqEbitda,eqVentas,perEq].filter(x=>isFinite(x));
  return {fcf0,flows,tv,pvTv,evDCF,eqDCF,deudaNeta,evEbitda,evVentas,perEq,eqEbitda,eqVentas,
          min:Math.min(...eqs),max:Math.max(...eqs),avg:eqs.reduce((a,b)=>a+b,0)/eqs.length,
          methods:[['DCF',eqDCF],['EV/EBITDA',eqEbitda],['EV/Ventas',eqVentas],['PER',perEq]]};
}

/* ----------------------------- Gráficos SVG ----------------------------- */
function lineChart(points,{w=320,h=90,stroke='var(--accent)',fill=true,zero=false}={}){
  if(!points.length)return el('div');
  const xs=points.map((p,i)=>i), ys=points.map(p=>p);
  let mn=Math.min(...ys,zero?0:Math.min(...ys)), mx=Math.max(...ys,0); if(mn===mx){mx=mn+1;}
  const pad=8;
  const X=i=>pad+(w-2*pad)*(i/Math.max(1,points.length-1));
  const Y=v=>h-pad-(h-2*pad)*((v-mn)/(mx-mn));
  const d=points.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
  const area=d+` L ${X(points.length-1)} ${h-pad} L ${X(0)} ${h-pad} Z`;
  const svg=`<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none">
    ${fill?`<path d="${area}" fill="${stroke}" opacity=".10"/>`:''}
    <line class="axis" x1="${pad}" y1="${Y(0)}" x2="${w-pad}" y2="${Y(0)}" stroke-dasharray="3 3"/>
    <path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  return el('div',{html:svg});
}
function barChart(items,{w=340,h=120}={}){ // items:[{label,value}]
  if(!items.length)return el('div');
  const vals=items.map(i=>i.value); const mx=Math.max(...vals,0),mn=Math.min(...vals,0);
  const pad=24,bw=(w-2*8)/items.length*0.6,gap=(w-2*8)/items.length*0.4;
  const Y=v=>h-pad-(h-pad-10)*((v-mn)/((mx-mn)||1));
  let bars='';items.forEach((it,i)=>{const x=8+i*((w-16)/items.length)+gap/2;const y0=Y(0),y=Y(it.value);const col=it.value>=0?'var(--accent)':'var(--bad)';bars+=`<rect x="${x.toFixed(1)}" y="${Math.min(y,y0).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.abs(y-y0).toFixed(1)}" rx="3" fill="${col}"/><text x="${(x+bw/2).toFixed(1)}" y="${h-8}" text-anchor="middle">${it.label}</text>`;});
  return el('div',{html:`<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}">${bars}</svg>`});
}
function gauge(score,level){
  const col=level==='good'?'var(--good)':level==='warn'?'var(--warn)':'var(--bad)';
  const r=52,c=2*Math.PI*r,off=c*(1-score/100);
  return el('div',{class:'gauge',html:`<svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="70" cy="70" r="${r}" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 70 70)"/><text x="70" y="66" text-anchor="middle" style="fill:var(--ink);font-size:30px;font-weight:800">${score}</text><text x="70" y="86" text-anchor="middle">/100</text></svg>`});
}

/* ------------------------------ Navegación ------------------------------ */
const NAV=[
  ['Cifras',[['dashboard','Cifras','▦'],['grupo','Cifras Grupo','🏛']]],
  ['Análisis',[['ratios','Ratios y Magnitudes','▥'],['diagnostico','Diagnóstico','🩺']]],
  ['Estados Financieros',[['balance','Balance de Situación','▤'],['pyg','Cuenta de Resultados','▤'],['fmnof','Masas y FM-NOF','▤'],['cashflow','Cash Flow','▤']]],
  ['Tesorería',[['tesoreria','Posición Tesorería','◫'],['prevision','Previsión 13 semanas','📈']]],
  ['Valoración',[['valoracion','Valoración de empresa','€']]],
  ['Datos',[['datos','Cargar datos','⬆'],['documentos','Documentos','🗂']]],
];
function renderNav(){
  const nav=$('#nav');nav.innerHTML='';
  NAV.forEach(([g,items])=>{
    const grp=el('div',{class:'navgroup'},el('h4',{},g));
    items.forEach(([id,label,ic])=>{
      grp.append(el('a',{class:'nav '+(DB.ui.view===id?'active':''),href:'#'+id,onclick:()=>{closeSide();}},
        el('span',{class:'ic'},ic),label));
    });
    nav.append(grp);
  });
}

/* ------------------------------ Selectores ------------------------------ */
function periodControls(){
  const periods=availablePeriods(DB.ui.company);
  const years=[...new Set(periods.map(p=>p[0]))];
  if(!DB.ui.year&&years.length){DB.ui.year=years[years.length-1];}
  const monthsForYear=periods.filter(p=>p[0]==DB.ui.year).map(p=>p[1]);
  if(!DB.ui.month&&monthsForYear.length){DB.ui.month=monthsForYear[monthsForYear.length-1];}
  const compSel=el('div',{class:'sel'}, el('select',{onchange:e=>{DB.ui.company=e.target.value;DB.ui.year=null;DB.ui.month=null;save();route();}},
      el('option',{value:'__all__',...(DB.ui.company==='__all__'?{selected:''}:{})},'Grupo (todas)'),
      ...DB.companies.map(c=>el('option',{value:c.id,...(DB.ui.company===c.id?{selected:''}:{})},c.name))));
  const ySel=el('div',{class:'sel'},el('select',{onchange:e=>{DB.ui.year=+e.target.value;DB.ui.month=null;save();route();}},
      ...years.map(y=>el('option',{value:y,...(DB.ui.year==y?{selected:''}:{})},y))));
  const mSel=el('div',{class:'sel'},el('select',{onchange:e=>{DB.ui.month=+e.target.value;save();route();}},
      ...monthsForYear.map(m=>el('option',{value:m,...(DB.ui.month==m?{selected:''}:{})},MESES[m-1]))));
  const box=el('div',{class:'controls'},compSel);
  if(years.length)box.append(ySel,mSel);
  return box;
}

/* --------------------------------- VISTAS -------------------------------- */
function emptyState(){
  return el('div',{},
    el('div',{class:'note'},'Aún no hay datos cargados. Importa un sumas y saldos, introduce las cifras a mano o sube un balance y una cuenta de resultados en PDF.'),
    el('div',{class:'controls'},
      el('button',{class:'btn',onclick:()=>location.hash='datos'},'Cargar datos'),
      el('button',{class:'btn ghost',onclick:()=>{loadExample();}},'Cargar empresa de ejemplo')));
}

function page(title,...body){
  const v=$('#view');v.innerHTML='';
  v.append(el('h1',{class:'page'},title));
  if(DB.companies.length===0){v.append(emptyState());return null;}
  v.append(periodControls());
  const st=statementsFor(DB.ui.company,DB.ui.year,DB.ui.month);
  if(!st){v.append(el('div',{class:'note'},'No hay datos para el periodo seleccionado.'));return null;}
  body.forEach(fn=>{try{const n=fn(st);if(n)v.append(n);}catch(e){v.append(el('div',{class:'note'},'Error al calcular: '+e.message));console.error(e);}});
  return st;
}

function cifraCard(name,st,prev,key,fmtFn){
  const cur=st.p[key]??st.b[key], pre=prev?(prev.p[key]??prev.b[key]):null;
  const delta=pre!=null&&pre!==0?((cur-pre)/Math.abs(pre))*100:null;
  return el('div',{class:'card'},
    el('h3',{},name),
    el('div',{class:'big'},(fmtFn||eur)(cur)),
    pre!=null?el('div',{class:'sub'},'Mes anterior: '+(fmtFn||eur)(pre)):null,
    delta!=null?el('div',{class:'delta '+(delta>=0?'up':'down')},(delta>=0?'+':'')+num(delta,2)+' %'):null);
}

function viewCifras(title){
  const st=page(title,(st)=>{
    const prev=prevMonthStatements(DB.ui.company,DB.ui.year,DB.ui.month);
    const cards=el('div',{class:'cards'},
      cifraCard('Ventas',st,prev,'ventas'),
      cifraCard('Compras',st,prev,'aprovis'),
      cifraCard('Otros ingresos',st,prev,'otrosIng'),
      cifraCard('Gastos de personal',st,prev,'personal'),
      cifraCard('Gastos de explotación',st,prev,'otrosGastos'),
      cifraCard('Amortizaciones',st,prev,'amort'),
      cifraCard('Ingresos financieros',st,prev,'ingFin'),
      cifraCard('Gastos financieros',st,prev,'gasFin'),
      (s=>{const c=cifraCard('Resultado',st,prev,'neto');c.querySelector('.big').style.color=st.p.neto>=0?'var(--good)':'var(--bad)';return c;})());
    return cards;
  });
  if(st){
    const serie=buildSerie(DB.ui.company,DB.ui.year,'ventas');
    if(serie.values.some(v=>v!==0)){
      $('#view').append(el('div',{class:'grid3',style:'margin-top:14px'},
        chartCard('Evolución Ventas',buildSerie(DB.ui.company,DB.ui.year,'ventas')),
        chartCard('Evolución Gastos',buildSerie(DB.ui.company,DB.ui.year,'gastosTot')),
        chartCard('Evolución Resultado',buildSerie(DB.ui.company,DB.ui.year,'neto'))));
    }
  }
}
function buildSerie(comp,year,key){
  const vals=[],labs=[];
  for(let m=1;m<=12;m++){const st=statementsFor(comp,year,m);labs.push(MESES[m-1].slice(0,3));
    if(!st){vals.push(0);continue;}
    let v= key==='gastosTot'?(st.p.aprovis+st.p.personal+st.p.otrosGastos+st.p.amort+st.p.gasFin):(st.p[key]??0);
    vals.push(v);}
  return {labels:labs,values:vals};
}
function chartCard(title,serie){
  return el('div',{class:'card'},el('h3',{},title),lineChart(serie.values,{zero:true}));
}

function viewRatios(){
  const st=page('Análisis de Ratios');
  if(!st)return;
  const prevY=prevYearStatements(DB.ui.company,DB.ui.year,DB.ui.month);
  const ratios=computeRatios(st,DB.ui.month,prevY);
  const v=$('#view');
  const search=el('input',{class:'search',placeholder:'Buscar ratio…',oninput:e=>{const q=e.target.value.toLowerCase();grid.querySelectorAll('.ratio').forEach(n=>{n.style.display=n.dataset.name.includes(q)?'':'none';});}});
  v.append(search);
  const groups=[...new Set(ratios.map(r=>r.group))];
  const grid=el('div',{});
  groups.forEach(g=>{
    grid.append(el('h3',{style:'margin:16px 0 8px;color:var(--muted);font-size:13px;text-transform:uppercase;letter-spacing:.5px'},g));
    const cards=el('div',{class:'cards'});
    ratios.filter(r=>r.group===g).forEach(r=>cards.append(ratioCard(r)));
    grid.append(cards);
  });
  v.append(grid);
}
function fmtRatio(r){ if(r.fmt==='€')return eur0(r.value); if(r.fmt==='%')return pct(r.value); if(r.fmt==='días')return num(r.value,1)+' días'; if(r.fmt==='z')return num(r.value,2); return num(r.value,2); }
function ratioCard(r){
  return el('div',{class:'ratio','data-name':r.name.toLowerCase()},
    el('div',{class:'r-top'},el('div',{class:'r-name'},r.name),el('span',{class:'dot '+r.level})),
    el('div',{class:'r-val'},fmtRatio(r)),
    r.comment?el('div',{class:'r-cmt'},r.comment):null);
}

function viewDiagnostico(){
  const st=page('Diagnóstico Financiero');
  if(!st)return;
  const prevY=prevYearStatements(DB.ui.company,DB.ui.year,DB.ui.month);
  const ratios=computeRatios(st,DB.ui.month,prevY);
  const d=diagnose(st,ratios);
  const v=$('#view');
  v.append(el('div',{class:'card'},
    el('div',{class:'score'},
      gauge(d.score,d.level),
      el('div',{},
        el('div',{class:'badge '+d.level,style:'font-size:14px'},d.label),
        el('div',{style:'font-size:14px;margin-top:8px;max-width:420px',class:'muted'},narrative(st,d,ratios)),
        el('div',{style:'margin-top:10px'},...d.pil.map(p=>el('span',{class:'chip'},p.k+': '+Math.round(p.s))))))));
  // pilares
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'Puntuación por áreas'),
    barChart(d.pil.map(p=>({label:p.k.slice(0,6),value:Math.round(p.s)})),{h:140})));
  // alertas
  const al=el('div',{style:'margin-top:16px'},el('h3',{style:'color:var(--muted);text-transform:uppercase;font-size:13px;letter-spacing:.5px'},'Alertas ('+d.alerts.length+')'));
  if(!d.alerts.length)al.append(el('div',{class:'note'},'Sin alertas críticas en este periodo.'));
  d.alerts.forEach(a=>al.append(el('div',{class:'alert'},el('span',{class:'dot bad'}),el('div',{},el('b',{},a.name+': '+fmtRatio(a)),el('div',{class:'muted',style:'font-size:13px'},a.comment)))));
  v.append(al);
}
function narrative(st,d,ratios){
  const parts=[];
  parts.push(d.score>=70?'La empresa presenta una situación financiera sólida.':d.score>=45?'La situación es aceptable pero con puntos a vigilar.':'La empresa presenta debilidades financieras relevantes.');
  const liq=ratios.find(r=>r.name==='Liquidez');if(liq)parts.push('Liquidez '+num(liq.value,2)+'x.');
  parts.push(st.p.neto>=0?'Resultado positivo.':'Resultado negativo en el periodo.');
  if(!isNaN(d.altman))parts.push('Altman Z (servicios) '+num(d.altman,2)+(d.altman<1.1?': riesgo de insolvencia elevado.':d.altman<2.6?': zona de incertidumbre.':': zona segura.'));
  return parts.join(' ');
}

function balLine(label,value,opts={}){return el('tr',{class:opts.cls||''},el('td',{},label),el('td',{},eur(value)));}
function viewBalance(){
  page('Balance de Situación',(st)=>{
    const b=st.b;
    const t=el('table',{class:'tbl'});
    t.append(el('tr',{},el('th',{},'ACTIVO'),el('th',{},DB.ui.year)));
    t.append(balLine('Activo no corriente',b.anc,{cls:'total'}));
    t.append(balLine('Existencias',b.existencias,{cls:'sub'}));
    t.append(balLine('Realizable (deudores)',b.realizable,{cls:'sub'}));
    t.append(balLine('Disponible (tesorería)',b.disponible,{cls:'sub'}));
    t.append(balLine('Activo corriente',b.ac,{cls:'total'}));
    t.append(balLine('TOTAL ACTIVO',b.activo,{cls:'total'}));
    return t;
  },(st)=>{
    const b=st.b;
    const t=el('table',{class:'tbl',style:'margin-top:12px'});
    t.append(el('tr',{},el('th',{},'PATRIMONIO NETO Y PASIVO'),el('th',{},DB.ui.year)));
    t.append(balLine('Patrimonio neto',b.pn,{cls:'total'}));
    t.append(balLine('Capital',b.capital,{cls:'sub'}));
    t.append(balLine('Reservas',b.reservas,{cls:'sub'}));
    t.append(balLine('Pasivo no corriente',b.pnc,{cls:'total'}));
    t.append(balLine('Pasivo corriente',b.pc,{cls:'total'}));
    t.append(balLine('TOTAL PN + PASIVO',b.pasivoTotalPN,{cls:'total'}));
    if(Math.abs(b.descuadre)>1)t.append(el('tr',{},el('td',{style:'color:var(--bad)'},'Descuadre'),el('td',{style:'color:var(--bad)'},eur(b.descuadre))));
    return t;
  });
}
function viewPyG(){
  page('Cuenta de Resultados',(st)=>{
    const p=st.p;const t=el('table',{class:'tbl'});
    t.append(el('tr',{},el('th',{},'CONCEPTO'),el('th',{},'Acumulado')));
    const row=(l,v,cls)=>t.append(el('tr',{class:cls||''},el('td',{},l),el('td',{class:v<0?'neg':''},eur(v))));
    row('Importe neto cifra de negocios (Ventas)',p.ventas);
    row('Aprovisionamientos (Compras)',-p.aprovis);
    row('Otros ingresos de explotación',p.otrosIng);
    row('Gastos de personal',-p.personal);
    row('Otros gastos de explotación',-p.otrosGastos);
    row('Amortización del inmovilizado',-p.amort);
    row('RESULTADO DE EXPLOTACIÓN (EBIT)',p.ebit,'total');
    row('Ingresos financieros',p.ingFin);
    row('Gastos financieros',-p.gasFin);
    row('RESULTADO FINANCIERO',p.resFin,'total');
    row('RESULTADO ANTES DE IMPUESTOS',p.ebt,'total');
    row('Impuesto sobre beneficios',-p.impuesto);
    row('RESULTADO DEL EJERCICIO',p.neto,'total');
    row('EBITDA',p.ebitda,'total');
    return t;
  });
}
function viewFmNof(){
  page('Masas y FM · NOF',(st)=>{
    const b=st.b;const fm=b.ac-b.pc;const nof=b.existencias+b.clientes-b.proveedores;
    const cards=el('div',{class:'cards'},
      el('div',{class:'card'},el('h3',{},'Fondo de Maniobra'),el('div',{class:'big',style:'color:'+(fm>=0?'var(--good)':'var(--bad)')},eur(fm)),el('div',{class:'sub'},'Activo corriente − Pasivo corriente')),
      el('div',{class:'card'},el('h3',{},'NOF'),el('div',{class:'big'},eur(nof)),el('div',{class:'sub'},'Existencias + Clientes − Proveedores')),
      el('div',{class:'card'},el('h3',{},'FM − NOF'),el('div',{class:'big',style:'color:'+((fm-nof)>=0?'var(--good)':'var(--bad)')},eur(fm-nof)),el('div',{class:'sub'},(fm-nof)>=0?'Superávit de financiación del circulante':'Necesidad de financiación a cubrir')));
    return cards;
  },(st)=>{
    const b=st.b;
    const t=el('table',{class:'tbl',style:'margin-top:12px'});
    t.append(el('tr',{},el('th',{},'MASAS'),el('th',{},'Importe'),el('th',{},'% s/Activo')));
    const row=(l,v)=>t.append(el('tr',{},el('td',{},l),el('td',{},eur(v)),el('td',{},pct(safe(v,b.activo)*100,1))));
    row('Activo no corriente',b.anc);row('Existencias',b.existencias);row('Realizable',b.realizable);row('Disponible',b.disponible);
    row('Patrimonio neto',b.pn);row('Pasivo no corriente',b.pnc);row('Pasivo corriente',b.pc);
    return t;
  });
}
function viewCashflow(){
  page('Cash Flow (aprox.)',(st)=>{
    const p=st.p;const cfo=p.neto+p.amort;
    const cards=el('div',{class:'cards'},
      el('div',{class:'card'},el('h3',{},'Cash Flow económico'),el('div',{class:'big'},eur(cfo)),el('div',{class:'sub'},'Resultado + Amortizaciones')),
      el('div',{class:'card'},el('h3',{},'EBITDA'),el('div',{class:'big'},eur(p.ebitda)),el('div',{class:'sub'},'Resultado explotación + Amortización')),
      el('div',{class:'card'},el('h3',{},'Resultado del ejercicio'),el('div',{class:'big',style:'color:'+(p.neto>=0?'var(--good)':'var(--bad)')},eur(p.neto))));
    return cards;
  },()=>el('div',{class:'note',style:'margin-top:12px'},'Para el estado de flujos de efectivo completo (EFE) por el método indirecto hace falta el balance de dos ejercicios consecutivos. Cárgalos y se detallará aquí.'));
}
function viewTesoreria(){
  page('Tesorería',(st)=>{
    return el('div',{class:'cards'},
      el('div',{class:'card'},el('h3',{},'Disponible total'),el('div',{class:'big'},eur(st.b.disponible)),el('div',{class:'sub'},'Caja y bancos (grupo 57)')),
      el('div',{class:'card'},el('h3',{},'Deuda financiera CP'),el('div',{class:'big'},eur(st.b.deudaFinCP))),
      el('div',{class:'card'},el('h3',{},'Deuda financiera neta'),el('div',{class:'big'},eur(st.b.deudaFin-st.b.disponible))));
  },()=>el('div',{class:'note',style:'margin-top:12px'},'La posición por bancos y cuentas se podrá detallar cuando cargues los saldos por entidad. Para la proyección usa “Previsión 13 semanas”.'));
}

function viewPrevision(){
  const st=page('Previsión de Tesorería · 13 semanas');
  if(!st)return;
  const key='fc-'+DB.ui.company+'-'+DB.ui.year+'-'+DB.ui.month;
  if(!DB.forecasts)DB.forecasts={};
  if(!DB.forecasts[key])DB.forecasts[key]=forecastDefaults(st,DB.ui.month);
  const fc=DB.forecasts[key];
  const scen=DB.ui.scen||'base';
  const res=runForecast(fc,scen);
  const v=$('#view');
  v.append(el('div',{class:'note'},'Proyección por método directo a partir de tus cifras (ventas, compras, personal, impuestos). Edita cualquier semana y recalcula. Saldo inicial = disponible real.'));
  v.append(el('div',{style:'margin-bottom:10px'},
    ...[['base','Base'],['opt','Optimista'],['pes','Pesimista']].map(([k,l])=>el('span',{class:'chip '+(scen===k?'active':''),onclick:()=>{DB.ui.scen=k;save();route();}},l))));
  v.append(el('div',{class:'cards'},
    el('div',{class:'card'},el('h3',{},'Saldo inicial'),el('div',{class:'big'},eur(fc.saldoInicial))),
    el('div',{class:'card'},el('h3',{},'Saldo final (semana 13)'),el('div',{class:'big',style:'color:'+(res.saldoFinal>=0?'var(--good)':'var(--bad)')},eur(res.saldoFinal))),
    el('div',{class:'card'},el('h3',{},'Saldo mínimo'),el('div',{class:'big',style:'color:'+(res.min>=0?'var(--good)':'var(--bad)')},eur(res.min)),el('div',{class:'sub'},'Semana '+res.minW)),
    el('div',{class:'card'},el('h3',{},'Autonomía'),el('div',{class:'big'},res.runway?('Semana '+res.runway):'>13 sem'),el('div',{class:'sub'},res.runway?'Primera semana en negativo':'No entra en negativo'))));
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'Saldo acumulado'),lineChart(res.rows.map(r=>r.saldo),{zero:true,h:120})));
  // tabla editable
  const t=el('table',{class:'tbl',style:'margin-top:12px'});
  t.append(el('tr',{},el('th',{},'Sem'),el('th',{},'Cobros'),el('th',{},'Proveedores'),el('th',{},'Nóminas'),el('th',{},'Otros'),el('th',{},'Impuestos'),el('th',{},'Saldo')));
  fc.weeks.forEach((w,i)=>{
    const mk=(field)=>el('input',{type:'number',value:w[field],style:'width:92px;text-align:right;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:4px 6px;color:var(--ink)',onchange:e=>{w[field]=+e.target.value||0;save();route();}});
    t.append(el('tr',{},el('td',{},'S'+w.w),el('td',{},mk('cobros')),el('td',{},mk('pagosProv')),el('td',{},mk('nominas')),el('td',{},mk('otros')),el('td',{},mk('impuestos')),el('td',{class:res.rows[i].saldo<0?'neg':''},eur0(res.rows[i].saldo))));
  });
  v.append(t);
  v.append(el('div',{style:'margin-top:10px'},el('button',{class:'btn ghost sm',onclick:()=>{DB.forecasts[key]=forecastDefaults(st,DB.ui.month);save();route();}},'Restablecer valores')));
}

function viewValoracion(){
  const st=page('Valoración de Empresa');
  if(!st)return;
  if(!DB.valParams)DB.valParams={wacc:10,g:3,gt:2,tax:25,n:5,capex:Math.round(annual(st.p.amort,DB.ui.month)),dnof:0,mEbitda:6,mVentas:1,mPer:10};
  const pr=DB.valParams;
  const val=valuation(st,DB.ui.month,pr);
  const v=$('#view');
  v.append(el('div',{class:'note'},'Valoración por descuento de flujos (DCF) y por múltiplos, a partir de tu EBIT/EBITDA/ventas anualizados. Ajusta los parámetros y se recalcula.'));
  // parámetros
  const grid=el('div',{class:'grid3'});
  const fld=(label,field,step='0.1')=>el('div',{class:'field'},el('label',{},label),el('input',{type:'number',step,value:pr[field],onchange:e=>{pr[field]=+e.target.value;save();route();}}));
  grid.append(fld('WACC (%)','wacc'),fld('Crecimiento g (%)','g'),fld('g terminal (%)','gt'),fld('Impuesto (%)','tax'),fld('Años proyección','n','1'),fld('Capex anual (€)','capex','1000'),fld('Δ NOF anual (€)','dnof','1000'),fld('Múltiplo EV/EBITDA','mEbitda','0.5'),fld('Múltiplo EV/Ventas','mVentas','0.1'),fld('PER','mPer','0.5'));
  v.append(el('div',{class:'card'},el('h3',{},'Parámetros'),grid));
  // resultados
  v.append(el('div',{class:'cards',style:'margin-top:12px'},
    el('div',{class:'card'},el('h3',{},'Valor de empresa (DCF)'),el('div',{class:'big'},eur0(val.evDCF))),
    el('div',{class:'card'},el('h3',{},'Valor del accionista (DCF)'),el('div',{class:'big',style:'color:var(--accent-ink)'},eur0(val.eqDCF)),el('div',{class:'sub'},'EV − deuda neta ('+eur0(val.deudaNeta)+')')),
    el('div',{class:'card'},el('h3',{},'FCF año base'),el('div',{class:'big'},eur0(val.fcf0)))));
  // football field
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'Rango de valor (accionista) por método'),
    barChart(val.methods.map(([l,x])=>({label:l.slice(0,7),value:Math.round(x)})),{h:150}),
    el('div',{class:'sub',style:'margin-top:6px'},'Mínimo '+eur0(val.min)+' · Medio '+eur0(val.avg)+' · Máximo '+eur0(val.max))));
}

/* ------------------------------- DATOS ---------------------------------- */
function viewDatos(){
  const v=$('#view');v.innerHTML='';
  v.append(el('h1',{class:'page'},'Cargar datos'));
  v.append(el('div',{class:'note'},'Tres formas de cargar un periodo: 1) importar un sumas y saldos (Excel/CSV), 2) introducir las cifras a mano, 3) subir balance y cuenta de resultados en PDF (extracción asistida). Cada carga se guarda por sociedad, año y mes.'));
  // meta
  const meta=el('div',{class:'grid3'});
  const compInput=el('input',{placeholder:'Nombre de la sociedad',value:DB.companies[0]?'':'Mi Empresa S.L.'});
  const yearInput=el('input',{type:'number',value:new Date().getFullYear()});
  const monthInput=el('select',{},...MESES.map((m,i)=>el('option',{value:i+1,...(i+1===12?{selected:''}:{})},m)));
  meta.append(el('div',{class:'field'},el('label',{},'Sociedad'),compInput),el('div',{class:'field'},el('label',{},'Año'),yearInput),el('div',{class:'field'},el('label',{},'Mes de cierre'),monthInput));
  v.append(el('div',{class:'card'},el('h3',{},'1 · Datos del periodo'),meta,
    el('div',{class:'muted',style:'font-size:12.5px'},'Elige la sociedad (o escribe una nueva) y el periodo al que corresponden los datos que vas a cargar.')));
  const getMeta=()=>({name:(compInput.value||'Mi Empresa S.L.').trim(),year:+yearInput.value,month:+monthInput.value});

  // Importar sumas y saldos
  const drop=el('div',{class:'drop'},'Arrastra aquí tu sumas y saldos (.xlsx / .csv) o pulsa para elegir');
  const file=el('input',{type:'file',accept:'.xlsx,.xls,.csv',style:'display:none'});
  drop.onclick=()=>file.click();
  drop.ondragover=e=>{e.preventDefault();drop.style.borderColor='var(--accent)';};
  drop.ondragleave=()=>drop.style.borderColor='var(--line)';
  drop.ondrop=e=>{e.preventDefault();drop.style.borderColor='var(--line)';if(e.dataTransfer.files[0])importSheet(e.dataTransfer.files[0],getMeta());};
  file.onchange=e=>{if(e.target.files[0])importSheet(e.target.files[0],getMeta());};
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'2 · Importar sumas y saldos'),drop,file,
    el('div',{class:'muted',style:'font-size:12.5px;margin-top:8px'},'Se detectan automáticamente las columnas Cuenta, Debe, Haber o Saldo. Admite el formato habitual de ContaPlus, A3, Sage, Holded, etc.')));

  // Manual
  const manualFields=[['Activo no corriente','anc'],['Existencias','existencias'],['Realizable (deudores)','realizable'],['Disponible (tesorería)','disponible'],['Clientes','clientes'],['Proveedores','proveedores'],['Patrimonio neto','pn'],['Capital','capital'],['Reservas','reservas'],['Pasivo no corriente','pnc'],['Deuda financiera LP','deudaFinLP'],['Pasivo corriente','pc'],['Deuda financiera CP','deudaFinCP'],['Ventas','ventas'],['Compras (aprovisionamientos)','aprovis'],['Otros ingresos','otrosIng'],['Gastos de personal','personal'],['Otros gastos explotación','otrosGastos'],['Amortización','amort'],['Ingresos financieros','ingFin'],['Gastos financieros','gasFin'],['Impuesto sobre beneficios','impuesto']];
  const mg=el('div',{class:'grid3'});const mInputs={};
  manualFields.forEach(([l,k])=>{const inp=el('input',{type:'number',step:'1000',placeholder:'0'});mInputs[k]=inp;mg.append(el('div',{class:'field'},el('label',{},l),inp));});
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'3 · Introducir cifras a mano'),mg,
    el('button',{class:'btn',style:'margin-top:8px',onclick:()=>{const m={};for(const k in mInputs)m[k]=+mInputs[k].value||0;savePeriod(getMeta(),null,m);}},'Guardar periodo')));

  // PDF
  const pfile=el('input',{type:'file',accept:'.pdf',multiple:'',style:'display:none'});
  const pdrop=el('div',{class:'drop'},'Sube el balance y la cuenta de resultados en PDF (puedes seleccionar los dos a la vez)');
  pdrop.onclick=()=>pfile.click();
  pdrop.ondragover=e=>{e.preventDefault();pdrop.style.borderColor='var(--accent)';};
  pdrop.ondragleave=()=>pdrop.style.borderColor='var(--line)';
  pdrop.ondrop=e=>{e.preventDefault();pdrop.style.borderColor='var(--line)';if(e.dataTransfer.files.length)importPdf(e.dataTransfer.files,getMeta(),mInputs);};
  pfile.onchange=e=>{if(e.target.files.length)importPdf(e.target.files,getMeta(),mInputs);};
  v.append(el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'4 · Subir cuentas en PDF (modelo PGC)'),pdrop,pfile,
    el('div',{class:'muted',style:'font-size:12.5px;margin-top:8px'},'Lee el balance y la cuenta de resultados en formato PGC (columna del ejercicio). Extrae los importes y los muestra en una pantalla de revisión para que los confirmes antes de guardar.')));

  // Gestión
  if(DB.companies.length){
    const list=el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'Periodos cargados'));
    DB.companies.forEach(c=>(c.periods||[]).forEach(p=>{
      list.append(el('div',{style:'display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:1px solid var(--line)'},
        el('div',{},el('b',{},c.name),' · '+MESES[p.month-1]+' '+p.year+' · '+(p.accounts?p.accounts.length+' cuentas':'manual')),
        el('button',{class:'btn ghost sm',onclick:()=>{c.periods=c.periods.filter(x=>x!==p);if(!c.periods.length)DB.companies=DB.companies.filter(x=>x!==c);save();route();}},'Borrar')));
    }));
    v.append(list);
  }
  v.append(el('div',{style:'margin-top:14px'},el('button',{class:'btn ghost',onclick:loadExample},'Cargar empresa de ejemplo')));
}

function importSheet(fileObj,meta){
  const rd=new FileReader();
  rd.onload=e=>{
    try{
      const wb=XLSX.read(e.target.result,{type:'array'});
      const ws=wb.Sheets[wb.SheetNames[0]];
      const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true});
      const accounts=parseTrialBalance(rows);
      if(!accounts.length){alert('No he podido detectar cuentas. Revisa que haya columnas de cuenta y saldo/debe/haber.');return;}
      savePeriod(meta,accounts,null);
    }catch(err){alert('Error leyendo el archivo: '+err.message);}
  };
  rd.readAsArrayBuffer(fileObj);
}
function parseTrialBalance(rows){
  // localizar fila de cabecera
  let head=-1,map={};
  for(let i=0;i<Math.min(rows.length,15);i++){
    const r=(rows[i]||[]).map(x=>String(x||'').toLowerCase());
    const idx=(keys)=>r.findIndex(c=>keys.some(k=>c.includes(k)));
    const cuenta=idx(['cuenta','cuentas','código','codigo','cta']);
    const debe=idx(['debe']); const haber=idx(['haber']); const saldo=idx(['saldo']);
    const deudor=idx(['deudor']); const acreedor=idx(['acreedor']);
    if(cuenta>=0 && (debe>=0||saldo>=0||deudor>=0)){head=i;map={cuenta,debe,haber,saldo,deudor,acreedor,titulo:idx(['título','titulo','descrip','concepto','nombre'])};break;}
  }
  const out=[];
  const start=head>=0?head+1:0;
  for(let i=start;i<rows.length;i++){
    const r=rows[i]||[];const get=j=>j>=0?r[j]:undefined;
    const code=String(get(map.cuenta)??'').trim();
    if(!/^\d{3,}/.test(code))continue;
    const n=(map.titulo>=0?String(get(map.titulo)??''):'').trim();
    const toN=x=>{if(x==null||x==='')return 0;if(typeof x==='number')return x;return parseFloat(String(x).replace(/\./g,'').replace(',','.').replace(/[^\d.\-]/g,''))||0;};
    let s;
    if(map.deudor>=0||map.acreedor>=0){s=toN(get(map.deudor))-toN(get(map.acreedor));}
    else if(map.debe>=0||map.haber>=0){s=toN(get(map.debe))-toN(get(map.haber));}
    else {s=toN(get(map.saldo));}
    out.push({c:code,n,s});
  }
  return out;
}
// Quita acentos y normaliza para comparar etiquetas
function deacc(s){return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
// Parsea un número en formato español: 1.234.567,89  ·  (1.234)  ·  -1.234,5
function parseES(tok){
  let neg=/^\(.*\)$/.test(tok)||/-/.test(tok); tok=tok.replace(/[()\s]/g,'').replace(/−/g,'-');
  let t=tok.replace(/[^\d.,-]/g,'');
  if(t.indexOf(',')>=0){ t=t.replace(/\./g,'').replace(',', '.'); } else if((t.match(/\./g)||[]).length>1){ t=t.replace(/\./g,''); }
  let v=parseFloat(t.replace(/(?!^)-/g,'')); if(isNaN(v))return null; return neg?-Math.abs(v):v;
}
// Extrae líneas del PDF usando la posición (x,y) de cada fragmento
async function pdfToLines(buf){
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  const lines=[];
  for(let i=1;i<=pdf.numPages;i++){
    const pg=await pdf.getPage(i); const c=await pg.getTextContent();
    const items=c.items.map(it=>({str:it.str,x:it.transform[4],y:Math.round(it.transform[5])}));
    const byY={};
    items.forEach(it=>{ const key=Object.keys(byY).find(k=>Math.abs(k-it.y)<=3); const kk=key!=null?key:it.y; (byY[kk]=byY[kk]||[]).push(it); });
    Object.keys(byY).sort((a,b)=>b-a).forEach(k=>{
      const row=byY[k].sort((a,b)=>a.x-b.x);
      const text=row.map(r=>r.str).join(' ').replace(/\s+/g,' ').trim();
      if(text)lines.push(text);
    });
  }
  return lines;
}
const PDF_FIELDS=[
  ['ventas',['importe neto de la cifra de negocios','cifra de negocios','ventas','ingresos por ventas']],
  ['aprovis',['aprovisionamientos','consumo de mercaderias','compras']],
  ['otrosIng',['otros ingresos de explotacion','otros ingresos']],
  ['personal',['gastos de personal','sueldos y salarios']],
  ['otrosGastos',['otros gastos de explotacion','servicios exteriores']],
  ['amort',['amortizacion del inmovilizado','amortizaciones','dotaciones para amortizacion']],
  ['ingFin',['ingresos financieros']],
  ['gasFin',['gastos financieros']],
  ['impuesto',['impuesto sobre beneficios','impuestos sobre beneficios']],
  ['anc',['activo no corriente','inmovilizado']],
  ['existencias',['existencias']],
  ['realizable',['deudores comerciales y otras cuentas a cobrar','deudores comerciales','deudores']],
  ['disponible',['efectivo y otros activos liquidos equivalentes','efectivo','tesoreria']],
  ['clientes',['clientes por ventas y prestaciones','clientes']],
  ['pn',['total patrimonio neto','patrimonio neto','fondos propios']],
  ['capital',['capital escriturado','capital social','capital']],
  ['reservas',['reservas']],
  ['pnc',['total pasivo no corriente','pasivo no corriente']],
  ['deudaFinLP',['deudas con entidades de credito a largo','deudas a largo plazo']],
  ['pc',['total pasivo corriente','pasivo corriente']],
  ['proveedores',['proveedores']],
  ['deudaFinCP',['deudas con entidades de credito a corto','deudas a corto plazo']],
];
const NUMRE=/\(?-?\d[\d.]*(?:,\d{1,2})?\)?/g;
// numerador de línea al inicio: "A)", "A.1)", "1.", "12.", "VII.", "a2)"…
const ENUM=/^\s*(?:[IVXLCDM]{1,4}\.\s*|[A-Za-z]\.\d+\)\s*|[A-Za-z0-9]{1,3}[\).]\s+)/;
const KEEP_SIGN=new Set(['disponible','otrosFin']);
// Dado un conjunto de líneas, intenta mapear cada campo a un número (columna del ejercicio actual = primer número)
function mapLines(lines){
  const used=new Set(); const res={}; const raw=[];
  lines.forEach(line=>{
    const clean=line.replace(ENUM,'');
    const nums=(clean.match(NUMRE)||[]).map(parseES).filter(v=>v!=null);
    if(nums.length>=2){ const label=clean.replace(NUMRE,'').replace(/\.{2,}/g,' ').replace(/\s+/g,' ').trim(); raw.push({label,nums,line}); } // fila de datos = etiqueta + ≥2 columnas
  });
  const matchStart=(dl,labels)=>labels.some(lab=>dl.startsWith(lab)); // la etiqueta debe EMPEZAR por el concepto
  PDF_FIELDS.forEach(([key,labels])=>{
    for(let i=0;i<raw.length;i++){
      if(used.has(i))continue;
      if(matchStart(deacc(raw[i].label),labels)){ res[key]=KEEP_SIGN.has(key)?raw[i].nums[0]:Math.abs(raw[i].nums[0]); used.add(i); break; }
    }
  });
  // Resultado financiero extra (con signo): diferencias de cambio + variación valor razonable + deterioro de instrumentos financieros
  let otrosFin=0;
  const extra=['diferencias de cambio','variacion de valor razonable en instrumentos','deterioro y rtdo. por enajenaciones de instrumentos','deterioro y resultado por enajenaciones de instrumentos'];
  raw.forEach(r=>{ if(matchStart(deacc(r.label),extra)) otrosFin+=r.nums[0]; });
  if(otrosFin!==0)res.otrosFin=otrosFin;
  return {res,raw};
}
async function importPdf(fileList,meta,mInputs){
  try{
    const files=Array.from(fileList);
    let lines=[];
    for(const f of files){ const buf=await f.arrayBuffer(); lines=lines.concat(await pdfToLines(buf)); }
    const {res,raw}=mapLines(lines);
    showPdfReview(res,raw,meta,mInputs);
  }catch(err){alert('No he podido leer el PDF: '+err.message);}
}
// Pantalla de revisión: muestra lo extraído para confirmar/corregir antes de guardar
function showPdfReview(res,raw,meta,mInputs){
  const v=$('#view');v.innerHTML='';
  v.append(el('h1',{class:'page'},'Revisar PDF'));
  const nFound=Object.keys(res).length;
  v.append(el('div',{class:'note'},nFound?('He leído '+nFound+' importes del PDF. Revísalos y corrige los que haga falta antes de guardar. Abajo tienes todas las líneas detectadas por si falta alguna.'):'No he reconocido las etiquetas de este PDF. Usa las líneas detectadas de abajo para rellenar a mano, o mándame el PDF para ajustar el lector a tu formato.'));
  const labels={ventas:'Ventas / cifra de negocios',aprovis:'Compras / aprovisionamientos',otrosIng:'Otros ingresos',personal:'Gastos de personal',otrosGastos:'Otros gastos explotación',amort:'Amortización',ingFin:'Ingresos financieros',gasFin:'Gastos financieros',otrosFin:'Otros result. financieros (con signo)',impuesto:'Impuesto',anc:'Activo no corriente',existencias:'Existencias',realizable:'Realizable (deudores)',disponible:'Disponible (tesorería, con signo)',clientes:'Clientes',pn:'Patrimonio neto',capital:'Capital',reservas:'Reservas',pnc:'Pasivo no corriente',deudaFinLP:'Deuda financiera LP',pc:'Pasivo corriente',proveedores:'Proveedores',deudaFinCP:'Deuda financiera CP'};
  const inputs={};
  const grid=el('div',{class:'grid3'});
  Object.keys(labels).forEach(k=>{const inp=el('input',{type:'number',step:'1000',value:res[k]!=null?Math.round(res[k]):''});inputs[k]=inp;grid.append(el('div',{class:'field'},el('label',{},labels[k]),inp));});
  v.append(el('div',{class:'card'},el('h3',{},'Importes leídos (editables)'),grid,
    el('button',{class:'btn',style:'margin-top:8px',onclick:()=>{const m={};for(const k in inputs)m[k]=+inputs[k].value||0; m.realizable=m.realizable||m.clientes; savePeriod(meta,null,m);}},'Guardar periodo')));
  const rawBox=el('div',{class:'card',style:'margin-top:12px'},el('h3',{},'Líneas detectadas ('+raw.length+')'));
  raw.forEach(r=>rawBox.append(el('div',{style:'display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-top:1px solid var(--line);font-size:12.5px'},el('span',{class:'muted'},r.label||'(sin etiqueta)'),el('b',{},r.nums.map(n=>num(n,2)).join(' · ')))));
  v.append(rawBox);
  v.append(el('div',{style:'margin-top:10px'},el('button',{class:'btn ghost',onclick:()=>location.hash='datos'},'Volver')));
  window.scrollTo(0,0);
}
function savePeriod(meta,accounts,manual){
  if(!meta.name){alert('Pon un nombre de sociedad.');return;}
  let c=DB.companies.find(x=>x.name.toLowerCase()===meta.name.toLowerCase());
  if(!c){c={id:'c'+Date.now()+Math.floor(Math.random()*999),name:meta.name,periods:[]};DB.companies.push(c);}
  const old=c.periods.find(p=>p.year==meta.year&&p.month==meta.month);
  // al cargar sólo balance o sólo PyG, combinar con lo ya cargado de ese periodo (los valores no nulos nuevos mandan)
  if(manual&&old&&old.manual){const merged={...old.manual};for(const k in manual){if(manual[k]!==0&&manual[k]!=null)merged[k]=manual[k];}manual=merged;}
  c.periods=c.periods.filter(p=>!(p.year==meta.year&&p.month==meta.month));
  c.periods.push({year:meta.year,month:meta.month,accounts:accounts||null,manual:manual||null});
  DB.ui.company=DB.companies.length>1?'__all__':c.id;DB.ui.year=meta.year;DB.ui.month=meta.month;DB.ui.view='dashboard';
  save();location.hash='dashboard';
  setTimeout(()=>alert('Periodo guardado: '+meta.name+' · '+MESES[meta.month-1]+' '+meta.year),50);
}

function viewDocumentos(){
  const v=$('#view');v.innerHTML='';
  v.append(el('h1',{class:'page'},'Documentos'));
  if(!DB.companies.length){v.append(emptyState());return;}
  v.append(periodControls());
  v.append(el('div',{class:'note'},'Genera un informe completo (balance, cuenta de resultados, ratios, diagnóstico y valoración) del periodo seleccionado. Se abre el diálogo de impresión: elige “Guardar como PDF”.'));
  v.append(el('div',{class:'controls'},
    el('button',{class:'btn',onclick:()=>buildReport()},'📄 Generar informe (PDF)'),
    el('button',{class:'btn ghost',onclick:()=>exportRatiosExcel()},'⬇ Ratios a Excel')));
}
function buildReport(){
  const st=statementsFor(DB.ui.company,DB.ui.year,DB.ui.month); if(!st){alert('Selecciona un periodo con datos.');return;}
  const prevY=prevYearStatements(DB.ui.company,DB.ui.year,DB.ui.month);
  const ratios=computeRatios(st,DB.ui.month,prevY); const d=diagnose(st,ratios);
  const compName=DB.ui.company==='__all__'?'Grupo (todas las sociedades)':(DB.companies.find(c=>c.id===DB.ui.company)||{}).name||'';
  const b=st.b,p=st.p;
  const row=(l,val)=>`<tr><td>${l}</td><td>${eur(val)}</td></tr>`;
  const rrow=r=>`<tr><td>${r.name}</td><td>${fmtRatio(r)}</td></tr>`;
  const val=valuation(st,DB.ui.month,DB.valParams||{wacc:10,g:3,gt:2,tax:25,n:5,capex:Math.round(annual(p.amort,DB.ui.month)),dnof:0,mEbitda:6,mVentas:1,mPer:10});
  const html=`
    <div class="r-head"><div><div style="font-size:20px;font-weight:800">Informe financiero</div>
      <div>${compName} · ${MESES[DB.ui.month-1]} ${DB.ui.year}</div></div>
      <div style="text-align:right;font-size:11px">Panel Financiero<br>${new Date().toLocaleDateString('es-ES')}</div></div>
    <h2>Diagnóstico</h2>
    <p style="font-size:12px"><b>Puntuación: ${d.score}/100 — ${d.label}.</b> ${narrative(st,d,ratios)}</p>
    <h2>Balance de Situación</h2>
    <table><tr><th>Activo</th><th>Importe</th></tr>${row('Activo no corriente',b.anc)}${row('Existencias',b.existencias)}${row('Realizable',b.realizable)}${row('Disponible',b.disponible)}${row('TOTAL ACTIVO',b.activo)}</table>
    <table><tr><th>Patrimonio neto y pasivo</th><th>Importe</th></tr>${row('Patrimonio neto',b.pn)}${row('Pasivo no corriente',b.pnc)}${row('Pasivo corriente',b.pc)}${row('TOTAL PN + PASIVO',b.pasivoTotalPN)}</table>
    <h2>Cuenta de Resultados</h2>
    <table><tr><th>Concepto</th><th>Importe</th></tr>${row('Ventas',p.ventas)}${row('Compras',-p.aprovis)}${row('Gastos de personal',-p.personal)}${row('Otros gastos explotación',-p.otrosGastos)}${row('Amortización',-p.amort)}${row('RESULTADO EXPLOTACIÓN (EBIT)',p.ebit)}${row('Resultado financiero',p.resFin)}${row('RESULTADO EJERCICIO',p.neto)}${row('EBITDA',p.ebitda)}</table>
    <h2>Ratios</h2>
    <table><tr><th>Ratio</th><th>Valor</th></tr>${ratios.map(rrow).join('')}</table>
    <h2>Valoración (valor del accionista)</h2>
    <table><tr><th>Método</th><th>Valor</th></tr>${val.methods.map(([l,x])=>`<tr><td>${l}</td><td>${eur0(x)}</td></tr>`).join('')}<tr><td>Rango</td><td>${eur0(val.min)} — ${eur0(val.max)}</td></tr></table>
    <div class="foot">Elaborado con Panel Financiero · Antonio Guillén Peche. Las cifras proceden de los datos cargados por el usuario; los ratios y valoraciones son orientativos y no constituyen asesoramiento.</div>`;
  const r=$('#report');r.innerHTML=html;
  setTimeout(()=>{window.print();},60);
}
function exportRatiosExcel(){
  const st=statementsFor(DB.ui.company,DB.ui.year,DB.ui.month); if(!st){alert('Selecciona un periodo con datos.');return;}
  const prevY=prevYearStatements(DB.ui.company,DB.ui.year,DB.ui.month);
  const ratios=computeRatios(st,DB.ui.month,prevY);
  const data=[['Ratio','Grupo','Valor','Unidad','Comentario'],...ratios.map(r=>[r.name,r.group,r.value,r.fmt,r.comment||''])];
  const ws=XLSX.utils.aoa_to_sheet(data); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Ratios');
  XLSX.writeFile(wb,'ratios-'+DB.ui.year+'-'+String(DB.ui.month).padStart(2,'0')+'.xlsx');
}

/* ------------------------------ EJEMPLO --------------------------------- */
function loadExample(){
  const accounts=[
    {c:'210',n:'Inmovilizado material',s:500000},
    {c:'281',n:'Amortización acumulada inmov.',s:-150000},
    {c:'300',n:'Existencias',s:80000},
    {c:'430',n:'Clientes',s:190000},
    {c:'472',n:'HP IVA soportado',s:15000},
    {c:'570',n:'Tesorería (caja y bancos)',s:60000},
    {c:'100',n:'Capital social',s:-150000},
    {c:'112',n:'Reserva legal',s:-30000},
    {c:'120',n:'Reservas voluntarias',s:-57875},
    {c:'170',n:'Deudas LP entidades de crédito',s:-200000},
    {c:'400',n:'Proveedores',s:-140000},
    {c:'475',n:'HP acreedora',s:-20000},
    {c:'520',n:'Deudas CP entidades de crédito',s:-90000},
    {c:'700',n:'Ventas',s:-980000},
    {c:'600',n:'Compras',s:520000},
    {c:'640',n:'Sueldos y salarios',s:330000},
    {c:'629',n:'Otros gastos de explotación',s:72000},
    {c:'680',n:'Amortización del inmovilizado',s:40000},
    {c:'662',n:'Gastos financieros',s:9000},
    {c:'760',n:'Ingresos financieros',s:-500},
    {c:'630',n:'Impuesto sobre beneficios',s:2375},
  ];
  // también un mes anterior (marzo) con menos ventas, para que haya comparativa
  const prev=accounts.map(a=>({...a, s: /^[67]/.test(a.c)? +(a.s*0.72).toFixed(2): a.s}));
  DB.companies=[{id:'ejemplo',name:'Empresa Ejemplo S.L. (demo)',periods:[
    {year:2024,month:3,accounts:prev,manual:null},
    {year:2024,month:12,accounts:accounts,manual:null},
  ]}];
  DB.ui.company='ejemplo';DB.ui.year=2024;DB.ui.month=12;DB.ui.view='dashboard';
  save();location.hash='dashboard';route();
}

/* ------------------------------ Temas ----------------------------------- */
function applyTheme(){document.documentElement.setAttribute('data-theme',DB.ui.theme||'auto');}
function cycleTheme(){
  const order=['auto','blanco','claro','noche'];const i=order.indexOf(DB.ui.theme||'auto');
  DB.ui.theme=order[(i+1)%order.length];save();applyTheme();
  const names={auto:'Auto',blanco:'Blanco',claro:'Claro',noche:'Noche'};
  const tb=$('#themeBtn');tb.textContent='◐';tb.title='Aspecto: '+names[DB.ui.theme];
  flash('Aspecto: '+names[DB.ui.theme]);
}
let flashT;function flash(msg){let f=$('#flash');if(!f){f=el('div',{id:'flash',style:'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--side);color:#fff;padding:9px 16px;border-radius:999px;font-size:13px;z-index:99;box-shadow:0 6px 24px #0004'});document.body.append(f);}f.textContent=msg;f.style.opacity='1';clearTimeout(flashT);flashT=setTimeout(()=>f.style.opacity='0',1500);}

/* ------------------------------ Router ---------------------------------- */
function closeSide(){$('#side').classList.remove('open');$('#scrim').classList.remove('show');}
function route(){
  const h=(location.hash||'#dashboard').slice(1);
  DB.ui.view=h;save();renderNav();
  const map={dashboard:()=>viewCifras('Cifras'),grupo:()=>viewCifras('Cifras Grupo'),ratios:viewRatios,diagnostico:viewDiagnostico,balance:viewBalance,pyg:viewPyG,fmnof:viewFmNof,cashflow:viewCashflow,tesoreria:viewTesoreria,prevision:viewPrevision,valoracion:viewValoracion,datos:viewDatos,documentos:viewDocumentos};
  (map[h]||map.dashboard)();
  $('#view').scrollTop=0;document.querySelector('.main').scrollTop=0;
}
window.addEventListener('hashchange',route);

/* ------------------------------ Init ------------------------------------ */
function init(){
  load();applyTheme();renderNav();
  $('#themeBtn').onclick=cycleTheme;
  $('#dataBtn').onclick=()=>location.hash='datos';
  $('#menuBtn').onclick=()=>{$('#side').classList.toggle('open');$('#scrim').classList.toggle('show');};
  $('#scrim').onclick=closeSide;
  if(!location.hash)location.hash='dashboard';
  route();
}
if(typeof document!=='undefined' && document.body){ init(); }
