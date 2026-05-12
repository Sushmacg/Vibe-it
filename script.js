'use strict';

// ── DATA ──────────────────────────────────────────────────
const SONGS = [
  { id:0, title:'Taught Her How To Leave', artist:'Bill Douglas', album:'Solitudes', cover:'album_taught_her.png', src:'https://res.cloudinary.com/duyre9nzx/video/upload/v1778163960/Taught_Her_How_To_Leave_-_Bill_Douglas_a9bvjw.mp3', liked:false },
  { id:1, title:'Tiny Shell', artist:'Blue Deer & Nyles Lannon', album:'Ocean Whispers', cover:'album_tiny_shell.png', src:'https://res.cloudinary.com/duyre9nzx/video/upload/v1778163927/Tiny_Shell_-_Blue_Deer_Nyles_Lannon_ifdexz.mp3', liked:false },
  { id:2, title:'The Fog', artist:'Trey Xavier & Rod Kim', album:'Mist & Silence', cover:'album_the_fog.png', src:'https://res.cloudinary.com/duyre9nzx/video/upload/v1778163922/The_Fog_-_Trey_Xavier_Rod_Kim_xioyhw.mp3', liked:false },
];

const PLAYLISTS = {
  all:     { name:'All Songs',     cover:'album_taught_her.png',     color:'#1a3a2a', ids:[0,1,2] },
  chill:   { name:'Chill Vibes',   cover:'playlist_chill_vibes.png', color:'#2a1f3a', ids:[1,0,2] },
  focus:   { name:'Focus Mode',    cover:'playlist_focus_mode.png',  color:'#0d1f2a', ids:[2,1]   },
  evening: { name:'Evening Mood',  cover:'playlist_evening_mood.png',color:'#2a1a0d', ids:[0,2]   },
};

const BROWSE_CATS = [
  { label:'Chill',    color:'#1a3a6a' }, { label:'Focus',    color:'#1a3a2a' },
  { label:'Evening',  color:'#3a1a2a' }, { label:'Acoustic', color:'#3a2a0a' },
  { label:'Ambient',  color:'#0a2a3a' }, { label:'Sleep',    color:'#1a1a3a' },
];

// ── STATE ─────────────────────────────────────────────────
let currentId    = -1;
let isPlaying    = false;
let isShuffle    = false;
let repeatMode   = 0;
let isMuted      = false;
let volume       = 0.7;
let isDragging   = false;
let isDraggingV  = false;
let currentQueue = [...SONGS];
let history      = [];
let currentPage  = 'home';
let currentPl    = 'all';
let pageHistory  = ['home'];

// ── ELEMENTS ──────────────────────────────────────────────
const audio        = document.getElementById('audioEl');
const playerThumb  = document.getElementById('playerThumb');
const thumbImg     = document.getElementById('playerThumbImg');
const playerTitle  = document.getElementById('playerTitle');
const playerArtist = document.getElementById('playerArtist');
const ppBtn        = document.getElementById('playPauseBtn');
const iconPlay     = ppBtn.querySelector('.icon-play');
const iconPause    = ppBtn.querySelector('.icon-pause');
const prevBtn      = document.getElementById('prevBtn');
const nextBtn      = document.getElementById('nextBtn');
const shuffleBtn   = document.getElementById('shuffleBtn');
const repeatBtn    = document.getElementById('repeatBtn');
const heartBtn     = document.getElementById('heartBtn');
const progBg       = document.getElementById('progressBg');
const progFill     = document.getElementById('progressFill');
const progDot      = document.getElementById('progressDot');
const curTime      = document.getElementById('currentTime');
const totTime      = document.getElementById('totalTime');
const volTrack     = document.getElementById('volTrack');
const volFill      = document.getElementById('volFill');
const muteBtn      = document.getElementById('muteBtn');
const toast        = document.getElementById('toast');
const searchInput  = document.getElementById('searchInput');
const searchPage   = document.getElementById('searchInputPage');

