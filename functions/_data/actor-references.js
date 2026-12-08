// Documentary portraits. Existing TMDB and manual photographs always take priority.
const REFERENCES = [
 {id:543796,name:'Alberto Tavazzi',url:'https://upload.wikimedia.org/wikipedia/commons/9/9d/Roma_citt%C3%A0_aperta_%281945%29_Alberto_Tavazzi_%28cropped%29.png'},
 {id:1230785,name:'Arlene McQuade',url:'https://upload.wikimedia.org/wikipedia/commons/a/ab/Arlene_McQuade.jpg'},
 {name:'Albert Cavens',url:'https://upload.wikimedia.org/wikipedia/commons/f/f4/Albert_Cavens_in_Cyrano_de_Bergerac_%281950%29.jpg'},
 {name:'Al Eben',url:'https://upload.wikimedia.org/wikipedia/commons/e/ef/Al_Eben.jpg'}
];
const nameKey=s=>String(s||'').normalize('NFC').trim().toLowerCase();
export function applyReferencePhotos(movies){
 if(!Array.isArray(movies))return movies;
 const occupied=new Set(),names=new Map();
 for(const m of movies)for(const a of Array.isArray(m?.cast)?m.cast:[]){
  const id=Number(a?.id);if(!Number.isSafeInteger(id)||id<=0)continue;
  if(a.photo||a.manualPhoto)occupied.add(id);
  const key=nameKey(a.name);if(!names.has(key))names.set(key,new Set());names.get(key).add(id);
 }
 const lookup=new Map();
 for(const r of REFERENCES){
  const ids=names.get(nameKey(r.name));
  if(!ids||ids.size!==1)continue;
  const id=[...ids][0];
  if((r.id&&r.id!==id)||occupied.has(id))continue;
  lookup.set(id,r.url);
 }
 return movies.map(m=>Array.isArray(m?.cast)?{...m,cast:m.cast.map(a=>lookup.has(Number(a?.id))?{...a,referencePhoto:lookup.get(Number(a.id))}:a)}:m);
}
