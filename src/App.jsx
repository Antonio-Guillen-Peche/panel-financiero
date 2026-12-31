import React,{useState,useEffect,useId,useRef} from 'react'
import * as E from './engine.js'
import { parseSheet, parsePdfs } from './pdfImport.js'
const {eur,eur0,num,pct,safe,varPct,MESES,statementsFor,availablePeriods,prevYearStatements,prevMonthStatements,buildSerie,computeRatios,fmtRatio,diagnose,narrative,forecastDefaults,runForecast,valuation,exampleCompanies}=E

/* ------------------------------ Iconos ---------------------------------- */
const IC={
 dashboard:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
 grupo:'M3 21h18M6 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M9 8h1M14 8h1M9 12h1M14 12h1M9 16h1M14 16h1',
 ratios:'M4 20V10M10 20V4M16 20v-7M21 20H3',
 diagnostico:'M22 12h-4l-3 8L9 4l-3 8H2',
 balance:'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
 pyg:'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 3v5h5M9 12h6M9 16h4',
 fmnof:'M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
 cashflow:'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
 tesoreria:'M20 12V7H6a2 2 0 0 1 0-4h12v4M4 5v14a2 2 0 0 0 2 2h14v-5M18 12a2 2 0 0 0 0 4h4v-4z',
 prevision:'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
 valoracion:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9.5a3.5 3.5 0 0 0-5 0M15 14.5a3.5 3.5 0 0 1-5 0M8 11h6M8 13h5',
 informe:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6M9 9h2',
 datos:'M12 4v11M8 8l4-4 4 4M20 16a4 4 0 0 0-1.8-7.4A6 6 0 0 0 6.3 9 4 4 0 0 0 5 16.8',
 documentos:'M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
 more:'M5 12h.01M12 12h.01M19 12h.01',
}
const Icon=({k})=> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={IC[k]||IC.dashboard}/></svg>
const Mark=()=> <svg viewBox="0 0 48 48" fill="none"><rect x="2.5" y="2.5" width="43" height="43" rx="12" fill="var(--accent)"/><path d="M12 31 L20 22 L26 28 L36 16" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="36" cy="16" r="2.8" fill="#fff"/></svg>

/* ------------------------------ Gráficos -------------------------------- */
function Gauge({score,level}){
  const col=level==='good'?'var(--good)':level==='warn'?'var(--warn)':'var(--bad)';
  const r=58,c=2*Math.PI*r,off=c*(1-score/100);
  return <div className="gauge"><svg viewBox="0 0 150 150">
    <circle cx="75" cy="75" r={r} fill="none" stroke="var(--grid)" strokeWidth="13"/>
    <circle cx="75" cy="75" r={r} fill="none" stroke={col} strokeWidth="13" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 75 75)"/>
    <text x="75" y="72" textAnchor="middle" style={{fill:'var(--ink)',fontSize:'36px',fontWeight:800}}>{score}</text>
    <text x="75" y="92" textAnchor="middle" style={{fontSize:'11px'}}>de 100</text>
  </svg></div>;
}
function LineChart({points,h=130}){
  const id=useId().replace(/:/g,'');
  if(!points||!points.length)return null;
  const w=560,pad=10,top=12,bot=22;
  let mn=Math.min(...points,0),mx=Math.max(...points,0);if(mn===mx)mx=mn+1;
  const X=i=>pad+(w-2*pad)*(i/Math.max(1,points.length-1));
  const Y=v=>top+(h-top-bot)*(1-(v-mn)/(mx-mn));
  const d=points.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
  const area=d+` L ${X(points.length-1).toFixed(1)} ${Y(mn).toFixed(1)} L ${X(0).toFixed(1)} ${Y(mn).toFixed(1)} Z`;
  const last=points[points.length-1];
  return <svg viewBox={`0 0 ${w} ${h}`} width="100%" preserveAspectRatio="none" style={{height:h}}>
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".22"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></linearGradient></defs>
    <line x1={pad} y1={Y(0).toFixed(1)} x2={w-pad} y2={Y(0).toFixed(1)} stroke="var(--line)" strokeDasharray="3 4"/>
    <path d={area} fill={`url(#${id})`}/>
    <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx={X(points.length-1).toFixed(1)} cy={Y(last).toFixed(1)} r="3.4" fill="var(--accent)"/>
  </svg>;
}
function Sparkline({points}){
  if(!points||!points.length||points.every(v=>v===0))return null;
  const w=80,h=28,pad=2;let mn=Math.min(...points),mx=Math.max(...points);if(mn===mx){mx=mn+1;mn-=1;}
  const X=i=>pad+(w-2*pad)*(i/Math.max(1,points.length-1));const Y=v=>pad+(h-2*pad)*(1-(v-mn)/(mx-mn));
  const d=points.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
  const up=points[points.length-1]>=points[0];
  return <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none"><path d={d} fill="none" stroke={up?'var(--good)':'var(--bad)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".8"/></svg>;
}
function HBars({items,max}){
  const mx=max||Math.max(...items.map(i=>Math.abs(i.value)),1);
  return <div className="hbars">{items.map((i,k)=>{const wd=Math.min(100,Math.abs(i.value)/mx*100);
    return <div className="hb" key={k}><div className="l">{i.label}</div><div className="t"><div className="f" style={{width:wd+'%',background:i.color||'var(--accent)'}}/></div><div className="v">{i.unit==='€'?eur0(i.value):pct(i.value,1)}</div></div>;})}</div>;
}
function Football({items}){
  const vals=items.map(i=>i.value).filter(isFinite);let mn=Math.min(...vals,0),mx=Math.max(...vals,0);const span=(mx-mn)||1,pad=90,w=560;
  const X=v=>pad+(w-pad-20)*((v-mn)/span);const zero=X(0);
  return <svg viewBox={`0 0 ${w} ${30+items.length*34+10}`} width="100%">
    <line x1={zero.toFixed(1)} y1="14" x2={zero.toFixed(1)} y2={14+items.length*34} stroke="var(--line)" strokeDasharray="3 3"/>
    {items.map((it,i)=>{const y=30+i*34,x=X(it.value),col=it.value>=0?'var(--accent)':'var(--bad)';return <g key={i}>
      <text x="0" y={y+4} style={{fontWeight:600,fill:'var(--ink)',fontSize:'11px'}}>{it.label}</text>
      <line x1={zero.toFixed(1)} y1={y} x2={x.toFixed(1)} y2={y} stroke={col} strokeWidth="2" opacity=".4"/>
      <circle cx={x.toFixed(1)} cy={y} r="5.5" fill={col}/>
      <text x={(x+(it.value>=0?10:-10)).toFixed(1)} y={y+4} textAnchor={it.value>=0?'start':'end'} style={{fontSize:'10px'}}>{eur0(it.value)}</text>
    </g>;})}
  </svg>;
}