// ── UTILS ─────────────────────────────────────────────────
const fmt = s => isNaN(s)||s<0 ? '0:00' : `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}

function setGreeting() {
  const h = new Date().getHours();
  const g = h<5?'Good Night 🌙':h<12?'Good Morning ☀️':h<17?'Good Afternoon 🌤':h<21?'Good Evening ☽':'Good Night 🌙';
  const el = document.getElementById('heroGreeting');
  if(el) el.textContent = g;
}

// ── NAVIGATION ────────────────────────────────────────────
function showPage(page, plKey) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-' + page);
  if(target) target.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navEl = document.getElementById('nav-' + (page === 'playlist' ? 'library' : page));
  if(navEl) navEl.classList.add('active');

  document.querySelectorAll('.playlist-item').forEach(p => p.classList.remove('active-pl'));
  if(page === 'playlist' && plKey) {
    const spl = document.querySelector(`.playlist-item[data-playlist="${plKey}"]`);
    if(spl) spl.classList.add('active-pl');
  }

  currentPage = page;
  if(page === 'playlist' && plKey) { currentPl = plKey; buildPlaylistPage(plKey); }
  if(page === 'search') { const el=document.getElementById('searchInputPage'); if(el) setTimeout(()=>el.focus(),100); }

  pageHistory.push(page);
  document.getElementById('mainContent').scrollTop = 0;
}

// Sidebar nav clicks
document.querySelectorAll('.nav-item[data-page]').forEach(a => {
  a.addEventListener('click', e => { e.preventDefault(); showPage(a.dataset.page); });
});

// Sidebar playlist clicks
document.querySelectorAll('.playlist-item[data-page]').forEach(el => {
  el.addEventListener('click', () => showPage('playlist', el.dataset.playlist));
});

// See-all / hero buttons
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-page]');
  if(!btn || btn.classList.contains('nav-item') || btn.classList.contains('playlist-item')) return;
  showPage(btn.dataset.page, btn.dataset.playlist);
});

// Back button
document.getElementById('backBtn').addEventListener('click', () => {
  if(pageHistory.length > 1) { pageHistory.pop(); showPage(pageHistory[pageHistory.length-1]); }
});

// ── PLAYBACK ──────────────────────────────────────────────
function playSong(id, queue) {
  if(queue) currentQueue = queue;
  const song = SONGS.find(s => s.id === id);
  if(!song) return;

  if(currentId === id && isPlaying) { pauseAudio(); return; }
  if(currentId === id && !isPlaying) { resumeAudio(); return; }

  currentId = id;
  history.push(id);
  audio.src = song.src;
  audio.volume = isMuted ? 0 : volume;
  audio.load();

  thumbImg.src     = song.cover;
  playerTitle.textContent  = song.title;
  playerArtist.textContent = song.artist;
  heartBtn.classList.toggle('liked', song.liked);

  highlightActive();

  audio.play().then(() => setPlaying(true)).catch(() => showToast('Playback failed — check connection'));
  playerThumb.classList.add('spinning');

  // Update hero art on home
  const heroImg = document.getElementById('heroImg');
  if(heroImg) heroImg.src = song.cover;
}

function pauseAudio() { audio.pause(); setPlaying(false); playerThumb.classList.remove('spinning'); }
function resumeAudio() { audio.play().then(()=>setPlaying(true)); playerThumb.classList.add('spinning'); }

function setPlaying(v) {
  isPlaying = v;
  iconPlay.style.display  = v ? 'none' : '';
  iconPause.style.display = v ? '' : 'none';
  ppBtn.classList.toggle('playing', v);
}

function highlightActive() {
  document.querySelectorAll('.pt-row,.quick-card,.music-card,.lib-card,.sr-item').forEach(el => {
    el.classList.toggle('now-playing', parseInt(el.dataset.songId) === currentId);
    el.classList.toggle('active', parseInt(el.dataset.songId) === currentId);
  });
}

function playNext() {
  if(!currentQueue.length) return;
  let idx = currentQueue.findIndex(s => s.id === currentId);
  let next;
  if(isShuffle) { do { next = Math.floor(Math.random()*currentQueue.length); } while(next===idx && currentQueue.length>1); }
  else next = (idx+1) % currentQueue.length;
  playSong(currentQueue[next].id);
}

function playPrev() {
  if(audio.currentTime > 3) { audio.currentTime=0; return; }
  if(history.length > 1) { history.pop(); playSong(history.pop()); return; }
  const idx = currentQueue.findIndex(s=>s.id===currentId);
  playSong(currentQueue[(idx-1+currentQueue.length)%currentQueue.length].id);
}

ppBtn.addEventListener('click', () => { if(currentId===-1) playSong(0); else isPlaying?pauseAudio():resumeAudio(); });
nextBtn.addEventListener('click', playNext);
prevBtn.addEventListener('click', playPrev);

shuffleBtn.addEventListener('click', () => {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle('active', isShuffle);
  showToast(isShuffle ? '🔀 Shuffle on' : 'Shuffle off');
});

repeatBtn.addEventListener('click', () => {
  repeatMode = (repeatMode+1)%3;
  repeatBtn.classList.toggle('active', repeatMode>0);
  showToast(['Repeat off','🔁 Repeat all','🔂 Repeat one'][repeatMode]);
});

heartBtn.addEventListener('click', () => {
  if(currentId===-1) return;
  const s = SONGS.find(s=>s.id===currentId);
  s.liked = !s.liked;
  heartBtn.classList.toggle('liked', s.liked);
  showToast(s.liked ? '❤️ Saved to Liked Songs' : 'Removed from Liked Songs');
});

// ── AUDIO EVENTS ─────────────────────────────────────────
audio.addEventListener('ended', () => {
  if(repeatMode===2){audio.currentTime=0;audio.play();return;}
  const idx = currentQueue.findIndex(s=>s.id===currentId);
  if(repeatMode===1 || idx<currentQueue.length-1) { playNext(); return; }
  setPlaying(false); playerThumb.classList.remove('spinning');
});

audio.addEventListener('timeupdate', () => { if(!isDragging&&audio.duration) updateProg(); });
audio.addEventListener('loadedmetadata', () => { totTime.textContent=fmt(audio.duration); updateProg(); preloadDurations(); });

function updateProg() {
  const p = (audio.currentTime/audio.duration)*100;
  progFill.style.width = p+'%';
  progDot.style.left   = p+'%';
  curTime.textContent  = fmt(audio.currentTime);
}

// Seek
function seekAt(e) {
  const r=progBg.getBoundingClientRect();
  const p=Math.max(0,Math.min((e.clientX-r.left)/r.width,1));
  if(audio.duration) { audio.currentTime=p*audio.duration; updateProg(); }
}
progBg.addEventListener('mousedown', e=>{isDragging=true;seekAt(e);});
document.addEventListener('mousemove', e=>{if(isDragging) seekAt(e);});
document.addEventListener('mouseup', ()=>{isDragging=false;});

// Volume
audio.volume = volume;
volFill.style.width = (volume*100)+'%';
function setVol(e) {
  const r=volTrack.getBoundingClientRect();
  volume = Math.max(0,Math.min((e.clientX-r.left)/r.width,1));
  audio.volume = isMuted?0:volume;
  volFill.style.width=(volume*100)+'%';
}
volTrack.addEventListener('mousedown',e=>{isDraggingV=true;setVol(e);});
document.addEventListener('mousemove',e=>{if(isDraggingV)setVol(e);});
document.addEventListener('mouseup',()=>{isDraggingV=false;});
muteBtn.addEventListener('click',()=>{
  isMuted=!isMuted; audio.volume=isMuted?0:volume;
  muteBtn.querySelector('.icon-vol').style.display=isMuted?'none':'';
  muteBtn.querySelector('.icon-mute').style.display=isMuted?'':'none';
});

// ── SEARCH ───────────────────────────────────────────────
function doSearch(q) {
  const wrap = document.getElementById('searchResultsWrap');
  const browse = document.getElementById('browseCategories');
  if(!q.trim()) { wrap.innerHTML=''; browse.style.display=''; return; }
  browse.style.display = 'none';
  const res = SONGS.filter(s=>s.title.toLowerCase().includes(q.toLowerCase())||s.artist.toLowerCase().includes(q.toLowerCase()));
  if(!res.length) { wrap.innerHTML='<p class="no-results">No results found.</p>'; return; }
  wrap.innerHTML = `<h2 class="section-heading" style="padding:0 0 14px">Results</h2><div class="search-results-list">${
    res.map(s=>`<div class="sr-item" data-song-id="${s.id}">
      <img src="${s.cover}" alt="${s.title}"/>
      <div><div class="sr-name">${s.title}</div><div class="sr-sub">${s.artist}</div></div>
      <span class="sr-dur" id="sr-dur-${s.id}">—</span>
    </div>`).join('')
  }</div>`;
  wrap.querySelectorAll('.sr-item').forEach(el=>{
    el.addEventListener('click',()=>playSong(parseInt(el.dataset.songId),SONGS));
  });
}
searchInput.addEventListener('input', e => { if(currentPage!=='search') showPage('search'); doSearch(e.target.value); if(searchPage) searchPage.value=e.target.value; });
searchInput.addEventListener('focus', () => { if(currentPage!=='search') showPage('search'); });
if(searchPage) { searchPage.addEventListener('input', e=>doSearch(e.target.value)); }

// ── BUILD HOME ────────────────────────────────────────────
function buildHome() {
  setGreeting();

  // Quick grid
  const qg = document.getElementById('quickGrid');
  if(qg) {
    qg.innerHTML = SONGS.map(s=>`
      <div class="quick-card" data-song-id="${s.id}">
        <img src="${s.cover}" alt="${s.title}"/>
        <span>${s.title}</span>
        <div class="qc-play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
      </div>`).join('');
    qg.querySelectorAll('.quick-card').forEach(c=>c.addEventListener('click',()=>playSong(parseInt(c.dataset.songId),SONGS)));
  }

  // Playlist row
  const pr = document.getElementById('playlistRow');
  if(pr) {
    pr.innerHTML = Object.entries(PLAYLISTS).map(([k,pl])=>`
      <div class="music-card" data-playlist="${k}" data-page="playlist">
        <img src="${pl.cover}" alt="${pl.name}"/>
        <div class="mc-play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
        <div class="mc-name">${pl.name}</div>
        <div class="mc-sub">${pl.ids.length} songs</div>
      </div>`).join('');
    pr.querySelectorAll('.music-card').forEach(c=>c.addEventListener('click',()=>showPage('playlist',c.dataset.playlist)));
  }

  // Good vibes row (all songs as cards)
  const gv = document.getElementById('goodVibesRow');
  if(gv) {
    gv.innerHTML = SONGS.map(s=>`
      <div class="music-card" data-song-id="${s.id}">
        <img src="${s.cover}" alt="${s.title}"/>
        <div class="mc-play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
        <div class="mc-name">${s.title}</div>
        <div class="mc-sub">${s.artist}</div>
      </div>`).join('');
    gv.querySelectorAll('.music-card').forEach(c=>c.addEventListener('click',()=>playSong(parseInt(c.dataset.songId),SONGS)));
  }

  // Hero play btn
  const hb = document.getElementById('heroPlayBtn');
  if(hb) hb.addEventListener('click',()=>{ if(currentId===-1) playSong(0,SONGS); else isPlaying?pauseAudio():resumeAudio(); });
}

// ── BUILD LIBRARY ─────────────────────────────────────────
function buildLibrary() {
  const grid = document.getElementById('libGrid');
  if(!grid) return;
  grid.innerHTML = Object.entries(PLAYLISTS).map(([k,pl])=>`
    <div class="lib-card" data-playlist="${k}">
      <img src="${pl.cover}" alt="${pl.name}"/>
      <div class="lc-play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
      <div class="lc-name">${pl.name}</div>
      <div class="lc-sub">${pl.ids.length} songs</div>
    </div>`).join('');
  grid.querySelectorAll('.lib-card').forEach(c=>{
    c.addEventListener('click',()=>showPage('playlist',c.dataset.playlist));
  });

  // Filter chips
  document.querySelectorAll('.filter-chip').forEach(chip=>{
    chip.addEventListener('click',()=>{
      document.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active'));
      chip.classList.add('active');
    });
  });
}

// ── BUILD SEARCH BROWSE ───────────────────────────────────
function buildBrowse() {
  const bg = document.getElementById('browseGrid');
  if(!bg) return;
  bg.innerHTML = BROWSE_CATS.map(c=>`
    <div class="browse-cat" style="background:${c.color}"><span>${c.label}</span></div>`).join('');
  bg.querySelectorAll('.browse-cat').forEach((el,i)=>{
    el.addEventListener('click',()=>{ if(searchPage) { searchPage.value=BROWSE_CATS[i].label; doSearch(BROWSE_CATS[i].label); } });
  });
}

// ── BUILD PLAYLIST PAGE ───────────────────────────────────
function buildPlaylistPage(key) {
  const pl = PLAYLISTS[key];
  if(!pl) return;
  const songs = pl.ids.map(id=>SONGS.find(s=>s.id===id)).filter(Boolean);

  // Hero
  const cover = document.getElementById('phCover');
  const title = document.getElementById('phTitle');
  const meta  = document.getElementById('phMeta');
  const hero  = document.getElementById('playlistHero');
  if(cover) cover.src = pl.cover;
  if(title) title.textContent = pl.name;
  if(meta)  meta.textContent  = `${songs.length} songs`;
  if(hero)  hero.style.background = `linear-gradient(160deg,${pl.color} 0%,#121212 100%)`;

  // Play & Shuffle btns
  const phPlay = document.getElementById('phPlayBtn');
  const phShuffle = document.getElementById('phShuffleBtn');
  if(phPlay) { phPlay.onclick = ()=>playSong(songs[0].id, songs); }
  if(phShuffle) {
    phShuffle.onclick = ()=>{
      isShuffle=true; shuffleBtn.classList.add('active');
      const rand=songs[Math.floor(Math.random()*songs.length)];
      playSong(rand.id, songs);
      showToast('🔀 Shuffle on');
    };
  }

  // Track list
  const tl = document.getElementById('playlistTracks');
  if(!tl) return;
  tl.innerHTML = `
    <div class="pt-header"><span>#</span><span>Title</span><span style="text-align:right">⏱</span></div>
    ${songs.map((s,i)=>`
      <div class="pt-row${s.id===currentId?' active':''}" data-song-id="${s.id}">
        <div class="pt-num">
          ${s.id===currentId
            ? '<div class="eq-bars"><span></span><span></span><span></span></div>'
            : i+1}
        </div>
        <div class="pt-info">
          <img class="pt-img" src="${s.cover}" alt="${s.title}"/>
          <div><div class="pt-name">${s.title}</div><div class="pt-artist">${s.artist}</div></div>
        </div>
        <div class="pt-dur" id="ptdur-${s.id}">—</div>
      </div>`).join('')}`;
  tl.querySelectorAll('.pt-row').forEach(row=>{
    row.addEventListener('click',()=>playSong(parseInt(row.dataset.songId), songs));
  });
}

