import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://dchmgbhywyvprnhcjuma.supabase.co',
  'sb_publishable_Z7IAXc3Mcot4omAC6Al5EQ_7FR2vk99'
);
const categories = ['Accommodation','Food','Transport','Healthcare','Shopping','Jobs','Services','Places'];
const icons = {Accommodation:'house',Food:'food',Transport:'car',Healthcare:'health',Shopping:'store',Jobs:'briefcase',Services:'tools',Places:'landmark'};
let places = [];
let activeCategory = '';
let activeNeighbourhood = '';
let activeQuery = '';

const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = name => `<svg class="ui-icon"><use href="#i-${name}"/></svg>`;

window.addEventListener('kc:explore-open', async event => {
  activeCategory = event.detail?.type === 'category' ? event.detail.value : '';
  activeNeighbourhood = event.detail?.type === 'neighbourhood' ? event.detail.value : '';
  activeQuery = event.detail?.type === 'search' ? event.detail.value : '';
  await loadPlaces();
});

async function loadPlaces(){
  const root = document.getElementById('exploreDirectory');
  if(!root) return;
  root.innerHTML = '<div class="directory-loading">Loading verified places…</div>';
  const {data,error} = await supabase.from('kc_places')
    .select('id,name,category,description,neighbourhood,address,phone,website,price_label,latitude,longitude,image_url')
    .eq('is_published',true)
    .eq('verification_status','verified')
    .order('name',{ascending:true})
    .limit(200);
  if(error){
    root.innerHTML = '<div class="directory-empty"><h3>Places are temporarily unavailable</h3><p>We could not load the directory. Please try again shortly.</p><button class="directory-reset" id="directoryRetry">Try again</button></div>';
    document.getElementById('directoryRetry')?.addEventListener('click',loadPlaces);
    return;
  }
  places = data || [];
  renderDirectory();
}

