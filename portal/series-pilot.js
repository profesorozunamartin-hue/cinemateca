'use strict';
// Pilot: one official playlist imports the whole series without individual video uploads.
// Add another verified series record here to reuse this approach.
const series = Object.freeze({
  slug: 'el-puntero',
  title: 'El puntero',
  year: 2011,
  genre: 'Drama político',
  publisher: 'eltrece',
  expectedEpisodes: 39,
  playlistId: 'PL-4I35YERBxJyxPiusQ-cyhJiJtCRQY6w',
  source: 'https://hiox.com.ar/tv/ver/el-puntero/',
  synopsis: 'Un dirigente barrial se mueve entre las necesidades de sus vecinos, las disputas por el poder y sus propios conflictos. Con Julio Chávez y Rodrigo de la Serna.'
});
const byId = id => document.getElementById(id);
byId('seriesTitle').textContent = series.title;
byId('seriesMeta').textContent = [series.year, series.genre, series.publisher].join(' · ');
byId('seriesSummary').textContent = series.synopsis;
byId('episodeCount').textContent = series.expectedEpisodes + ' capítulos catalogados · 1 temporada';
byId('officialPlaylist').href = 'https://www.youtube.com/playlist?list=' + encodeURIComponent(series.playlistId);
byId('discoverySource').href = series.source;
byId('playSeries').addEventListener('click', () => {
  if (!/^[A-Za-z0-9_-]+$/.test(series.playlistId)) {
    byId('seriesStatus').textContent = 'Lista de reproducción inválida.';
    return;
  }
  const frame = document.createElement('iframe');
  const url = new URL('https://www.youtube.com/embed/videoseries');
  url.searchParams.set('list', series.playlistId);
  url.searchParams.set('autoplay', '1');
  url.searchParams.set('playsinline', '1');
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');
  frame.src = url.href;
  frame.title = series.title + ' — lista oficial de episodios';
  frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  byId('seriesScreen').replaceChildren(frame);
  byId('seriesStatus').textContent = 'Elegí el capítulo desde el menú de la lista. Si el video no permite reproducción integrada, consultá la lista oficial.';
}, {once:true});
