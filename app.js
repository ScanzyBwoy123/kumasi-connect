const pageContent = document.getElementById('dynamicPage');
const homeSections = [...document.querySelectorAll('.page-section, .welcome-card')];
const pageCopy = {
  explore:{title:'Explore Kumasi',intro:'Find the essentials, discover your surroundings and get connected.',cards:[['house','Accommodation','Rooms, hostels, apartments and places to stay.'],['food','Food & restaurants','Discover food spots and local vendors.'],['car','Transport','Find stations and ways to move around.'],['health','Healthcare','Hospitals, clinics and pharmacies.'],['store','Shopping','Markets, shops and everyday essentials.'],['briefcase','Jobs & opportunities','Explore work, training and local opportunities.'],['tools','Local services','Find skilled people and nearby businesses.'],['landmark','Important places','Banks, ATMs, offices and landmarks.']]},
  market:{title:'Market',intro:'Buy and sell locally. Discover useful finds from people and businesses in your community.',cards:[['bag','Phones & electronics','Devices and accessories.'],['store','Fashion','Clothing, shoes and accessories.'],['food','Food & groceries','Local produce and everyday goods.'],['house','Home & living','Furniture and household items.']]},
  community:{title:'Community',intro:'Stay informed and connected with the people around you.',cards:[['message','Announcements','Useful updates from the community.'],['search','Lost & found','Help reunite people with lost belongings.'],['message','Neighbourhood talk','Share helpful local information.'],['sparkles','Events','Discover activities and happenings.']]},
  profile:{title:'Your profile',intro:'Your Kumasi Connect account will bring your activity and saved places together.',cards:[['bookmark','Saved items','Keep useful listings and places close.'],['post','Your posts','Manage the things you share.'],['settings','Settings','Language and account preferences.']]}
};
function showPage(name, extra=''){
  const isHome = name === 'home';
  homeSections.forEach(el => el.hidden = !isHome);
  document.querySelector('.site-footer').hidden = !isHome;
  pageContent.hidden = isHome;
  document.querySelectorAll('[data-page]').forEach(el => el.classList.toggle('active',el.dataset.page===name && el.classList.contains('nav-item')));
  if(isHome){pageContent.innerHTML='';window.scrollTo({top:0,behavior:'smooth'});return;}
  const page = pageCopy[name] || pageCopy.explore;
  const cards = page.cards.map(c=>`<article class="page-panel"><h3><span class="panel-icon"><svg class="ui-icon"><use href="#i-${c[0]}"/></svg></span>${c[1]}</h3><p>${c[2]}</p></article>`).join('');
  pageContent.innerHTML = `<span class="eyebrow">KUMASI CONNECT</span><h1>${page.title}</h1><p>${page.intro}</p>${extra ? `<p class="notice">Showing discovery for: <strong>${escapeHTML(extra)}</strong></p>`:''}<div class="discovery-grid">${cards}</div><div class="page-panel"><h3>We're building this directory with the community.</h3><p>Listings and place information will appear as they are added and checked. We don't publish made-up addresses, prices or availability.</p><p class="notice">This is the first interface release. Accounts, live listings, maps and verified business data will be connected in later development phases.</p></div>`;
  window.scrollTo({top:0,behavior:'smooth'});
  if(name==='profile') window.dispatchEvent(new CustomEvent('kc:profile-open'));
}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
document.addEventListener('click',event=>{
  const pageButton=event.target.closest('[data-page]');
  if(pageButton){showPage(pageButton.dataset.page,pageButton.dataset.category||'');return;}
  const areaButton=event.target.closest('[data-neighbourhood]');
  if(areaButton){showPage('explore',areaButton.dataset.neighbourhood);return;}
});
document.getElementById('searchForm').addEventListener('submit',event=>{
  event.preventDefault();
  const query=document.getElementById('searchInput').value.trim();
  showPage('explore',query||'All local discoveries');
});
document.getElementById('locationButton').addEventListener('click',()=>alert('Location selection will be available when the city directory and location services are connected. Kumasi is the current launch city.'));
document.getElementById('languageBtn')?.addEventListener('click',()=>alert('English is the initial interface language. Twi translation is planned and will be reviewed before launch.'));
if('serviceWorker' in navigator && location.protocol.startsWith('http')){window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));}
