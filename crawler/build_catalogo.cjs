const fs=require('fs'); const path=require('path');
const ROOT=path.join(__dirname,'..');
const OUT=path.join(ROOT,'docs','datos'); fs.mkdirSync(OUT,{recursive:true});
const cats={peliculas:[],series:[],anime:[],infantil:[]};
const map=new Map();
function add(o, cat){ if(!o||!o.id) return; let e=map.get(o.id); if(!e){ e={id:o.id, nombre:o.nombre||'', tipo:o.tipo||null, anio:o.anio||null, cartel:o.cartel||('https://playlatam.site/vod/cartel/'+o.id+'.jpg'), categorias:[]}; if(o.espanol!==undefined) e.espanol=o.espanol; if(o.temporada) e.temporada=o.temporada; map.set(o.id,e); } else { if(!e.tipo&&o.tipo) e.tipo=o.tipo; if(!e.anio&&o.anio) e.anio=o.anio; if(!e.nombre&&o.nombre) e.nombre=o.nombre; } if(cat && !e.categorias.includes(cat)) e.categorias.push(cat); }
for(const sec of ['peliculas','series','anime','infantil']){
  try{ const j=JSON.parse(fs.readFileSync(path.join(ROOT,'api_out','sec_'+sec+'.bin'),'utf8')); for(const f of (j.filas||[])){ if(!cats[sec].includes(f.titulo)) cats[sec].push(f.titulo); for(const it of (f.items||[])) add(it, sec+' · '+f.titulo); } }catch(e){}
}
const D=path.join(ROOT,'api_out','vod_cats');
if(fs.existsSync(D)) for(const fn of fs.readdirSync(D).filter(x=>x.endsWith('.json'))){ try{ const st=JSON.parse(fs.readFileSync(path.join(D,fn),'utf8')); if(!cats[st.seccion]) continue; if(!cats[st.seccion].includes(st.titulo)) cats[st.seccion].push(st.titulo); for(const it of (st.items||[])) add(it, st.seccion+' · '+st.titulo); }catch(e){} }
const J=path.join(ROOT,'api_out','vod_buscar_items.jsonl');
if(fs.existsSync(J)) for(const ln of fs.readFileSync(J,'utf8').split('\n')){ if(!ln) continue; const i=ln.indexOf('\t'); if(i<0) continue; try{ add(JSON.parse(ln.slice(i+1)), null); }catch(e){} }
const items=[...map.values()];
const byTipo={}; for(const x of items) byTipo[x.tipo||'?']=(byTipo[x.tipo||'?']||0)+1;
fs.writeFileSync(path.join(OUT,'catalogo_vod.json'), JSON.stringify({generado:new Date().toISOString(), total:items.length, byTipo, items}));
fs.writeFileSync(path.join(OUT,'categorias.json'), JSON.stringify(cats));
console.log('catalogo', items.length, byTipo);