// ── PRELOAD DURATIONS ─────────────────────────────────────
function preloadDurations() {
  SONGS.forEach(s=>{
    const a=new Audio(); a.preload='metadata'; a.src=s.src;
    a.addEventListener('loadedmetadata',()=>{
      document.querySelectorAll(`[id$="-${s.id}"]`).forEach(el=>{ if(el) el.textContent=fmt(a.duration); });
    });
  });
}

// ── KEYBOARD ─────────────────────────────────────────────
document.addEventListener('keydown', e=>{
  if(['INPUT','TEXTAREA'].includes(e.target.tagName)) return;
  if(e.code==='Space'){e.preventDefault();ppBtn.click();}
  if(e.code==='ArrowRight') audio.currentTime=Math.min(audio.currentTime+10,audio.duration||0);
  if(e.code==='ArrowLeft')  audio.currentTime=Math.max(audio.currentTime-10,0);
  if(e.code==='ArrowUp'){volume=Math.min(volume+.1,1);audio.volume=isMuted?0:volume;volFill.style.width=(volume*100)+'%';}
  if(e.code==='ArrowDown'){volume=Math.max(volume-.1,0);audio.volume=isMuted?0:volume;volFill.style.width=(volume*100)+'%';}
  if(e.code==='KeyM') muteBtn.click();
});

