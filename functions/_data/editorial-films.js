// Repository-managed editorial additions. These are not written to Apps Script.
const FILMS=[
  {
    "id": "editorial-posse-1975",
    "title": "Los justicieros del Oeste",
    "year": "1975",
    "original": "Posse",
    "director": "Kirk Douglas",
    "genre": "Western, Drama, Acción",
    "duration": 92,
    "synopsis": "Un agente de la ley, decidido a impulsar su carrera política, persigue al ladrón de trenes Jack Strawhorn. La captura pone en cuestión la verdadera naturaleza de quienes dicen defender la justicia.",
    "poster": "https://image.tmdb.org/t/p/w342/aKjj1Labzuj10SrKQ1ADxsRY8Xs.jpg",
    "url": "https://www.youtube.com/watch?v=NkMnfAf7l-8",
    "rightsSource": "https://filmotecaclasica.com/pelicula/posse-1975/",
    "castNames": [
      "Kirk Douglas",
      "Bruce Dern",
      "Bo Hopkins",
      "James Stacy",
      "Luke Askew",
      "David Canary",
      "Alfonso Arau"
    ],
    "provider": "youtube",
    "license": "",
    "featured": false,
    "channel": false,
    "order": 0,
    "playerCover": true,
    "published": true
  },
  {
    "id": "editorial-gallito-ciego-2001",
    "title": "Gallito ciego",
    "year": "2001",
    "director": "Santiago Carlos Oves",
    "genre": "Crimen, Drama, Suspenso, Cine argentino",
    "duration": 89,
    "synopsis": "Facundo acaba de terminar la secundaria y necesita trabajar. Una oferta de empleo aparentemente respetable lo introduce en un mundo de engaños y delitos del que tendrá que encontrar una salida.",
    "poster": "https://m.media-amazon.com/images/M/MV5BZThkZjZlNzUtYzNkMS00YmRlLWFlNTYtZWFjMWFlNjRjOWZhXkEyXkFqcGc%40._V1_.jpg",
    "url": "https://www.youtube.com/watch?v=A3q7nlNE9_U",
    "rightsSource": "https://cinenacional.com/pelicula/gallito-ciego",
    "castNames": [
      "Gustavo Garzón",
      "Rodrigo de la Serna",
      "Aída Luz",
      "Érica Rivas",
      "Héctor Bidonde",
      "Alicia Zanca",
      "Marcos Zucker",
      "Martín Adjemián"
    ],
    "provider": "youtube",
    "license": "",
    "featured": false,
    "channel": false,
    "order": 0,
    "playerCover": true,
    "published": true
  }
];
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function mergeEditorialFilms(movies){
 const result=[...movies];
 const actors=new Map();
 for(const m of movies)for(const a of m.cast||[]){const k=fold(a.name);if(!k)continue;if(!actors.has(k))actors.set(k,new Map());actors.get(k).set(String(a.id),a)}
 for(const film of FILMS){
  if(result.some(m=>m.id===film.id||m.url===film.url||([String(film.year),film.id==='editorial-gallito-ciego-2001'?'2000':String(film.year)].includes(String(m.year))&&[film.title,film.original].filter(Boolean).some(t=>fold(t)===fold(m.title)))))continue;
  const {castNames,...row}=film;
  const cast=castNames.map(n=>actors.get(fold(n))).filter(m=>m?.size===1).map(m=>[...m.values()][0]);
  result.push({...row,cast});
 }
 return result.map(m=>m.id==='editorial-gallito-ciego-2001'||m.url==='https://www.youtube.com/watch?v=A3q7nlNE9_U'?{...m,poster:"https://m.media-amazon.com/images/M/MV5BZThkZjZlNzUtYzNkMS00YmRlLWFlNTYtZWFjMWFlNjRjOWZhXkEyXkFqcGc%40._V1_.jpg",posterFallbacks:["https://i.ytimg.com/vi/A3q7nlNE9_U/hqdefault.jpg"]}:m);
}