/* ------------------------------ UI base --------------------------------- */
const PageHead=({title,sub})=> <div className="pagehead"><div className="eyebrow">Panel Financiero</div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div>
function Seg({value,options,onChange}){
  return <div className="seg"><label className="cur"><span className="v">{value}</span>
    <select value={options.find(o=>o.sel)?.val} onChange={e=>onChange(e.target.value)}>{options.map((o,i)=><option key={i} value={o.val}>{o.label}</option>)}</select></label></div>;
}
function PeriodControls({ctx}){
  const {companies,ui,setUi}=ctx;
  const periods=availablePeriods(companies,ui.company);
  const years=[...new Set(periods.map(p=>p[0]))];
  const months=periods.filter(p=>p[0]==ui.year).map(p=>p[1]);
  const compName=ui.company==='__all__'?'Grupo (todas)':(companies.find(c=>c.id===ui.company)||{}).name||'—';
  return <div className="controls">
    <Seg value={compName} options={[{val:'__all__',label:'Grupo (todas)',sel:ui.company==='__all__'},...companies.map(c=>({val:c.id,label:c.name,sel:ui.company===c.id}))]}
      onChange={v=>setUi({...ui,company:v,year:null,month:null})}/>
    {years.length>0 && <Seg value={ui.year||'—'} options={years.map(y=>({val:y,label:y,sel:ui.year==y}))} onChange={v=>setUi({...ui,year:+v,month:null})}/>}
    {months.length>0 && <Seg value={ui.month?MESES[ui.month-1]:'—'} options={months.map(m=>({val:m,label:MESES[m-1],sel:ui.month==m}))} onChange={v=>setUi({...ui,month:+v})}/>}
  </div>;
}
const Empty=({ctx})=> <div>
  <div className="note">Aún no hay datos cargados. Importa un sumas y saldos, introduce las cifras a mano o sube el balance y la cuenta de resultados en PDF.</div>
  <div className="controls"><button className="btn" onClick={()=>ctx.setUi({...ctx.ui,view:'datos'})}>Cargar datos</button>
  <button className="btn ghost" onClick={()=>ctx.loadExample()}>Cargar empresa de ejemplo</button></div>
</div>
function StatusStrip({st,ratios,d}){
  const g=n=>ratios.find(x=>x.name.startsWith(n));
  const chips=[{label:'Salud',val:d.score+' / 100',level:d.level}];
  const liq=g('Liquidez'),sol=g('Solvencia'),end=g('Endeudamiento');
  if(liq)chips.push({label:'Liquidez',val:fmtRatio(liq),level:liq.level});
  if(sol)chips.push({label:'Solvencia',val:fmtRatio(sol),level:sol.level});
  if(end)chips.push({label:'Deuda',val:fmtRatio(end),level:end.level});
  chips.push({label:'Resultado',val:eur0(st.p.neto),level:st.p.neto>=0?'good':'bad'});
  return <div className="status-strip">{chips.map((c,i)=><div className="st-chip" key={i}><span className={'dot '+c.level}/><div><div className="sl">{c.label}</div><div className="sv">{c.val}</div></div></div>)}</div>;
}
function StatusBar({ctx,st}){
  const prevY=prevYearStatements(ctx.companies,ctx.ui.company,ctx.ui.year,ctx.ui.month);
  const ratios=computeRatios(st,ctx.ui.month,prevY);
  return <StatusStrip st={st} ratios={ratios} d={diagnose(st,ratios)}/>;
}
function StmtTable({headLabel,years,rows}){
  const two=years[1]!=null;
  return <div className="tbl-wrap"><table className="tbl"><thead><tr><th>{headLabel}</th><th>{years[0]}</th>{two&&<><th>{years[1]}</th><th>Var.</th></>}</tr></thead>
  <tbody>{rows.map((r,i)=>{const vp=two?varPct(r.cur,r.prev):null;return <tr key={i} className={r.cls||''}>
    <td>{r.label}</td><td className={r.cur<0?'neg':''}>{eur0(r.cur)}</td>
    {two&&<><td className={'muted'+(r.prev<0?' neg':'')}>{r.prev!=null?eur0(r.prev):'—'}</td>
    <td className={vp==null?'muted':vp>=0?'pos':'neg'}>{vp==null?'—':(vp>=0?'+':'')+num(vp,1)+' %'}</td></>}
  </tr>;})}</tbody></table></div>;
}

/* -------------------------------- Vistas -------------------------------- */
function useStatements(ctx){
  const {companies,ui}=ctx;
  const st=statementsFor(companies,ui.company,ui.year,ui.month);
  return st;
}
function guard(ctx,st,bodyFn){
  if(!ctx.companies.length)return <Empty ctx={ctx}/>;
  if(!st)return <div className="note">No hay datos para el periodo seleccionado.</div>;
  try{ return bodyFn(); }catch(e){ return <div className="note">Error al calcular: {e.message}</div>; }
}

