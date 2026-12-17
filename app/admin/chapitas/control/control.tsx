"use client";

import { useState } from "react";
import { FiCamera, FiCheck, FiX, FiSearch, FiRotateCcw } from "react-icons/fi";
import { unitNumber } from "@/lib/pet-tags";
import { TagFront } from "../[id]/imprimir/tag-face";
import { colorLabel } from "../[id]/imprimir/tag-choice";
import MascotasNav from "../mascotas-nav";
import { available, matchesCatalog, findUnits, label, type Review, type Unit } from "./inventory";
import { saveReview } from "./actions";
import Scanner from "./scanner";
import "../chapitas.css";
import "./control.css";

const status = {pending:"Sin revisar", good:"Bien", bad:"Mal", free:"Libre", reserved:"Reservada", sold:"Vendida"};
const pending = (u:Unit)=>u.quality==="pending";
const title = (u:Unit)=>"#"+unitNumber(u.number)+" · "+(u.print.name || label(u));
const stock = (u:Unit)=>available(u)?(matchesCatalog(u)?"En stock":"En stock · Solo admin"):u.sale!=="free"?status[u.sale]:u.quality==="good"?"Fuera de catálogo":"";

export default function Control({initial,batch="",demo=false}:{initial:Unit[];batch?:string;demo?:boolean}){
  const [rows,setRows]=useState(initial);
  const [lot,setLot]=useState(batch);
  const [query,setQuery]=useState("");
  const [camera,setCamera]=useState(false);
  const [selected,select]=useState("");
  const [message,tell]=useState("");
  const [busy,setBusy]=useState(false);
  const [undo,setUndo]=useState<Unit>();
  const [filter,setFilter]=useState("all");
  const scoped=rows.filter(u=>!lot || u.batch===lot);
  const remaining=scoped.filter(pending);
  const shown=scoped.filter(u=>filter==="all" || filter===u.quality || filter===u.sale || (filter==="stock" && available(u)));
  const results=query.trim()?findUnits(shown,query):shown;
  const item=selected?scoped.find(u=>u.id===selected):camera?undefined:query.trim()?results.length===1?results[0]:undefined:results.find(pending) || (filter==="all"?undefined:results[0]);
  function scan(value:string){
    const matches=findUnits(scoped,value,true);
    if(matches.length!==1){tell(matches.length?"Código repetido. Buscá por número.":"Ese QR no corresponde a las chapitas de esta selección.");return;}
    select(matches[0].id); tell("");
  }
  async function change(u:Unit, next:Review, mode:"review"|"order"|"undo"){
    if(busy) return;
    setBusy(true);
    const {quality,sale,ref}=next;
    try {
      const revision=demo?u.revision+1:await saveReview(u.id,u.revision,{quality,sale,ref});
      if(revision===null){tell("No se guardó. Recargá para ver los cambios del lote.");return;}
      const updated={...u,quality,sale,ref,revision};
      setRows(rows.map(r=>r.id===u.id?updated:r));
      setUndo(mode==="undo"?undefined:u);
      tell(title(u)+" · "+(mode==="undo"?"Cambio deshecho":mode==="order"?status[sale]:status[quality]));
      setQuery("");
      if(mode==="review"){
        const rest=remaining.filter(r=>r.id!==u.id);
        select(camera?"":filter==="all"||filter==="pending"?(rest.find(r=>r.batch===u.batch && r.number>u.number) || rest[0])?.id || "":"");
      }else select(u.id);
    }catch{tell("No pudimos guardar. Revisá la conexión y recargá.");}
    finally{setBusy(false);}
  }
  return <main className="tc">
    <MascotasNav active="control" />
    {demo && <div className="tc-demo">Demo · Sin cambios reales <button onClick={()=>{setRows(initial);select("");setQuery("");setFilter("all");setCamera(false);tell("");setUndo(undefined)}}>Reiniciar</button></div>}
    <div className="tc-head"><h1>Control de chapitas</h1>
      <select aria-label="Lote" disabled={busy} value={lot} onChange={e=>{setLot(e.target.value);select("");setQuery("");setFilter("all");setUndo(undefined);tell("")}}>
        <option value="">Todos los lotes</option>{Array.from(new Map(rows.map(u=>[u.batch,u.lot]))).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        {lot && !scoped.length && <option value={lot}>Lote seleccionado</option>}
      </select>
    </div>
    <p>{remaining.length} sin revisar de {scoped.length} · {scoped.filter(available).length} en stock</p>
    <progress value={scoped.length-remaining.length} max={scoped.length||1} aria-label="Revisadas" />
    {!scoped.length?<p>Acá aparecen las chapitas de lotes impresos que siguen sin activar. Las reabiertas vuelven cuando confirmás la reimpresión.</p>:<>
    <div className="tc-tools">
      <label><FiSearch/><input disabled={busy} type="search" placeholder="Nº, código o pedido" aria-label="Buscar chapita" title="Buscá por número, código, mascota, color o pedido" value={query} onChange={e=>{setQuery(e.target.value);setCamera(false);select("");tell("");setFilter("all")}}/></label>
      <button disabled={busy} aria-pressed={camera} onClick={()=>{setCamera(!camera);select("");setQuery("");setFilter("all");tell("")}}>{camera?<FiX/>:<FiCamera/>}{camera?"Cerrar":"Escanear"}</button>
    </div>
    {camera && <Scanner paused={!!item || busy} read={scan}/>}
    <div className="tc-message" role="status">{message || (camera?"Apuntá al QR de la chapita o la tarjeta.":"Confirmá el resultado para pasar a la siguiente.")}
      {undo && <button disabled={busy} onClick={()=>change(rows.find(r=>r.id===undo.id)!,undo,"undo")}><FiRotateCcw/> Deshacer</button>}
    </div>
    {!camera && !remaining.length && !item && !query && filter==="all" && <p>¡Revisión completa! Elegí una chapita de la lista para cambiarla o reservarla.</p>}
    {item && <section className="tc-card">
      <div className="tc-unit"><TagFront id="control" diameter={30} character={item.character} color={item.color} name={item.print.name} custom={item.print.art} front={item.print.front} design={item.titled?"titled":"brand"} frontVersion={item.version}/>
        <div><small>{item.lot} · {item.code}</small><h2>{title(item)}</h2>
        <p>{item.print.name && label(item)+" · "}{colorLabel(item.color)}</p>
        <strong>{[status[item.quality],stock(item),item.ref].filter(Boolean).join(" · ")}</strong></div>
      </div>
      <div className="tc-actions">{(["good","bad"] as const).map(q=><button disabled={busy} className={q} key={q} onClick={()=>change(item,{...item,quality:q},"review")}>{q==="good"?<FiCheck/>:<FiX/>}{status[q]}</button>)}</div>
      <details key={item.id+":"+item.revision}><summary>{item.sale==="free"?"Reservar o asignar a pedido":"Editar pedido o liberar"}</summary>
        <form onSubmit={e=>{e.preventDefault();const sale=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value as Review["sale"];void change(item,{...item,sale,ref:sale==="free"?"":String(new FormData(e.currentTarget).get("ref")).trim()},"order")}}>
          <input name="ref" maxLength={60} defaultValue={item.ref} placeholder="Pedido o referencia (opcional)" aria-label="Pedido o referencia"/>
          <div>{(["reserved","sold","free"] as const).map(s=>s==="free" && item.sale==="free"?null:<button disabled={busy} value={s} key={s}>{s==="free"?"Liberar":s==="sold"?"Vendida":"Reservar"}</button>)}</div>
        </form>
      </details>
      {camera && <button disabled={busy} onClick={()=>{select("");tell("")}}>Escanear otra</button>}
    </section>}
    {!camera && <section className="tc-list"><div className="tc-head"><h2>Chapitas ({results.length})</h2>
      <select disabled={busy} aria-label="Filtrar por estado" value={filter} onChange={e=>{setFilter(e.target.value);setQuery("");select("")}}>
        {Object.entries({all:"Todas",pending:"Sin revisar",good:"Bien",bad:"Mal",stock:"En stock",reserved:"Reservadas",sold:"Vendidas"}).map(([v,l])=><option key={v} value={v}>{l}</option>)}
      </select></div>
      {!results.length && <p>No hay coincidencias.</p>}
      {results.map(u=><button disabled={busy} key={u.id} aria-pressed={item?.id===u.id} onClick={()=>{select(u.id);tell("");window.scrollTo({top:0,behavior:"smooth"})}}>
        <span>{title(u)}<small>{u.lot} · {colorLabel(u.color)} {u.ref}</small></span><span>{status[u.quality]}<small>{stock(u)}</small></span>
      </button>)}
    </section>}
    </>}
  </main>;
}