function renderDirectory(){
  const root = document.getElementById('exploreDirectory');
  if(!root) return;
  const neighbourhoods = [...new Set(places.map(p=>p.neighbourhood).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const filtered = places.filter(p=>{
    const matchesCategory = !activeCategory || p.category === activeCategory;
    const matchesArea = !activeNeighbourhood || p.neighbourhood === activeNeighbourhood;
    const haystack = [p.name,p.description,p.category,p.neighbourhood,p.address].join(' ').toLowerCase();
    const matchesQuery = !activeQuery || haystack.includes(activeQuery.toLowerCase());
    return matchesCategory && matchesArea && matchesQuery;
  });
  root.innerHTML = `
    <div class="directory-controls">
      <label class="directory-search">${icon('search')}<input id="directorySearch" type="search" value="${esc(activeQuery)}" placeholder="Search places, services, neighbourhoods…" aria-label="Search verified places"></label>
      <div class="directory-selects">
        <label><span>Category</span><select id="directoryCategory"><option value="">All categories</option>${categories.map(c=>`<option value="${c}" ${activeCategory===c?'selected':''}>${c}</option>`).join('')}</select></label>
        <label><span>Neighbourhood</span><select id="directoryNeighbourhood"><option value="">All neighbourhoods</option>${neighbourhoods.map(n=>`<option value="${esc(n)}" ${activeNeighbourhood===n?'selected':''}>${esc(n)}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="directory-summary"><strong>${filtered.length} verified ${filtered.length===1?'place':'places'}</strong><span>In Kumasi, Ghana</span></div>
    <div class="directory-grid" id="directoryResults">${filtered.length ? filtered.map(placeCard).join('') : emptyState()}</div>
    <div id="placeDetail"></div>
    <p class="directory-footnote">Only published and verified listings appear here. Help us keep information accurate by reporting changes.</p>`;
  document.getElementById('directorySearch').addEventListener('input',e=>{activeQuery=e.target.value;renderDirectoryKeepFocus(e.target.selectionStart);});
  document.getElementById('directoryCategory').addEventListener('change',e=>{activeCategory=e.target.value;renderDirectory();});
  document.getElementById('directoryNeighbourhood').addEventListener('change',e=>{activeNeighbourhood=e.target.value;renderDirectory();});
  root.querySelectorAll('[data-place-id]').forEach(button=>button.addEventListener('click',()=>showPlace(button.dataset.placeId)));
}
function renderDirectoryKeepFocus(position){
  const input=document.getElementById('directorySearch');
  const root=document.getElementById('exploreDirectory');
  const results=root.querySelector('#directoryResults');
  const filtered=places.filter(p=>(!activeCategory||p.category===activeCategory)&&(!activeNeighbourhood||p.neighbourhood===activeNeighbourhood)&&[p.name,p.description,p.category,p.neighbourhood,p.address].join(' ').toLowerCase().includes(activeQuery.toLowerCase()));
  results.innerHTML=filtered.length?filtered.map(placeCard).join(''):emptyState();
  root.querySelector('.directory-summary strong').textContent=`${filtered.length} verified ${filtered.length===1?'place':'places'}`;
  root.querySelectorAll('[data-place-id]').forEach(button=>button.addEventListener('click',()=>showPlace(button.dataset.placeId)));
  document.getElementById('directoryClear')?.addEventListener('click',()=>{activeCategory='';activeNeighbourhood='';activeQuery='';renderDirectory();});
  input.focus();input.setSelectionRange(position,position);
}
function placeCard(p){
  const visual=p.image_url? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : `<span class="place-placeholder">${icon(icons[p.category]||'pin')}</span>`;
  return `<article class="place-card"><div class="place-visual">${visual}<span class="verified-label">✓ Verified</span></div><div class="place-card-body"><span class="place-category">${esc(p.category)}</span><h3>${esc(p.name)}</h3><p>${esc(p.neighbourhood||'Kumasi')}</p>${p.price_label?`<small>${esc(p.price_label)}</small>`:''}<button class="place-details" data-place-id="${p.id}">View details <span>→</span></button></div></article>`;
}
function emptyState(){
  return `<div class="directory-empty"><span class="empty-icon">${icon('compass')}</span><h3>No verified listings yet</h3><p>We haven't published a matching place yet. Try another category or neighbourhood. New listings will appear after they are checked.</p><button class="directory-reset" id="directoryClear">Clear filters</button></div>`;
}
function showPlace(id){
  const p=places.find(item=>item.id===id);if(!p)return;
  const mapLink=p.latitude!=null&&p.longitude!=null?`https://www.google.com/maps?q=${p.latitude},${p.longitude}`:null;
  const detail=document.getElementById('placeDetail');
  detail.innerHTML=`<article class="place-detail"><button class="detail-close" id="detailClose">← Back to results</button><span class="place-category">${esc(p.category)} · Verified</span><h2>${esc(p.name)}</h2><p>${esc(p.description||'No description has been added yet.')}</p><div class="place-detail-meta">${p.neighbourhood?`<p><strong>Neighbourhood</strong>${esc(p.neighbourhood)}</p>`:''}${p.address?`<p><strong>Address</strong>${esc(p.address)}</p>`:''}${p.phone?`<p><strong>Contact</strong><a href="tel:${esc(p.phone)}">${esc(p.phone)}</a></p>`:''}${p.price_label?`<p><strong>Price information</strong>${esc(p.price_label)}</p>`:''}</div><div class="place-detail-actions">${mapLink?`<a href="${mapLink}" target="_blank" rel="noopener">Get directions</a>`:''}${p.website?`<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>`:''}</div></article><section class="place-videos" id="placeVideos" data-place-id="${p.id}"><div class="video-section-head"><div><span class="eyebrow">WATCH THIS PLACE</span><h3>Videos & experiences</h3><p>See what this place looks like through short videos.</p></div></div><div id="placeVideoContent" class="video-content"><div class="directory-loading">Loading videos…</div></div></section>`;
  window.dispatchEvent(new CustomEvent('kc:place-open',{detail:{placeId:p.id,placeName:p.name}}));
  document.getElementById('detailClose').addEventListener('click',()=>{detail.innerHTML='';});
  detail.scrollIntoView({behavior:'smooth',block:'start'});
}