function Cifras({ctx,title}){
  const st=useStatements(ctx);
  const body=()=>{
    const {companies,ui}=ctx;
    const prev=prevMonthStatements(companies,ui.company,ui.year,ui.month);
    const prevY=prevYearStatements(companies,ui.company,ui.year,ui.month);
    const ratios=computeRatios(st,ui.month,prevY),d=diagnose(st,ratios);
    const comp=ui.company==='__all__'?'Grupo (todas)':(companies.find(c=>c.id===ui.company)||{}).name||'';
    const first=narrative(st,d,ratios,prevY).split('. ')[0]+'.';
    const ventasSerie=buildSerie(companies,ui.company,ui.year,'ventas');
    const miniStat=(l,val,signed)=><div className="s"><div className="l">{l}</div><div className="n" style={{color:signed&&val<0?'var(--bad)':signed&&val>=0?'var(--good)':'var(--ink)'}}>{eur0(val)}</div></div>;
    return <>
      <div className="card overview">
        <div className="ov-main"><Gauge score={d.score} level={d.level}/>
          <div className="ov-head"><div className="eyebrow">{comp} · {MESES[ui.month-1]} {ui.year}</div>
            <div className="ov-verdict">{first}</div>
            <div className="ov-stats">{miniStat('Ventas',st.p.ventas)}{miniStat('EBITDA',st.p.ebitda,true)}{miniStat('Resultado',st.p.neto,true)}</div></div></div>
        <div className="ov-chart"><div className="t"><span>Evolución de ventas · {ui.year}</span><span>{eur0(st.p.ventas)}</span></div><LineChart points={ventasSerie}/></div>
      </div>
      <div style={{height:14}}/>
      <StatusStrip st={st} ratios={ratios} d={d}/>
      <div className="grid kpis">
        <KpiTile {...{ctx,st,prev,label:'Ventas',k:'ventas'}}/>
        <KpiTile {...{ctx,st,prev,label:'Compras',k:'aprovis'}}/>
        <KpiTile {...{ctx,st,prev,label:'Otros ingresos',k:'otrosIng'}}/>
        <KpiTile {...{ctx,st,prev,label:'Gastos de personal',k:'personal'}}/>
        <KpiTile {...{ctx,st,prev,label:'Gastos de explotación',k:'otrosGastos'}}/>
        <KpiTile {...{ctx,st,prev,label:'Amortizaciones',k:'amort'}}/>
        <KpiTile {...{ctx,st,prev,label:'Resultado de explotación',k:'ebit'}}/>
        <KpiTile {...{ctx,st,prev,label:'Gastos financieros',k:'gasFin'}}/>
        <KpiTile {...{ctx,st,prev,label:'Resultado del ejercicio',k:'neto'}}/>
      </div>
      <div className="grid g3" style={{marginTop:14}}>
        <ChartCard ctx={ctx} title="Evolución de gastos" k="gastosTot"/>
        <ChartCard ctx={ctx} title="Evolución del resultado" k="neto"/>
        <ChartCard ctx={ctx} title="Evolución de compras" k="aprovis"/>
      </div>
    </>;
  };
  return <><PageHead title={title}/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function KpiTile({ctx,st,prev,label,k}){
  const cur=st.p[k]??st.b[k], pre=prev?(prev.p[k]??prev.b[k]):null;
  const delta=pre!=null&&pre!==0?((cur-pre)/Math.abs(pre))*100:null;
  const serie=buildSerie(ctx.companies,ctx.ui.company,ctx.ui.year,k);
  const vcol=(k==='neto'||k==='ebit'||k==='ebitda')?(cur>=0?'var(--good)':'var(--bad)'):(cur<0?'var(--bad)':'var(--ink)');
  return <div className="kpi"><Sparkline points={serie}/>
    <div className="k-l">{label}</div><div className="k-v" style={{color:vcol}}>{eur0(cur)}</div>
    <div className="k-s">{delta!=null?<><span className={'delta '+(delta>=0?'up':'down')}>{delta>=0?'▲':'▼'} {num(Math.abs(delta),1)} %</span> vs. mes anterior</>:'\u00a0'}</div></div>;
}
function ChartCard({ctx,title,k}){
  const serie=buildSerie(ctx.companies,ctx.ui.company,ctx.ui.year,k);
  if(!serie.some(v=>v!==0))return null;
  return <div className="card"><h3>{title}</h3><LineChart points={serie} h={110}/></div>;
}

function Ratios({ctx}){
  const st=useStatements(ctx);const [q,setQ]=useState('');
  const body=()=>{
    const prevY=prevYearStatements(ctx.companies,ctx.ui.company,ctx.ui.year,ctx.ui.month);
    const ratios=computeRatios(st,ctx.ui.month,prevY);
    const ng=ratios.filter(r=>r.level==='good').length,nw=ratios.filter(r=>r.level==='warn').length,nb=ratios.filter(r=>r.level==='bad').length;
    const groups=[...new Set(ratios.map(r=>r.group))];
    const ql=q.toLowerCase();
    return <>
      <div className="controls" style={{marginTop:-6}}><span className="pill good">{ng} favorables</span><span className="pill warn">{nw} a vigilar</span><span className="pill bad">{nb} críticos</span></div>
      <input className="search" placeholder="Buscar indicador…" value={q} onChange={e=>setQ(e.target.value)}/>
      {groups.map(g=>{const rs=ratios.filter(r=>r.group===g&&r.name.toLowerCase().includes(ql));if(!rs.length)return null;
        return <div key={g}><div className="grp-h">{g}</div><div className="grid cards">{rs.map((r,i)=><RatioCard r={r} key={i}/>)}</div></div>;})}
    </>;
  };
  return <><PageHead title="Análisis de ratios"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function RatioCard({r}){
  const col=r.level==='good'?'var(--good)':r.level==='warn'?'var(--warn)':r.level==='bad'?'var(--bad)':'var(--muted)';
  const frac=r.level==='good'?1:r.level==='warn'?.55:r.level==='bad'?.28:.5;
  const lab=r.level==='good'?'Favorable':r.level==='warn'?'Vigilar':r.level==='bad'?'Crítico':'—';
  return <div className="ratio"><div className="r-top"><div className="r-name">{r.name}</div><span className={'pill '+r.level}>{lab}</span></div>
    <div className="r-val">{fmtRatio(r)}</div><div className="meter"><i style={{width:frac*100+'%',background:col}}/></div>
    {r.comment&&<div className="r-cmt">{r.comment}</div>}</div>;
}

function Diagnostico({ctx}){
  const st=useStatements(ctx);
  const body=()=>{
    const prevY=prevYearStatements(ctx.companies,ctx.ui.company,ctx.ui.year,ctx.ui.month);
    const ratios=computeRatios(st,ctx.ui.month,prevY),d=diagnose(st,ratios);
    return <>
      <div className="card"><div className="hero"><Gauge score={d.score} level={d.level}/>
        <div style={{flex:1,minWidth:240}}><span className={'pill '+d.level} style={{fontSize:12}}>{d.label}</span>
          <p style={{fontSize:16,lineHeight:1.45,margin:'12px 0 0',maxWidth:'46ch',fontWeight:600}}>{narrative(st,d,ratios,prevY)}</p></div></div></div>
      <div className="card" style={{marginTop:14}}><h3>Puntuación por áreas</h3>
        <HBars max={100} items={d.pil.map(p=>({label:p.k,value:Math.round(p.s),color:p.s>=70?'var(--good)':p.s>=45?'var(--warn)':'var(--bad)'}))}/></div>
      <div style={{marginTop:18}}><div className="grp-h">Alertas · {d.alerts.length}</div>
        {!d.alerts.length?<div className="note">Sin alertas críticas en este periodo.</div>:
          d.alerts.map((a,i)=><div className="alert" key={i}><span className="dot bad"/><div><b>{a.name}: {fmtRatio(a)}</b><div className="muted" style={{fontSize:12.5,marginTop:2}}>{a.comment}</div></div></div>)}</div>
    </>;
  };
  return <><PageHead title="Diagnóstico financiero"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}

function Balance({ctx}){
  const st=useStatements(ctx);
  const body=()=>{
    const prevY=prevYearStatements(ctx.companies,ctx.ui.company,ctx.ui.year,ctx.ui.month);
    const ratios=computeRatios(st,ctx.ui.month,prevY),d=diagnose(st,ratios);
    const years=prevY?[ctx.ui.year,ctx.ui.year-1]:[ctx.ui.year];
    const b=st.b,pb=prevY?prevY.b:null;const R=(label,k,cls)=>({label,cur:b[k],prev:pb?pb[k]:null,cls});
    return <>
      <StatusStrip st={st} ratios={ratios} d={d}/>
      <StmtTable headLabel="Activo" years={years} rows={[R('Activo no corriente','anc','total'),R('Existencias','existencias','sub'),R('Realizable (deudores)','realizable','sub'),R('Disponible (tesorería)','disponible','sub'),R('Activo corriente','ac','total'),R('TOTAL ACTIVO','activo','total')]}/>
      <div style={{height:14}}/>
      <StmtTable headLabel="Patrimonio neto y pasivo" years={years} rows={[R('Patrimonio neto','pn','total'),R('Capital','capital','sub'),R('Reservas','reservas','sub'),R('Pasivo no corriente','pnc','total'),R('Pasivo corriente','pc','total'),R('TOTAL PN + PASIVO','pasivoTotalPN','total')]}/>
      {Math.abs(b.descuadre)>1 && <div className="note" style={{marginTop:12,borderColor:'var(--bad)'}}>Descuadre de {eur0(b.descuadre)} entre activo y pasivo: revisa la carga de datos.</div>}
    </>;
  };
  return <><PageHead title="Balance de situación"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function PyG({ctx}){
  const st=useStatements(ctx);
  const body=()=>{
    const prevY=prevYearStatements(ctx.companies,ctx.ui.company,ctx.ui.year,ctx.ui.month);
    const ratios=computeRatios(st,ctx.ui.month,prevY),d=diagnose(st,ratios);
    const years=prevY?[ctx.ui.year,ctx.ui.year-1]:[ctx.ui.year];
    const p=st.p,pp=prevY?prevY.p:null;const R=(label,f,cls)=>({label,cur:f(p),prev:pp?f(pp):null,cls});
    return <>
      <StatusStrip st={st} ratios={ratios} d={d}/>
      <StmtTable headLabel="Concepto" years={years} rows={[
        R('Importe neto de la cifra de negocios',x=>x.ventas,'total'),R('Aprovisionamientos',x=>-x.aprovis,'sub'),
        R('Otros ingresos de explotación',x=>x.otrosIng,'sub'),R('Gastos de personal',x=>-x.personal,'sub'),
        R('Otros gastos de explotación',x=>-x.otrosGastos,'sub'),R('Amortización del inmovilizado',x=>-x.amort,'sub'),
        R('Resultado de explotación (EBIT)',x=>x.ebit,'total'),R('Resultado financiero',x=>x.resFin,'sub'),
        R('Resultado antes de impuestos',x=>x.ebt,'total'),R('Impuesto sobre beneficios',x=>-x.impuesto,'sub'),
        R('Resultado del ejercicio',x=>x.neto,'total'),R('EBITDA',x=>x.ebitda,'total')]}/>
    </>;
  };
  return <><PageHead title="Cuenta de resultados"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function FmNof({ctx}){
  const st=useStatements(ctx);
  const body=()=>{const b=st.b;const fm=b.ac-b.pc,nof=b.existencias+b.clientes-b.proveedores;
    return <>
      <StatusBar ctx={ctx} st={st}/>
      <div className="grid cards">
        <div className="card"><h3>Fondo de maniobra</h3><div className="big" style={{color:fm>=0?'var(--good)':'var(--bad)'}}>{eur0(fm)}</div><div className="sub">Activo corriente − Pasivo corriente</div></div>
        <div className="card"><h3>NOF</h3><div className="big">{eur0(nof)}</div><div className="sub">Existencias + Clientes − Proveedores</div></div>
        <div className="card"><h3>FM − NOF</h3><div className="big" style={{color:(fm-nof)>=0?'var(--good)':'var(--bad)'}}>{eur0(fm-nof)}</div><div className="sub">{(fm-nof)>=0?'Superávit de financiación del circulante':'Necesidad de financiación a cubrir'}</div></div>
      </div>
      <div style={{height:14}}/>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Masas</th><th>Importe</th><th>% s/Activo</th></tr></thead><tbody>
        {[['Activo no corriente','anc'],['Existencias','existencias'],['Realizable','realizable'],['Disponible','disponible'],['Patrimonio neto','pn'],['Pasivo no corriente','pnc'],['Pasivo corriente','pc']].map(([l,k],i)=>
          <tr key={i}><td>{l}</td><td>{eur0(b[k])}</td><td>{pct(safe(b[k],b.activo)*100,1)}</td></tr>)}
      </tbody></table></div>
    </>;};
  return <><PageHead title="Masas y FM · NOF"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function Cashflow({ctx}){
  const st=useStatements(ctx);
  const body=()=>{const p=st.p;const cfo=p.neto+p.amort;return <>
    <StatusBar ctx={ctx} st={st}/>
    <div className="grid cards">
      <div className="card"><h3>Cash flow económico</h3><div className="big">{eur0(cfo)}</div><div className="sub">Resultado + Amortizaciones</div></div>
      <div className="card"><h3>EBITDA</h3><div className="big">{eur0(p.ebitda)}</div><div className="sub">Resultado de explotación + Amortización</div></div>
      <div className="card"><h3>Resultado del ejercicio</h3><div className="big" style={{color:p.neto>=0?'var(--good)':'var(--bad)'}}>{eur0(p.neto)}</div></div>
    </div>
    <div className="note" style={{marginTop:12}}>El estado de flujos completo (EFE) por el método indirecto requiere el balance de dos ejercicios; cárgalos y se detallará aquí.</div>
  </>;};
  return <><PageHead title="Cash flow"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function Tesoreria({ctx}){
  const st=useStatements(ctx);
  const body=()=>{const b=st.b;const neta=b.deudaFin-b.disponible,fm=b.ac-b.pc;
    const verdict=b.disponible<0?'Tesorería en descubierto: la operativa se sostiene con crédito a corto.':neta>0?'Posición de deuda neta: hay más deuda financiera que caja.':'Posición de caja neta positiva.';
    return <>
      <div className="note" style={{borderLeft:'3px solid '+(b.disponible<0?'var(--bad)':'var(--good)')}}>{verdict}</div>
      <div className="grid cards">
        <div className="card"><h3>Disponible (caja y bancos)</h3><div className="big" style={{color:b.disponible>=0?'var(--good)':'var(--bad)'}}>{eur0(b.disponible)}</div><div className="sub">Grupo 57 del PGC</div></div>
        <div className="card"><h3>Deuda financiera neta</h3><div className="big">{eur0(neta)}</div><div className="sub">Deuda financiera − disponible</div></div>
        <div className="card"><h3>Deuda financiera corto</h3><div className="big">{eur0(b.deudaFinCP)}</div></div>
        <div className="card"><h3>Fondo de maniobra</h3><div className="big" style={{color:fm>=0?'var(--good)':'var(--bad)'}}>{eur0(fm)}</div><div className="sub">Colchón del circulante</div></div>
      </div>
      <div className="note" style={{marginTop:12}}>La posición por bancos se detallará cuando cargues los saldos por entidad. Para proyectar, usa «Previsión 13 semanas».</div>
    </>;};
  return <><PageHead title="Tesorería"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function Prevision({ctx}){
  const st=useStatements(ctx);
  const body=()=>{
    const key='fc-'+ctx.ui.company+'-'+ctx.ui.year+'-'+ctx.ui.month;
    const fc=ctx.forecasts[key]||forecastDefaults(st,ctx.ui.month);
    const scen=ctx.ui.scen||'base';const res=runForecast(fc,scen);
    const setWeek=(i,field,val)=>{const nf={...fc,weeks:fc.weeks.map((w,j)=>j===i?{...w,[field]:+val||0}:w)};ctx.setForecasts({...ctx.forecasts,[key]:nf});};
    return <>
      <div className="note">Proyección por método directo a partir de tus cifras. Edita cualquier semana y recalcula. Saldo inicial = disponible real.</div>
      <div style={{marginBottom:10}}>{[['base','Base'],['opt','Optimista'],['pes','Pesimista']].map(([k,l])=><span key={k} className={'chip'+(scen===k?' active':'')} onClick={()=>ctx.setUi({...ctx.ui,scen:k})}>{l}</span>)}</div>
      <div className="grid cards">
        <div className="card"><h3>Saldo inicial</h3><div className="big">{eur0(fc.saldoInicial)}</div></div>
        <div className="card"><h3>Saldo final (sem. 13)</h3><div className="big" style={{color:res.saldoFinal>=0?'var(--good)':'var(--bad)'}}>{eur0(res.saldoFinal)}</div></div>
        <div className="card"><h3>Saldo mínimo</h3><div className="big" style={{color:res.min>=0?'var(--good)':'var(--bad)'}}>{eur0(res.min)}</div><div className="sub">Semana {res.minW}</div></div>
        <div className="card"><h3>Autonomía</h3><div className="big">{res.runway?('Sem. '+res.runway):'>13 sem'}</div><div className="sub">{res.runway?'Primera semana en negativo':'No entra en negativo'}</div></div>
      </div>
      <div className="card" style={{marginTop:12}}><h3>Saldo acumulado</h3><LineChart points={res.rows.map(r=>r.saldo)} h={120}/></div>
      <div className="tbl-wrap" style={{marginTop:12}}><table className="tbl"><thead><tr><th>Sem</th><th>Cobros</th><th>Prov.</th><th>Nóminas</th><th>Otros</th><th>Imp.</th><th>Saldo</th></tr></thead><tbody>
        {fc.weeks.map((w,i)=><tr key={i}><td>S{w.w}</td>
          {['cobros','pagosProv','nominas','otros','impuestos'].map(f=><td key={f}><input type="number" value={w[f]} onChange={e=>setWeek(i,f,e.target.value)} style={{width:84,textAlign:'right',background:'var(--panel)',border:'.5px solid var(--line)',borderRadius:8,padding:'5px 7px',color:'var(--ink)'}}/></td>)}
          <td className={res.rows[i].saldo<0?'neg':''}>{eur0(res.rows[i].saldo)}</td></tr>)}
      </tbody></table></div>
      <div style={{marginTop:10}}><button className="btn ghost sm" onClick={()=>{const nf={...ctx.forecasts};delete nf[key];ctx.setForecasts(nf);}}>Restablecer valores</button></div>
    </>;};
  return <><PageHead title="Previsión de tesorería · 13 semanas"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}
function Valoracion({ctx}){
  const st=useStatements(ctx);
  const body=()=>{
    const pr=ctx.valParams;const val=valuation(st,ctx.ui.month,pr);
    const fld=(label,field,step='0.1')=><div className="field"><label>{label}</label><input type="number" step={step} value={pr[field]} onChange={e=>ctx.setValParams({...pr,[field]:+e.target.value})}/></div>;
    return <>
      <div className="note">Valoración por descuento de flujos (DCF) y múltiplos, a partir de tu EBIT/EBITDA/ventas anualizados. Ajusta y se recalcula.</div>
      <div className="card"><h3>Parámetros</h3><div className="grid g3">
        {fld('WACC (%)','wacc')}{fld('Crecimiento g (%)','g')}{fld('g terminal (%)','gt')}{fld('Impuesto (%)','tax')}{fld('Años','n','1')}{fld('Capex anual (€)','capex','1000')}{fld('Δ NOF anual (€)','dnof','1000')}{fld('Múltiplo EV/EBITDA','mEbitda','0.5')}{fld('Múltiplo EV/Ventas','mVentas','0.1')}{fld('PER','mPer','0.5')}
      </div></div>
      <div className="grid cards" style={{marginTop:12}}>
        <div className="card"><h3>Valor de empresa (DCF)</h3><div className="big">{eur0(val.evDCF)}</div></div>
        <div className="card"><h3>Valor del accionista (DCF)</h3><div className="big" style={{color:'var(--accent-ink)'}}>{eur0(val.eqDCF)}</div><div className="sub">EV − deuda neta ({eur0(val.deudaNeta)})</div></div>
        <div className="card"><h3>FCF año base</h3><div className="big">{eur0(val.fcf0)}</div></div>
      </div>
      <div className="card" style={{marginTop:12}}><h3>Rango por método (accionista)</h3><Football items={val.methods.map(([l,x])=>({label:l,value:x}))}/>
        <div className="cap" style={{marginTop:6}}>Mínimo {eur0(val.min)} · Medio {eur0(val.avg)} · Máximo {eur0(val.max)}</div></div>
    </>;};
  return <><PageHead title="Valoración de empresa"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}

async function makePdf(ref,setBusy){
  if(!ref.current)return;
  const root=document.documentElement;const prev=root.getAttribute('data-theme');
  try{
    setBusy(true);
    root.setAttribute('data-theme','blanco');           // informe siempre en claro
    await new Promise(r=>setTimeout(r,90));
    const html2pdf=(await import('html2pdf.js')).default;
    await html2pdf().set({
      margin:[8,8,10,8], filename:'Informe financiero.pdf',
      image:{type:'jpeg',quality:0.96},
      html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff',windowWidth:900},
      jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},
      pagebreak:{mode:['css','legacy']}
    }).from(ref.current).save();
  }catch(e){alert('No he podido generar el PDF: '+e.message);}
  finally{root.setAttribute('data-theme',prev||'auto');setBusy(false);}
}
function Informe({ctx}){
  const st=useStatements(ctx);
  const repRef=useRef(null);
  const [busy,setBusy]=useState(false);
  const body=()=>{
    const {ui,companies}=ctx;const m=ui.month,y=ui.year,b=st.b,p=st.p;
    const prevY=prevYearStatements(companies,ui.company,y,m);
    const ratios=computeRatios(st,m,prevY),d=diagnose(st,ratios);
    const val=valuation(st,m,ctx.valParams);
    const comp=ui.company==='__all__'?'Grupo (todas las sociedades)':(companies.find(c=>c.id===ui.company)||{}).name||'';
    const pcv=(x,den)=>den?pct(x/den*100,1):'—';
    const years=prevY?[y,y-1]:[y];const pb=prevY?prevY.b:null,pp=prevY?prevY.p:null;
    const Rb=(label,k,cls)=>({label,cur:b[k],prev:pb?pb[k]:null,cls});
    const Rp=(label,f,cls)=>({label,cur:f(p),prev:pp?f(pp):null,cls});
    const Sec=({no,title,children})=><div className="r-sec"><div className="sh"><span className="no">{no}</span><h3>{title}</h3></div>{children}</div>;
    return <>
      <div className="controls"><button className="btn" disabled={busy} onClick={()=>makePdf(repRef,setBusy)}><Icon k="informe"/><span>{busy?'Generando PDF…':'Descargar PDF'}</span></button></div>
      <div className="report" ref={repRef}>
        <div className="r-cover"><div className="ey">Informe de análisis y diagnóstico</div><h2>Análisis económico-financiero</h2>
          <div className="sub">{comp} · {MESES[m-1]} {y}</div>
          <div className="meta"><div><b>Sociedad</b>{comp}</div><div><b>Periodo</b>{MESES[m-1]} {y}</div><div><b>Elaborado por</b>Antonio Guillén Peche</div><div><b>Fecha</b>{new Date().toLocaleDateString('es-ES')}</div></div></div>
        <Sec no="1" title="Resumen ejecutivo">
          <div className="hero"><Gauge score={d.score} level={d.level}/><div style={{flex:1,minWidth:240}}><span className={'pill '+d.level} style={{fontSize:12}}>{d.label}</span>
            <p style={{fontSize:16,lineHeight:1.45,margin:'10px 0 0',maxWidth:'48ch',fontWeight:600}}>{narrative(st,d,ratios,prevY)}</p></div></div>
          <div className="grid kpis" style={{marginTop:16}}>
            <div className="kpi"><div className="k-l">Ventas</div><div className="k-v">{eur0(p.ventas)}</div></div>
            <div className="kpi"><div className="k-l">EBITDA</div><div className="k-v" style={{color:p.ebitda>=0?'var(--good)':'var(--bad)'}}>{eur0(p.ebitda)}</div></div>
            <div className="kpi"><div className="k-l">Resultado</div><div className="k-v" style={{color:p.neto>=0?'var(--good)':'var(--bad)'}}>{eur0(p.neto)}</div></div>
            <div className="kpi"><div className="k-l">Tesorería</div><div className="k-v" style={{color:b.disponible>=0?'var(--good)':'var(--bad)'}}>{eur0(b.disponible)}</div></div>
          </div></Sec>
        <Sec no="2" title="Situación patrimonial">
          <StmtTable headLabel="Activo" years={years} rows={[Rb('Activo no corriente','anc','total'),Rb('Existencias','existencias','sub'),Rb('Realizable','realizable','sub'),Rb('Disponible','disponible','sub'),Rb('TOTAL ACTIVO','activo','total')]}/>
          <div style={{height:12}}/>
          <StmtTable headLabel="Patrimonio neto y pasivo" years={years} rows={[Rb('Patrimonio neto','pn','total'),Rb('Pasivo no corriente','pnc','total'),Rb('Pasivo corriente','pc','total'),Rb('TOTAL PN + PASIVO','pasivoTotalPN','total')]}/></Sec>
        <Sec no="3" title="Cuenta de resultados">
          <StmtTable headLabel="Concepto" years={years} rows={[Rp('Ventas',x=>x.ventas,'total'),Rp('Aprovisionamientos',x=>-x.aprovis,'sub'),Rp('Gastos de personal',x=>-x.personal,'sub'),Rp('Otros gastos de explotación',x=>-x.otrosGastos,'sub'),Rp('Resultado de explotación (EBIT)',x=>x.ebit,'total'),Rp('Resultado del ejercicio',x=>x.neto,'total'),Rp('EBITDA',x=>x.ebitda,'total')]}/></Sec>
        <Sec no="4" title="Análisis de ratios">
          <div className="controls"><span className="pill good">{ratios.filter(r=>r.level==='good').length} favorables</span><span className="pill warn">{ratios.filter(r=>r.level==='warn').length} a vigilar</span><span className="pill bad">{ratios.filter(r=>r.level==='bad').length} críticos</span></div>
          {[...new Set(ratios.map(r=>r.group))].map(g=><div key={g}><div className="grp-h">{g}</div>
            <div className="tbl-wrap"><table className="tbl"><tbody>{ratios.filter(r=>r.group===g).map((r,i)=><tr key={i}><td>{r.name}</td><td>{fmtRatio(r)}</td><td><span className={'pill '+r.level}>{r.level==='good'?'Favorable':r.level==='warn'?'Vigilar':r.level==='bad'?'Crítico':'—'}</span></td></tr>)}</tbody></table></div></div>)}</Sec>
        <Sec no="5" title="Diagnóstico y alertas">
          <HBars max={100} items={d.pil.map(x=>({label:x.k,value:Math.round(x.s),color:x.s>=70?'var(--good)':x.s>=45?'var(--warn)':'var(--bad)'}))}/>
          {d.alerts.length>0 && <div style={{marginTop:14}}>{d.alerts.map((a,i)=><div className="alert" key={i}><span className="dot bad"/><div><b>{a.name}: {fmtRatio(a)}</b><div className="muted" style={{fontSize:12.5,marginTop:2}}>{a.comment}</div></div></div>)}</div>}</Sec>
        <Sec no="6" title="Valoración orientativa">
          {p.ebitda<0 && <div className="callout">Con EBITDA y resultado de explotación negativos, los métodos por rentabilidad (DCF y EV/EBITDA) no son significativos. La referencia por múltiplo de ventas solo se materializa con un plan de recuperación.</div>}
          <Football items={[{label:'Múltiplo s/ ventas',value:val.eqVentas},{label:'Descuento de flujos',value:val.eqDCF},{label:'EV / EBITDA',value:val.eqEbitda}]}/>
          <div className="cap">Valor del accionista por método (valor de empresa − deuda financiera neta de {eur0(val.deudaNeta)}).</div></Sec>
        <div className="r-sec" style={{color:'var(--muted)',fontSize:11.5}}>Elaborado con Panel Financiero · Antonio Guillén Peche. Las cifras proceden de los datos cargados; los ratios y valoraciones son orientativos y no constituyen asesoramiento.</div>
      </div>
    </>;};
  return <><PageHead title="Informe" sub="Análisis y diagnóstico del periodo"/>{ctx.companies.length?<PeriodControls ctx={ctx}/>:null}{guard(ctx,st,body)}</>;
}

function Datos({ctx}){
  const [meta,setMeta]=useState({name:ctx.companies[0]?'':'Mi Empresa S.L.',year:new Date().getFullYear(),month:12});
  const [manual,setManual]=useState({});
  const [review,setReview]=useState(null);
  const mfields=[['Activo no corriente','anc'],['Existencias','existencias'],['Realizable (deudores)','realizable'],['Disponible (tesorería, con signo)','disponible'],['Clientes','clientes'],['Proveedores','proveedores'],['Patrimonio neto','pn'],['Capital','capital'],['Reservas','reservas'],['Pasivo no corriente','pnc'],['Deuda financiera LP','deudaFinLP'],['Pasivo corriente','pc'],['Deuda financiera CP','deudaFinCP'],['Ventas','ventas'],['Compras (aprovisionamientos)','aprovis'],['Otros ingresos','otrosIng'],['Gastos de personal','personal'],['Otros gastos explotación','otrosGastos'],['Amortización','amort'],['Ingresos financieros','ingFin'],['Gastos financieros','gasFin'],['Otros result. financieros (con signo)','otrosFin'],['Impuesto sobre beneficios','impuesto']];
  const onSheet=async f=>{try{const acc=await parseSheet(f);if(!acc.length){alert('No he detectado cuentas. Revisa las columnas Cuenta y Debe/Haber/Saldo.');return;}ctx.savePeriod(meta,acc,null);}catch(e){alert('Error leyendo el archivo: '+e.message);}};
  const onPdf=async files=>{try{const {res,raw}=await parsePdfs(files);setReview({res,raw});setManual(m=>({...m,...res}));}catch(e){alert('No he podido leer el PDF: '+e.message);}};
  if(review){
    const labels={ventas:'Ventas / cifra de negocios',aprovis:'Compras',otrosIng:'Otros ingresos',personal:'Gastos de personal',otrosGastos:'Otros gastos explotación',amort:'Amortización',ingFin:'Ingresos financieros',gasFin:'Gastos financieros',otrosFin:'Otros result. financieros',impuesto:'Impuesto',anc:'Activo no corriente',existencias:'Existencias',realizable:'Realizable',disponible:'Disponible',clientes:'Clientes',pn:'Patrimonio neto',capital:'Capital',reservas:'Reservas',pnc:'Pasivo no corriente',deudaFinLP:'Deuda fin. LP',pc:'Pasivo corriente',proveedores:'Proveedores',deudaFinCP:'Deuda fin. CP'};
    const nFound=Object.keys(review.res).length;
    return <><PageHead title="Revisar PDF"/>
      <div className="note">{nFound?`He leído ${nFound} importes del PDF. Revísalos y corrige antes de guardar. Abajo, todas las líneas detectadas.`:'No he reconocido las etiquetas. Usa las líneas de abajo para rellenar a mano.'}</div>
      <div className="card"><h3>Importes leídos (editables)</h3><div className="grid g3">
        {Object.keys(labels).map(k=><div className="field" key={k}><label>{labels[k]}</label><input type="number" step="1000" value={manual[k]!=null?Math.round(manual[k]):''} onChange={e=>setManual({...manual,[k]:+e.target.value})}/></div>)}
      </div><button className="btn" style={{marginTop:8}} onClick={()=>{const m={...manual};m.realizable=m.realizable||m.clientes;ctx.savePeriod(meta,null,m);}}>Guardar periodo</button></div>
      <div className="card" style={{marginTop:12}}><h3>Líneas detectadas ({review.raw.length})</h3>
        {review.raw.map((r,i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'6px 0',borderTop:'.5px solid var(--line)',fontSize:12.5}}><span className="muted">{r.label||'(sin etiqueta)'}</span><b>{r.nums.map(n=>num(n,2)).join(' · ')}</b></div>)}</div>
      <div style={{marginTop:10}}><button className="btn ghost" onClick={()=>setReview(null)}>Volver</button></div>
    </>;
  }
  return <><PageHead title="Cargar datos"/>
    <div className="note">Tres formas de cargar un periodo: importar un sumas y saldos (Excel/CSV), introducir las cifras a mano, o subir el balance y la cuenta de resultados en PDF (extracción asistida).</div>
    <div className="card"><h3>1 · Datos del periodo</h3><div className="grid g3">
      <div className="field"><label>Sociedad</label><input value={meta.name} onChange={e=>setMeta({...meta,name:e.target.value})}/></div>
      <div className="field"><label>Año</label><input type="number" value={meta.year} onChange={e=>setMeta({...meta,year:+e.target.value})}/></div>
      <div className="field"><label>Mes de cierre</label><select value={meta.month} onChange={e=>setMeta({...meta,month:+e.target.value})}>{MESES.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select></div>
    </div></div>
    <label className="card" style={{display:'block',marginTop:12,cursor:'pointer'}}><h3>2 · Importar sumas y saldos</h3>
      <div className="drop">Pulsa para elegir tu sumas y saldos (.xlsx / .csv)</div>
      <input type="file" accept=".xlsx,.xls,.csv" style={{display:'none'}} onChange={e=>e.target.files[0]&&onSheet(e.target.files[0])}/></label>
    <div className="card" style={{marginTop:12}}><h3>3 · Introducir cifras a mano</h3><div className="grid g3">
      {mfields.map(([l,k])=><div className="field" key={k}><label>{l}</label><input type="number" step="1000" value={manual[k]??''} onChange={e=>setManual({...manual,[k]:+e.target.value})}/></div>)}
    </div><button className="btn" style={{marginTop:8}} onClick={()=>ctx.savePeriod(meta,null,manual)}>Guardar periodo</button></div>
    <label className="card" style={{display:'block',marginTop:12,cursor:'pointer'}}><h3>4 · Subir cuentas en PDF (modelo PGC)</h3>
      <div className="drop">Sube el balance y la cuenta de resultados (puedes elegir los dos a la vez)</div>
      <input type="file" accept=".pdf" multiple style={{display:'none'}} onChange={e=>e.target.files.length&&onPdf(e.target.files)}/></label>
    {ctx.companies.length>0 && <div className="card" style={{marginTop:12}}><h3>Periodos cargados</h3>
      {ctx.companies.flatMap(c=>(c.periods||[]).map((p,i)=><div key={c.id+i} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 0',borderTop:'.5px solid var(--line)'}}>
        <div><b>{c.name}</b> · {MESES[p.month-1]} {p.year} · {p.accounts?p.accounts.length+' cuentas':'manual'}</div>
        <button className="btn ghost sm" onClick={()=>ctx.deletePeriod(c.id,p.year,p.month)}>Borrar</button></div>))}</div>}
    <div style={{marginTop:14}}><button className="btn ghost" onClick={()=>ctx.loadExample()}>Cargar empresa de ejemplo</button></div>
  </>;
}
function Documentos({ctx}){
  const st=useStatements(ctx);
  return <><PageHead title="Documentos" sub="Exporta el análisis del periodo"/>
    {ctx.companies.length?<PeriodControls ctx={ctx}/>:<Empty ctx={ctx}/>}
    {ctx.companies.length>0 && <><div className="note">El informe completo está en la sección Informe, y desde ahí se descarga en PDF.</div>
    <div className="controls"><button className="btn" onClick={()=>ctx.setUi({...ctx.ui,view:'informe'})}><Icon k="informe"/><span>Ver informe</span></button></div></>}
  </>;
}

/* ------------------------------- App ------------------------------------ */
const NAV=[
  ['Resumen',[['dashboard','Cifras','dashboard'],['grupo','Cifras grupo','grupo'],['informe','Informe','informe']]],
  ['Análisis',[['ratios','Ratios y magnitudes','ratios'],['diagnostico','Diagnóstico','diagnostico']]],
  ['Estados financieros',[['balance','Balance de situación','balance'],['pyg','Cuenta de resultados','pyg'],['fmnof','Masas y FM · NOF','fmnof'],['cashflow','Cash flow','cashflow']]],
  ['Tesorería',[['tesoreria','Posición','tesoreria'],['prevision','Previsión 13 semanas','prevision']]],
  ['Valoración',[['valoracion','Valoración de empresa','valoracion']]],
  ['Datos',[['datos','Cargar datos','datos'],['documentos','Documentos','documentos']]],
];
const TABS=[['dashboard','Cifras','dashboard'],['ratios','Ratios','ratios'],['diagnostico','Diagnóstico','diagnostico'],['informe','Informe','informe'],['__more__','Más','more']];
const MORE_IDS=['grupo','balance','pyg','fmnof','cashflow','tesoreria','prevision','valoracion','datos','documentos'];
const DEFAULT_VAL={wacc:12,g:2,gt:1.5,tax:25,n:5,capex:0,dnof:0,mEbitda:6,mVentas:1,mPer:10};

function load(){try{const r=localStorage.getItem('pf-react');if(r)return JSON.parse(r);}catch(e){}return null;}

export default function App(){
  const saved=load()||{};
  const [companies,setCompanies]=useState(saved.companies||[]);
  const [ui,setUi]=useState(saved.ui||{company:'__all__',year:null,month:null,theme:'auto',view:'dashboard'});
  const [valParams,setValParams]=useState(saved.valParams||DEFAULT_VAL);
  const [forecasts,setForecasts]=useState(saved.forecasts||{});
  const [sheet,setSheet]=useState(false);

  useEffect(()=>{localStorage.setItem('pf-react',JSON.stringify({companies,ui,valParams,forecasts}));},[companies,ui,valParams,forecasts]);
  useEffect(()=>{document.documentElement.setAttribute('data-theme',ui.theme||'auto');},[ui.theme]);
  // normalizar periodo seleccionado
  useEffect(()=>{
    const periods=availablePeriods(companies,ui.company);
    if(!periods.length)return;
    const years=[...new Set(periods.map(p=>p[0]))];
    let y=ui.year, m=ui.month, changed=false;
    if(!years.includes(y)){y=years[years.length-1];changed=true;}
    const months=periods.filter(p=>p[0]==y).map(p=>p[1]);
    if(!months.includes(m)){m=months[months.length-1];changed=true;}
    if(changed)setUi(u=>({...u,year:y,month:m}));
  },[companies,ui.company,ui.year,ui.month]);

  const go=v=>{setSheet(false);setUi(u=>({...u,view:v}));window.scrollTo(0,0);};
  const cycleTheme=()=>{const order=['auto','blanco','claro','noche'];const i=order.indexOf(ui.theme||'auto');setUi({...ui,theme:order[(i+1)%order.length]});};
  const loadExample=()=>{setCompanies(exampleCompanies());setUi(u=>({...u,company:'ejemplo',year:2024,month:12,view:'dashboard'}));};
  const savePeriod=(meta,accounts,manual)=>{
    if(!meta.name){alert('Pon un nombre de sociedad.');return;}
    setCompanies(cs=>{
      let list=cs.map(c=>({...c,periods:[...(c.periods||[])]}));
      let c=list.find(x=>x.name.toLowerCase()===meta.name.toLowerCase());
      if(!c){c={id:'c'+Date.now()+Math.floor(Math.random()*999),name:meta.name,periods:[]};list.push(c);}
      const old=c.periods.find(p=>p.year==meta.year&&p.month==meta.month);
      let man=manual;
      if(man&&old&&old.manual){const merged={...old.manual};for(const k in man){if(man[k]!==0&&man[k]!=null)merged[k]=man[k];}man=merged;}
      c.periods=c.periods.filter(p=>!(p.year==meta.year&&p.month==meta.month));
      c.periods.push({year:meta.year,month:meta.month,accounts:accounts||null,manual:man||null});
      return list;
    });
    setUi(u=>({...u,company:'__all__',year:meta.year,month:meta.month,view:'dashboard'}));
    setTimeout(()=>alert('Periodo guardado: '+meta.name+' · '+MESES[meta.month-1]+' '+meta.year),50);
  };
  const deletePeriod=(cid,y,m)=>setCompanies(cs=>cs.map(c=>c.id!==cid?c:{...c,periods:c.periods.filter(p=>!(p.year==y&&p.month==m))}).filter(c=>c.periods.length));

  const ctx={companies,setCompanies,ui,setUi,valParams,setValParams,forecasts,setForecasts,loadExample,savePeriod,deletePeriod};

  const views={dashboard:()=><Cifras ctx={ctx} title="Cifras"/>,grupo:()=><Cifras ctx={ctx} title="Cifras grupo"/>,informe:()=><Informe ctx={ctx}/>,ratios:()=><Ratios ctx={ctx}/>,diagnostico:()=><Diagnostico ctx={ctx}/>,balance:()=><Balance ctx={ctx}/>,pyg:()=><PyG ctx={ctx}/>,fmnof:()=><FmNof ctx={ctx}/>,cashflow:()=><Cashflow ctx={ctx}/>,tesoreria:()=><Tesoreria ctx={ctx}/>,prevision:()=><Prevision ctx={ctx}/>,valoracion:()=><Valoracion ctx={ctx}/>,datos:()=><Datos ctx={ctx}/>,documentos:()=><Documentos ctx={ctx}/>};
  const View=views[ui.view]||views.dashboard;

  return <div className="app">
    <aside className="side"><div className="brand"><span className="mark"><Mark/></span><div className="wm"><b>Panel</b> <span>Financiero</span></div></div>
      <nav className="nav">{NAV.map(([g,items])=><div className="navgroup" key={g}><h4>{g}</h4>
        {items.map(([id,label,ic])=><a key={id} className={ui.view===id?'active':''} onClick={()=>go(id)}><Icon k={ic}/><span>{label}</span></a>)}</div>)}</nav></aside>
    <main className="main">
      <div className="topbar"><div className="brand-mini"><span style={{width:24,height:24,display:'inline-block'}}><Mark/></span><div className="hi"><b>Panel</b> <span>Financiero</span></div></div>
        <div className="tools">
          <button className="iconbtn" onClick={cycleTheme} aria-label="Aspecto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z" strokeLinejoin="round"/></svg></button>
          <button className="iconbtn" onClick={()=>go('datos')} aria-label="Cargar datos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 16V4m0 0 4 4m-4-4-4 4M4 20h16" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
        </div></div>
      <div className="wrap"><View/></div>
    </main>
    <nav className="tabbar">{TABS.map(([id,label,ic])=>{const isMore=id==='__more__';const active=isMore?MORE_IDS.includes(ui.view):ui.view===id;
      return <button key={id} className={'tab'+(active?' active':'')} onClick={()=>isMore?setSheet(true):go(id)}><Icon k={ic}/><span>{label}</span></button>;})}</nav>
    <div className={'sheet-scrim'+(sheet?' show':'')} onClick={()=>setSheet(false)}/>
    <div className={'sheet'+(sheet?' show':'')}><div className="grab"/>
      {NAV.filter(([g,items])=>items.some(([id])=>MORE_IDS.includes(id))).map(([g,items])=><div key={g}><h4>{g}</h4>
        {items.filter(([id])=>MORE_IDS.includes(id)).map(([id,label,ic])=><div className="item" key={id} onClick={()=>go(id)}><Icon k={ic}/><span>{label}</span></div>)}</div>)}</div>
  </div>;
}