// ── INIT ──────────────────────────────────────────────────
buildHome();
buildLibrary();
buildBrowse();
preloadDurations();

// ── MOOD AI AGENT ─────────────────────────────────────────
const moodFab = document.getElementById('moodFab');
const moodPanel = document.getElementById('moodPanel');
const moodClose = document.getElementById('moodClose');
const moodMessages = document.getElementById('moodMessages');
const moodInput = document.getElementById('moodInput');
const moodSend = document.getElementById('moodSend');

let isPanelOpen = false;

function togglePanel() {
  isPanelOpen = !isPanelOpen;
  moodPanel.classList.toggle('open', isPanelOpen);
  moodFab.querySelector('.fab-icon-open').style.display = isPanelOpen ? 'none' : '';
  moodFab.querySelector('.fab-icon-close').style.display = isPanelOpen ? '' : 'none';
  if (isPanelOpen) {
    if (moodMessages.children.length === 0) {
      addMessage('ai', 'Hi Sushma! How are you feeling today? Tell me your mood and I will play the perfect song for you.');
    }
    moodInput.focus();
  }
}

if (moodFab) moodFab.addEventListener('click', togglePanel);
if (moodClose) moodClose.addEventListener('click', togglePanel);

function addMessage(sender, text, song = null) {
  const msg = document.createElement('div');
  msg.className = `msg ${sender}`;
  msg.textContent = text;
  
  if (song) {
    const card = document.createElement('div');
    card.className = 'msg-song-card';
    card.innerHTML = `
      <img src="${song.cover}" alt=""/>
      <div><div class="msc-title">${song.title}</div><div class="msc-artist">${song.artist}</div></div>
    `;
    card.addEventListener('click', () => {
      playSong(song.id, SONGS);
      showToast(`Playing ${song.title}`);
    });
    msg.appendChild(card);
  }
  
  moodMessages.appendChild(msg);
  moodMessages.scrollTop = moodMessages.scrollHeight;
}

