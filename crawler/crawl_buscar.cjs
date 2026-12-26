const https=require('https'); const fs=require('fs');
const cred='54bd01cb.7c9a4e2b.1798263610.f787c4f5ab060a98cb1e415452a1804033cb10af9f65f0eaba2cc7c103f503b0';
const UA='Dalvik/2.1.0 (Linux; U; Android 13; M2101K6G Build/TKQ1.221114.001)';
const STATE='api_out/vod_buscar_state.json', ITEMS='api_out/vod_buscar_items.jsonl';
function get(p){return new Promise(res=>{const r=https.request({host:'playlatam.site',path:p,method:'GET',agent:false,headers:{'User-Agent':UA,'X-Cred':cred,'X-Aparato':'7c9a4e2b','X-Pantalla':'tele','X-App-Version':'188'}},resp=>{const k=[];resp.on('data',x=>k.push(x));resp.on('end',()=>res({s:resp.statusCode,b:Buffer.concat(k).toString()}));});r.on('error',e=>res({err:e.message}));r.setTimeout(30000,()=>r.destroy(new Error('timeout')));r.end();});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let interval=900, lastReq=0, got429=0;
async function paced(){const w=Math.max(0,interval-(Date.now()-lastReq)); if(w>0) await sleep(w); lastReq=Date.now();}
async function fetchPage(q,desde){
  for(let a=0;a<8;a++){
    await paced();
    const r=await get('/vod/buscar?q='+encodeURIComponent(q)+(desde?'&desde='+desde:''));
    if(r.s===429){ got429++; interval=Math.min(3500, Math.round(interval*1.25)); console.log('  429 -> intervalo', interval, 'espero', 12+a*6, 's'); await sleep(12000+a*6000); continue; }
    let j=null; try{ j=JSON.parse(r.b); }catch(e){}
    if(!j || !j.ok || (j.items && j.items.length===0 && r.s===200 && j.total>0 && Number(desde)<j.total)){ console.log('  respuesta degradada/err', r.s, r.err||'', (r.b||'').slice(0,80)); await sleep(3000+a*2000); continue; }
    if(a>=2) interval=Math.max(700, Math.round(interval*0.95));
    return j;
  }
  return null;
}
(async()=>{
  const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE,'utf8')) : {queries:{}};
  const known = new Set();
  if(fs.existsSync(ITEMS)) for(const ln of fs.readFileSync(ITEMS,'utf8').split('\n')) { if(!ln) continue; const id=ln.slice(0, ln.indexOf('\t')); if(id) known.add(id); }
  console.log('conocidos', known.size);
  let cola = process.argv.slice(2);
  if(!cola.length) cola=['de','la','el','en','es','ar','er','ra','an','on','do','os','as','re','se','te','ca','co','ta','to','na','no','ma','me','pa','po','sa','so','da','le','lo','li','al','or','un','ia','ie','io','ue','ua','mi','cu','su','ri','ro','fe','fi','fu','ga','go','gu','ha','he','hi','ho','hu','ja','je','jo','ju','ka','ki','ko','lu','mu','ne','ni','nu','oc','ol','om','pl','qu','tr','tu','ul','us','ut','va','ve','vi','vo','yo','za','zo','ch','cl','cr','dr','fl','fr','gl','gr','bl','br'];
  let added=0, pages=0;
  for(const q of cola){
    let st = state.queries[q] || {desde:'', total:null, done:false};
    if(st.done) continue;
    let vacios=0, reqq=0;
    while(!st.done){
      const j=await fetchPage(q, st.desde);
      if(!j){ console.log('  sin respuesta para', q, '-> dejo pendiente'); break; }
      st.total=j.total; pages++; reqq++;
      let nuevos=0; const arr=j.items||[];
      for(const it of arr){ if(!known.has(it.id)){ known.add(it.id); nuevos++; added++; const o={id:it.id, nombre:it.nombre, tipo:it.tipo||null, anio:it.anio||null, espanol:it.espanol!==undefined?it.espanol:null, temporada:it.temporada||null, cartel:it.cartel||null}; fs.appendFileSync(ITEMS, it.id+'\t'+JSON.stringify(o)+'\n'); } }
      vacios = nuevos===0 ? vacios+1 : 0;
      const next = j.siguiente!==undefined && j.siguiente!==null && j.siguiente!=='' ? String(j.siguiente) : '';
      const fin = !next || arr.length===0 || (st.total && Number(st.desde)+arr.length>=st.total);
      if(fin){ st.done=true; st.desde=''; }
      else { st.desde=next; if(reqq>=8 && vacios>=8){ st.done=true; st.parada_temprana=true; } }
      state.queries[q]=st;
      if(pages%10===0){ fs.writeFileSync(STATE, JSON.stringify(state)); console.log('  ...', pages, 'pag | q='+q, 'desde', st.desde, 'total', st.total, '| uniq', known.size, '| nuevos', nuevos, '| int', interval+'ms'); }
    }
    fs.writeFileSync(STATE, JSON.stringify(state));
    console.log('Q', q, 'total', st.total, '->', st.done?(st.parada_temprana?'parada temprana':'completa'):'PENDIENTE', '| uniq', known.size, '| +'+added, '| 429:', got429);
  }
  // fusion final con los datos de categoria + buscar
  const map=new Map();
  const add=(o,src)=>{ let e=map.get(o.id); if(!e){ e={...o, fuentes:[]}; map.set(o.id,e); } if(!e.fuentes.includes(src)) e.fuentes.push(src); for(const k of ['anio','temporada','espanol','cartel','tipo']) if((e[k]===null||e[k]===undefined) && o[k]!==null && o[k]!==undefined) e[k]=o[k]; return e; };
  if(fs.existsSync('api_out/catalogo_vod.json')){ try{ for(const it of JSON.parse(fs.readFileSync('api_out/catalogo_vod.json','utf8')).items) add(it,'categoria'); }catch(e){} }
  for(const ln of fs.readFileSync(ITEMS,'utf8').split('\n')){ if(!ln) continue; const o=JSON.parse(ln.slice(ln.indexOf('\t')+1)); add(o,'buscar'); }
  const all=[...map.values()];
  const byTipo={}; for(const x of all) byTipo[x.tipo||'?']=(byTipo[x.tipo||'?']||0)+1;
  fs.writeFileSync('api_out/catalogo_vod_full.json', JSON.stringify({generado:new Date().toISOString(), total:all.length, byTipo, items:all}));
  console.log('CATALOGO FINAL', all.length, byTipo, 'paginas', pages, '429', got429);
})();
