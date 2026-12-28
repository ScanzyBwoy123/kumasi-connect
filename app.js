const pageContent = document.getElementById('dynamicPage');
const homeSections = [...document.querySelectorAll('.page-section, .welcome-card')];
const pageCopy = {
  explore:{title:'Explore Kumasi',intro:'Find the essentials, discover your surroundings and get connected.',cards:[]},
  market:{title:'Market',intro:'Buy and sell locally. Discover useful finds from people and businesses in your community.',cards:[['bag','Phones & electronics','Devices and accessories.'],['store','Fashion','Clothing, shoes and accessories.'],['food','Food & groceries','Local produce and everyday goods.'],['house','Home & living','Furniture and household items.']]},
  community:{title:'Community',intro:'Stay informed and connected with the people around you.',cards:[['message','Announcements','Useful updates from the community.'],['search','Lost & found','Help reunite people with lost belongings.'],['message','Neighbourhood talk','Share helpful local information.'],['sparkles','Events','Discover activities and happenings.']]},
  profile:{title:'Your profile',intro:'Your Kumasi Connect account will bring your activity and saved places together.',cards:[['bookmark','Saved items','Keep useful listings and places close.'],['post','Your posts','Manage the things you share.'],['settings','Settings','Language and account preferences.']]}
};
function showPage(name, extra='', filterType='search'){
  const isHome = name === 'home';
  homeSections.forEach(el => el.hidden = !isHome);
  document.querySelector('.site-footer').hidden = !isHome;
  pageContent.hidden = isHome;
  document.querySelectorAll('[data-page]').forEach(el => el.classList.toggle('active',el.dataset.page===name && el.classList.contains('nav-item')));
  if(isHome){pageContent.innerHTML='';window.scrollTo({top:0,behavior:'smooth'});return;}
  const page = pageCopy[name] || pageCopy.explore;
  if(name === 'explore'){
    pageContent.innerHTML = `<span class="eyebrow">DISCOVER YOUR CITY</span><h1>Explore Kumasi</h1><p class="page-intro">Find places and useful services across the city.</p><div id="exploreDirectory" class="explore-directory"><div class="directory-loading">Loading verified places…</div></div>`;
    window.dispatchEvent(new CustomEvent('kc:explore-open',{detail:{value:extra,type:filterType}}));
  } else {
    const cards = page.cards.map(c=>`<article class="page-panel"><h3><span class="panel-icon"><svg class="ui-icon"><use href="#i-${c[0]}"/></svg></span>${c[1]}</h3><p>${c[2]}</p></article>`).join('');
    pageContent.innerHTML = `<span class="eyebrow">KUMASI CONNECT</span><h1>${page.title}</h1><p>${page.intro}</p><div class="discovery-grid">${cards}</div><div class="page-panel"><h3>We're building this directory with the community.</h3><p>Listings and place information will appear as they are added and checked. We don't publish made-up addresses, prices or availability.</p></div>`;
  }
  window.scrollTo({top:0,behavior:'smooth'});
  if(name==='profile') window.dispatchEvent(new CustomEvent('kc:profile-open'));
}
function escapeHTML(value){return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
document.addEventListener('click',event=>{
  const pageButton=event.target.closest('[data-page]');
  if(pageButton){showPage(pageButton.dataset.page,pageButton.dataset.category||'','category');return;}
  const areaButton=event.target.closest('[data-neighbourhood]');
  if(areaButton){showPage('explore',areaButton.dataset.neighbourhood,'neighbourhood');return;}
});
document.getElementById('searchForm').addEventListener('submit',event=>{
  event.preventDefault();
  const query=document.getElementById('searchInput').value.trim();
  showPage('explore',query,'search');
});
document.getElementById('locationButton').addEventListener('click',()=>alert('Kumasi is the current launch city. Neighbourhood filters are available in Explore.'));
document.getElementById('languageBtn')?.addEventListener('click',()=>alert('English is the initial interface language. Twi translation is planned and will be reviewed before launch.'));
if('serviceWorker' in navigator && location.protocol.startsWith('http')){window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));}