function handleMoodSubmit(moodText) {
  if (!moodText.trim()) return;
  addMessage('user', moodText);
  moodInput.value = '';
  
  // Simple AI logic
  const text = moodText.toLowerCase();
  setTimeout(() => {
    let songMatch = SONGS[0];
    let reply = "Here's a great song for that vibe.";
    
    if (text.includes('sad') || text.includes('cry') || text.includes('leave')) {
      songMatch = SONGS[0]; // Taught Her How To Leave
      reply = "I'm sorry you're feeling that way. Here's a moving track that might help you process your emotions.";
    } else if (text.includes('chill') || text.includes('relax') || text.includes('peace') || text.includes('sleepy')) {
      songMatch = SONGS[1]; // Tiny Shell
      reply = "Nice. Kick back and enjoy these relaxing chill vibes.";
    } else if (text.includes('focus') || text.includes('work') || text.includes('study') || text.includes('dark')) {
      songMatch = SONGS[2]; // The Fog
      reply = "Time to get things done. This ambient track will keep you in the zone.";
    } else if (text.includes('happy') || text.includes('good') || text.includes('great') || text.includes('energetic') || text.includes('motivated')) {
      songMatch = SONGS[1]; // Tiny Shell
      reply = "Love that energy! Let's keep the good vibes rolling.";
    } else {
      songMatch = SONGS[Math.floor(Math.random() * SONGS.length)];
      reply = "I think this track fits your vibe perfectly right now.";
    }
    
    addMessage('ai', reply, songMatch);
    
    // Auto play it
    setTimeout(() => {
      playSong(songMatch.id, SONGS);
      showToast(`Playing ${songMatch.title} for your mood`);
    }, 1500);
    
  }, 600);
}

if (moodSend) moodSend.addEventListener('click', () => handleMoodSubmit(moodInput.value));
if (moodInput) {
  moodInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleMoodSubmit(moodInput.value);
  });
}

document.querySelectorAll('.qm-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    handleMoodSubmit(`I am feeling ${chip.dataset.mood}`);
  });
});
