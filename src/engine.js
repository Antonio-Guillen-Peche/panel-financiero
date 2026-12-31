/* Motor financiero — funciones puras. De sumas y saldos → balance, PyG, ratios,
   diagnóstico, previsión de tesorería y valoración. Nada inventado: todo se
   calcula a partir de los datos cargados. */

export const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const eur=(v,d=2)=>v==null||isNaN(v)?'—':new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
export const eur0=(v)=>v==null||isNaN(v)?'—':new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(v);
export const num=(v,d=2)=>v==null||isNaN(v)||!isFinite(v)?'—':new Intl.NumberFormat('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v);
export const pct=(v,d=2)=>num(v,d)+' %';
export const safe=(a,b)=>(b===0||b==null||isNaN(b))?NaN:a/b;
export const varPct=(cur,prev)=>(prev==null||prev===0||!isFinite(prev))?null:(cur-prev)/Math.abs(prev)*100;
const annual=(v,month)=>v*(12/(month||12));

/* ------------------------- Clasificador PGC ----------------------------- */
export function fromAccounts(accounts){
  const b={anc:0,existencias:0,realizable:0,disponible:0,pn:0,pnc:0,pc:0,clientes:0,proveedores:0,deudaFinCP:0,deudaFinLP:0,reservas:0,capital:0,hpActivo:0,res129:0};
  const p={ventas:0,varExist:0,trabajos:0,aprovis:0,otrosIng:0,personal:0,otrosGastos:0,amort:0,ingFin:0,gasFin:0,otrosFin:0,impuesto:0};
  const pre=(code,arr)=>arr.some(x=>code.startsWith(x));
  for(const a of accounts){
    const code=String(a.c||'').replace(/\D/g,'');const s=+a.s||0;if(!code)continue;
    const g=code[0];
    if(code.startsWith('129')){b.res129+=-s;continue;}
    if(g==='2'){b.anc+=s;}
    else if(g==='3'){b.existencias+=s;}
    else if(g==='5'){
      if(code.startsWith('57'))b.disponible+=s;
      else if(pre(code,['53','54']))b.realizable+=s;
      else if(s>=0)b.realizable+=s;
      else {b.pc+=-s;if(pre(code,['50','51','52']))b.deudaFinCP+=-s;}
    }
    else if(g==='4'){
      if(code.startsWith('43')){if(s>=0){b.realizable+=s;b.clientes+=s;}else b.pc+=-s;}
      else if(code.startsWith('40')){if(s<0){b.pc+=-s;b.proveedores+=-s;}else b.realizable+=s;}
      else if(code.startsWith('41')){if(s<0)b.pc+=-s;else b.realizable+=s;}
      else if(code.startsWith('47')){if(s>=0){b.realizable+=s;b.hpActivo+=s;}else b.pc+=-s;}
      else {if(s>=0)b.realizable+=s;else b.pc+=-s;}
    }
    else if(g==='1'){
      if(pre(code,['10'])){b.pn+=-s;b.capital+=-s;}
      else if(pre(code,['11'])){b.pn+=-s;b.reservas+=-s;}
      else if(pre(code,['12','13']))b.pn+=-s;
      else if(pre(code,['14']))b.pnc+=-s;
      else if(pre(code,['15','16','17','18'])){b.pnc+=-s;b.deudaFinLP+=-s;}
      else b.pn+=-s;
    }
    else if(g==='6'){
      if(pre(code,['60','61']))p.aprovis+=s;
      else if(code.startsWith('64'))p.personal+=s;
      else if(code.startsWith('68'))p.amort+=s;
      else if(code.startsWith('66'))p.gasFin+=s;
      else if(code.startsWith('630'))p.impuesto+=s;
      else p.otrosGastos+=s;
    }
    else if(g==='7'){
      if(code.startsWith('70'))p.ventas+=-s;
      else if(code.startsWith('71'))p.varExist+=-s;
      else if(code.startsWith('73'))p.trabajos+=-s;
      else if(code.startsWith('76'))p.ingFin+=-s;
      else p.otrosIng+=-s;
    }
  }
  const st=finalize(b,p);
  st.b.pn+=(b.res129||0)+st.p.neto;
  st.b.pasivoTotalPN=st.b.pn+st.b.pasivo;
  st.b.descuadre=st.b.activo-st.b.pasivoTotalPN;
  return st;
}
export function fromManual(m){
  const b={anc:+m.anc||0,existencias:+m.existencias||0,realizable:+m.realizable||0,disponible:+m.disponible||0,pn:+m.pn||0,pnc:+m.pnc||0,pc:+m.pc||0,clientes:+m.clientes||0,proveedores:+m.proveedores||0,deudaFinCP:+m.deudaFinCP||0,deudaFinLP:+m.deudaFinLP||0,reservas:+m.reservas||0,capital:+m.capital||0,hpActivo:0};
  const p={ventas:+m.ventas||0,varExist:0,trabajos:0,aprovis:+m.aprovis||0,otrosIng:+m.otrosIng||0,personal:+m.personal||0,otrosGastos:+m.otrosGastos||0,amort:+m.amort||0,ingFin:+m.ingFin||0,gasFin:+m.gasFin||0,otrosFin:+m.otrosFin||0,impuesto:+m.impuesto||0};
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

/* ---------------- consolidación y periodos ---------------- */
export function statementsFor(companies,companyId,year,month){
  let list=companies; if(companyId!=='__all__')list=list.filter(c=>c.id===companyId);
  let found=false;
  const B={anc:0,existencias:0,realizable:0,disponible:0,pn:0,pnc:0,pc:0,clientes:0,proveedores:0,deudaFinCP:0,deudaFinLP:0,reservas:0,capital:0,hpActivo:0};
  const P={ventas:0,varExist:0,trabajos:0,aprovis:0,otrosIng:0,personal:0,otrosGastos:0,amort:0,ingFin:0,gasFin:0,otrosFin:0,impuesto:0};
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
export function availablePeriods(companies,companyId){
  let list=companies; if(companyId!=='__all__')list=list.filter(c=>c.id===companyId);
  const set=new Set();
  list.forEach(c=>(c.periods||[]).forEach(p=>set.add(p.year+'-'+p.month)));
  return [...set].map(s=>s.split('-').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
export const prevYearStatements=(companies,id,y,m)=>statementsFor(companies,id,y-1,m);
export const prevMonthStatements=(companies,id,y,m)=>{let mm=m-1,yy=y;if(mm<1){mm=12;yy--;}return statementsFor(companies,id,yy,mm);};
export function buildSerie(companies,id,year,key){
  const vals=[];
  for(let m=1;m<=12;m++){const st=statementsFor(companies,id,year,m);
    if(!st){vals.push(0);continue;}
    let v=key==='gastosTot'?(st.p.aprovis+st.p.personal+st.p.otrosGastos+st.p.amort+st.p.gasFin):(st.p[key]??st.b[key]??0);
    vals.push(v);}
  return vals;
}

/* ------------------------------ RATIOS ---------------------------------- */
export function computeRatios(st,month,prevY){
  const b=st.b,p=st.p;
  const vAnual=annual(p.ventas,month),cAnual=annual(p.aprovis,month),gfAnual=annual(p.gasFin,month);
  const netoAnual=annual(p.neto,month),ebitAnual=annual(p.ebit,month),ebitdaAnual=annual(p.ebitda,month);
  const t=0.25;const R=[];
  const add=(name,group,value,fmt,ev)=>R.push({name,group,value,fmt,...ev});
  const L=(level,comment)=>({level,comment});
  const liq=safe(b.ac,b.pc);
  add('Liquidez','Liquidez',liq,'x',liq>=1.5?L('good','Capacidad holgada para atender la deuda a corto plazo.'):liq>=1.1?L('warn','Liquidez ajustada: conviene vigilar los plazos de cobro y pago.'):L('bad','Liquidez insuficiente para la deuda a corto. Ampliar capital, reconvertir deuda a largo o acelerar cobros.'));
  const tes=safe(b.realizable+b.disponible,b.pc);
  add('Tesorería','Liquidez',tes,'x',tes>=1?L('warn','Posible exceso de realizable y disponible sin rentabilizar.'):tes>=0.75?L('good','Equilibrio razonable entre realizable+disponible y deuda a corto.'):L('bad','Tensión de tesorería a corto plazo.'));
  const di=safe(b.disponible,b.pc);
  add('Disponibilidad inmediata','Liquidez',di,'x',di<0?L('bad','Déficit de tesorería: disponible negativo.'):di>=0.3?L('warn','Caja ociosa que podría rentabilizarse.'):L('good','Nivel de caja razonable frente a la deuda inmediata.'));
  const ta=safe(b.ac-b.existencias,b.pc);
  add('Test ácido','Liquidez',ta,'x',ta>=1?L('warn','Buena cobertura; posible activo corriente infrautilizado.'):ta>=0.8?L('good','Cobertura adecuada de la deuda a corto sin contar existencias.'):L('bad','Cobertura escasa de la deuda a corto sin contar existencias.'));
  const cap=safe(b.pn,b.activo);
  add('Capitalización','Estructura',cap,'x',cap>=0.4?L('good','Estructura capitalizada y equilibrada.'):cap>=0.25?L('warn','Capitalización ajustada.'):L('bad','Empresa descapitalizada: reforzar fondos propios.'));
  add('Autonomía financiera','Estructura',safe(b.pn,b.activo)*100,'%',L('neu','Peso de los fondos propios sobre el activo total.'));
  const cob=safe(b.pn+b.pnc,b.anc)*100;
  add('Cobertura','Estructura',cob,'%',cob>=100?L('good','Los recursos permanentes financian el inmovilizado (fondo de maniobra positivo).'):L('bad','El inmovilizado se financia con deuda a corto: fondo de maniobra negativo.'));
  const end=safe(b.pasivo,b.pn);
  add('Endeudamiento','Endeudamiento',end,'x',end<=1?L('good','Endeudamiento contenido.'):end<=2?L('warn','Endeudamiento moderado-alto.'):L('bad','Nivel de endeudamiento elevado.'));
  add('Endeudamiento a corto','Endeudamiento',safe(b.pc,b.pn)*100,'%',L('neu','Deuda a corto sobre fondos propios.'));
  add('Endeudamiento a largo','Endeudamiento',safe(b.pnc,b.pn)*100,'%',L('neu','Deuda a largo sobre fondos propios.'));
  add('Debt to Equity','Endeudamiento',safe(b.deudaFin,b.pn),'x',L('neu','Deuda financiera sobre fondos propios.'));
  const cal=safe(b.pc,b.pasivo)*100;
  add('Calidad de la deuda','Endeudamiento',cal,'%',cal<=50?L('good','Predomina la deuda a largo plazo.'):L('warn','Mucha deuda a corto: conviene reconvertir a largo.'));
  const coste=safe(gfAnual,b.deudaFin)*100;
  add('Coste de la deuda','Endeudamiento',coste,'%',coste<=4?L('good','Coste financiero contenido.'):L('warn','Coste de la deuda elevado.'));
  const capdev=safe(netoAnual+p.amort,b.deudaFin);
  add('Capacidad de devolución','Endeudamiento',capdev,'x',capdev<=0?L('bad','Dificultades para devolver la deuda: alargar plazos o mejorar la caja.'):capdev>=0.2?L('good','Genera caja suficiente para amortizar deuda en plazo razonable.'):L('warn','Capacidad de devolución ajustada.'));
  const sol=safe(b.activo,b.pasivo)*100;
  add('Solvencia','Solvencia',sol,'%',sol>=150?L('good','Solvencia holgada.'):L('warn','Solvencia ajustada: lo ideal es superar el 150 %.'));
  add('Solvencia a corto','Solvencia',safe(b.ac,b.pc),'x',L('neu','Activo corriente sobre pasivo corriente.'));
  add('Solvencia a largo','Solvencia',safe(b.anc,b.pnc),'x',L('neu','Activo no corriente sobre pasivo no corriente.'));
  add('Fondo de Maniobra','Magnitudes',b.ac-b.pc,'€',(b.ac-b.pc)>=0?L('good','Equilibrio normal: el activo corriente supera al pasivo corriente.'):L('bad','Fondo de maniobra negativo.'));
  add('NOF','Magnitudes',b.existencias+b.clientes-b.proveedores,'€',L('neu','Necesidades operativas de fondos (existencias + clientes − proveedores).'));
  add('Periodo medio de cobro','Actividad',safe(b.clientes,vAnual)*365,'días',L('neu','Días que se tarda en cobrar las ventas.'));
  add('Periodo medio de pago','Actividad',safe(b.proveedores,cAnual)*365,'días',L('neu','Días que se tarda en pagar a proveedores.'));
  add('Periodo de almacén','Actividad',safe(b.existencias,cAnual)*365,'días',L('neu','Días de permanencia de las existencias.'));
  if(prevY){
    add('Crecimiento del Activo','Crecimiento',safe(b.activo-prevY.b.activo,prevY.b.activo)*100,'%',L('neu','Variación del activo respecto al año anterior.'));
    add('Crecimiento del Pasivo','Crecimiento',safe(b.pasivo-prevY.b.pasivo,prevY.b.pasivo)*100,'%',L('neu','Variación del pasivo respecto al año anterior.'));
    add('Crecimiento de las Ventas','Crecimiento',safe(p.ventas-prevY.p.ventas,prevY.p.ventas)*100,'%',L('neu','Variación de las ventas respecto al año anterior.'));
    add('Crecimiento del Beneficio','Crecimiento',safe(p.neto-prevY.p.neto,Math.abs(prevY.p.neto))*100,'%',L('neu','Variación del resultado respecto al año anterior.'));
  }
  add('Gastos Financieros / Ventas','Rentabilidad',safe(p.gasFin,p.ventas)*100,'%',safe(p.gasFin,p.ventas)*100<=3?L('good','Carga financiera baja sobre ventas.'):L('warn','Los gastos financieros pesan sobre las ventas.'));
  add('EBITDA','Rentabilidad',ebitdaAnual,'€',ebitdaAnual>=0?L('good','Resultado operativo antes de amortizaciones positivo.'):L('bad','EBITDA negativo: la explotación no genera caja.'));
  const apal=safe(p.ebt,p.ebit)*safe(b.activo,b.pn);
  add('Apalancamiento financiero','Rentabilidad',apal,'x',apal>1?L('good','La deuda mejora la rentabilidad financiera.'):apal>0?L('warn','La deuda no aporta apalancamiento positivo.'):L('bad','El apalancamiento juega en contra.'));
  const roic=safe(ebitAnual*(1-t),b.pn+b.deudaFin)*100;
  add('ROIC','Rentabilidad',roic,'%',L(roic>=0?'good':'bad','Rentabilidad del capital invertido.'));
  const roe=safe(netoAnual,b.pn)*100;
  add('ROE (Rent. Financiera)','Rentabilidad',roe,'%',L(roe>=0?'good':'bad','Rentabilidad para el accionista.'));
  const roa=safe(ebitAnual,b.activo)*100;
  add('ROA (Rent. Económica)','Rentabilidad',roa,'%',L(roa>=0?'good':'bad','Rentabilidad del activo.'));
  const rcd=safe(roa,coste);
  add('ROA / Coste de la deuda','Rentabilidad',rcd,'x',roa>=coste?L('good','El ROA supera el coste de la deuda: apalancamiento favorable.'):L('bad','El ROA es menor que el coste de la deuda. ¡Alerta!'));
  const X1=safe(b.ac-b.pc,b.activo),X2=safe(b.reservas,b.activo),X3=safe(ebitAnual,b.activo),X4=safe(b.pn,b.pasivo),X5=safe(vAnual,b.activo);
  const zServ=6.56*X1+3.26*X2+6.72*X3+1.05*X4;
  add('Índice Z (Altman) · Servicios','Insolvencia',zServ,'z',zServ>2.6?L('good','Zona segura.'):zServ>1.1?L('warn','Zona de incertidumbre.'):L('bad','Probabilidad de insolvencia muy elevada.'));
  const zInd=1.2*X1+1.4*X2+3.3*X3+0.6*X4+1.0*X5;
  add('Índice Z (Altman) · Industria','Insolvencia',zInd,'z',zInd>2.9?L('good','Zona segura.'):zInd>1.81?L('warn','Zona de incertidumbre.'):L('bad','Probabilidad de insolvencia muy elevada.'));
  const deudaNeta=b.deudaFin-b.disponible;const ev=b.pn+deudaNeta;
  add('Valor de empresa (EV) · contable','Valoración',ev,'€',L('neu','Fondos propios + deuda financiera neta (aprox. contable).'));
  add('EV / EBITDA','Valoración',safe(ev,ebitdaAnual),'x',L('neu','Múltiplo de valor sobre EBITDA.'));
  return R;
}
export function fmtRatio(r){if(r.fmt==='€')return eur0(r.value);if(r.fmt==='%')return pct(r.value);if(r.fmt==='días')return num(r.value,0)+' días';if(r.fmt==='z')return num(r.value,2);if(r.fmt==='x')return num(r.value,2)+'×';return num(r.value,2);}

/* ---------------------------- DIAGNÓSTICO ------------------------------- */
export function diagnose(st,ratios){
  const get=n=>{const r=ratios.find(x=>x.name.startsWith(n));return r?r.value:NaN;};
  const clamp=x=>Math.max(0,Math.min(100,x));
  const band=(v,lo,hi)=>clamp((v-lo)/(hi-lo)*100);
  const liq=get('Liquidez'),sol=get('Solvencia'),end=get('Endeudamiento'),roe=get('ROE'),roa=get('ROA ('),zs=get('Índice Z (Altman) · Servicios');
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
export function narrative(st,d,ratios,prevY){
  const p=st.p,b=st.b;const g=n=>{const r=ratios.find(x=>x.name.startsWith(n));return r?r.value:NaN;};
  const mE=p.ventas?p.ebit/p.ventas*100:NaN,mN=p.ventas?p.neto/p.ventas*100:NaN;
  const fm=b.ac-b.pc,nof=b.existencias+b.clientes-b.proveedores;const S=[];
  if(p.ebit<0)S.push(`El núcleo del problema es operativo: la explotación pierde ${eur0(-p.ebit)} (margen ${num(mE,1)} %), de modo que el negocio no cubre su estructura de costes ni antes de intereses e impuestos.`);
  else if(p.neto<0)S.push(`La explotación es positiva (EBIT ${eur0(p.ebit)}, margen ${num(mE,1)} %) pero el resultado final es negativo: el deterioro viene de la carga financiera o de partidas extraordinarias, no del negocio en sí.`);
  else S.push(`El negocio es rentable: ${eur0(p.neto)} de resultado sobre ${eur0(p.ventas)} de ventas (margen neto ${num(mN,1)} %), con un EBIT de ${eur0(p.ebit)}.`);
  if(prevY){const dv=varPct(p.ventas,prevY.p.ventas);if(dv!=null)S.push(`Frente al ejercicio anterior las ventas ${dv>=0?'crecen':'caen'} un ${num(Math.abs(dv),1)} %${prevY.p.neto>=0&&p.neto<0?' y la empresa pasa de beneficio a pérdida':prevY.p.neto<0&&p.neto>=0?' y la empresa vuelve a beneficio':''}.`);}
  if(b.disponible<0)S.push(`La tesorería está en descubierto (${eur0(b.disponible)}): la operativa se sostiene con pólizas de crédito, y las NOF (${eur0(nof)}) superan al fondo de maniobra (${eur0(fm)}), por lo que el circulante consume más financiación de la que la estructura permanente aporta.`);
  else if(fm<0)S.push(`El fondo de maniobra es negativo (${eur0(fm)}): parte del inmovilizado se financia con deuda a corto, un desequilibrio que presiona la liquidez.`);
  else S.push(`El fondo de maniobra es positivo (${eur0(fm)}) frente a unas NOF de ${eur0(nof)}, lo que da holgura en el día a día.`);
  const pmc=g('Periodo medio de cobro'),pmp=g('Periodo medio de pago');
  if(isFinite(pmc)&&isFinite(pmp)&&pmc>pmp+5)S.push(`Se cobra a ${num(pmc,0)} días y se paga a ${num(pmp,0)}: la empresa financia a sus clientes durante ${num(pmc-pmp,0)} días, la palanca más directa para liberar caja.`);
  const end=g('Endeudamiento'),alt=g('Índice Z (Altman) · Servicios');
  if(end>2.5)S.push(`La estructura está muy apalancada (deuda ${num(end,2)}× los fondos propios)${isFinite(alt)&&alt<1.1?`, y el índice Z de Altman (${num(alt,2)}) la sitúa en zona de alerta de insolvencia`:''}; reforzar los fondos propios estabilizaría el balance.`);
  S.push(d.score>=70?`En conjunto es una situación sólida, con margen de mejora puntual.`:d.score>=45?`La prioridad es sostener la rentabilidad y vigilar de cerca la caja.`:`La prioridad inmediata es recuperar margen de explotación y ordenar la tesorería; sin eso, el resto de medidas solo compra tiempo.`);
  return S.join(' ');
}

/* ----------------------- PREVISIÓN DE TESORERÍA ------------------------- */
export function forecastDefaults(st,month){
  const vAnual=annual(st.p.ventas,month),cAnual=annual(st.p.aprovis,month);
  const perAnual=annual(st.p.personal,month),otrAnual=annual(st.p.otrosGastos,month),gfAnual=annual(st.p.gasFin,month);
  const cobro=vAnual*1.21/52,provSem=cAnual*1.21/52,nomSem=perAnual/52,otrSem=(otrAnual*1.21+gfAnual)/52;
  const weeks=[];
  for(let i=1;i<=13;i++)weeks.push({w:i,cobros:Math.round(cobro),pagosProv:Math.round(provSem),nominas:Math.round(nomSem),otros:Math.round(otrSem),impuestos:(i===6||i===11)?Math.round(vAnual*0.04):0});
  return {saldoInicial:Math.round(st.b.disponible),weeks};
}
export function runForecast(fc,scenario){
  const f=scenario==='opt'?{ing:1.1,gas:0.97}:scenario==='pes'?{ing:0.85,gas:1.05}:{ing:1,gas:1};
  let saldo=fc.saldoInicial,min=saldo,minW=0,rows=[];
  fc.weeks.forEach(w=>{const ing=w.cobros*f.ing;const gas=(w.pagosProv+w.nominas+w.otros+w.impuestos)*f.gas;saldo+=ing-gas;if(saldo<min){min=saldo;minW=w.w;}rows.push({w:w.w,ing,gas,neto:ing-gas,saldo});});
  let runway=null;for(const r of rows){if(r.saldo<0){runway=r.w;break;}}
  return {rows,min,minW,runway,saldoFinal:saldo};
}

/* ----------------------------- VALORACIÓN ------------------------------- */
export function valuation(st,month,params){
  const b=st.b;
  const ebitA=annual(st.p.ebit,month),ebitdaA=annual(st.p.ebitda,month),ventasA=annual(st.p.ventas,month),netoA=annual(st.p.neto,month);
  const t=params.tax/100,wacc=params.wacc/100,g=params.g/100,gt=params.gt/100,N=params.n;
  const fcf0=ebitA*(1-t)+st.p.amort*(12/(month||12))-params.capex-params.dnof;
  let pv=0,flows=[];
  for(let i=1;i<=N;i++){const fv=fcf0*Math.pow(1+g,i);const dv=fv/Math.pow(1+wacc,i);pv+=dv;flows.push({i,f:fv,d:dv});}
  const fcfN=fcf0*Math.pow(1+g,N);
  const tv=(wacc>gt)?fcfN*(1+gt)/(wacc-gt):NaN;
  const pvTv=isNaN(tv)?NaN:tv/Math.pow(1+wacc,N);
  const evDCF=pv+(isNaN(pvTv)?0:pvTv);
  const deudaNeta=b.deudaFin-b.disponible;const eqDCF=evDCF-deudaNeta;
  const evEbitda=ebitdaA*params.mEbitda,evVentas=ventasA*params.mVentas,perEq=netoA*params.mPer;
  const eqEbitda=evEbitda-deudaNeta,eqVentas=evVentas-deudaNeta;
  const eqs=[eqDCF,eqEbitda,eqVentas,perEq].filter(x=>isFinite(x));
  return {fcf0,flows,tv,pvTv,evDCF,eqDCF,deudaNeta,evEbitda,evVentas,perEq,eqEbitda,eqVentas,min:Math.min(...eqs),max:Math.max(...eqs),avg:eqs.reduce((a,b)=>a+b,0)/eqs.length,methods:[['DCF',eqDCF],['EV/EBITDA',eqEbitda],['EV/Ventas',eqVentas],['PER',perEq]]};
}

/* ------------------------------ EJEMPLO --------------------------------- */
export function exampleCompanies(){
  const accounts=[
    {c:'210',n:'Inmovilizado material',s:500000},{c:'281',n:'Amortización acumulada',s:-150000},
    {c:'300',n:'Existencias',s:80000},{c:'430',n:'Clientes',s:190000},{c:'472',n:'HP IVA soportado',s:15000},
    {c:'570',n:'Tesorería',s:60000},{c:'100',n:'Capital social',s:-150000},{c:'112',n:'Reserva legal',s:-30000},
    {c:'120',n:'Reservas voluntarias',s:-57875},{c:'170',n:'Deudas LP entidades de crédito',s:-200000},
    {c:'400',n:'Proveedores',s:-140000},{c:'475',n:'HP acreedora',s:-20000},{c:'520',n:'Deudas CP entidades de crédito',s:-90000},
    {c:'700',n:'Ventas',s:-980000},{c:'600',n:'Compras',s:520000},{c:'640',n:'Sueldos y salarios',s:330000},
    {c:'629',n:'Otros gastos de explotación',s:72000},{c:'680',n:'Amortización',s:40000},
    {c:'662',n:'Gastos financieros',s:9000},{c:'760',n:'Ingresos financieros',s:-500},{c:'630',n:'Impuesto sobre beneficios',s:2375},
  ];
  const prevMes=accounts.map(a=>({...a,s:/^[67]/.test(a.c)?+(a.s*0.72).toFixed(2):a.s}));
  const prevAno=accounts.map(a=>({...a,s:+(a.s*(/^[67]/.test(a.c)?1.12:0.94)).toFixed(2)}));
  return [{id:'ejemplo',name:'Empresa Ejemplo S.L. (demo)',periods:[
    {year:2023,month:12,accounts:prevAno,manual:null},
    {year:2024,month:3,accounts:prevMes,manual:null},
    {year:2024,month:12,accounts:accounts,manual:null},
  ]}];
}
