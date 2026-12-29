import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://dchmgbhywyvprnhcjuma.supabase.co',
  'sb_publishable_Z7IAXc3Mcot4omAC6Al5EQ_7FR2vk99'
);
const categories = ['Accommodation','Food','Transport','Healthcare','Shopping','Jobs','Services','Places'];
let currentFilter = 'all';
let listings = [];

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const notice = (message, bad = false) => {
  const el = document.getElementById('adminNotice');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-error', bad);
};

window.addEventListener('kc:admin-open', openAdmin);
window.kcOpenAdmin = openAdmin;

async function openAdmin() {
  const page = document.getElementById('dynamicPage');
  page.hidden = false;
  page.innerHTML = '<div class="admin-loading">Opening your workspace…</div>';
  page.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      page.innerHTML = '<h1>Admin access</h1><p class="page-intro">Please sign in to continue.</p>';
      return;
    }
    const { data: membership, error: membershipError } = await supabase
      .from('kc_admins').select('user_id').eq('user_id', session.user.id).eq('is_active', true).maybeSingle();
    if (membershipError || !membership) {
      page.innerHTML = '<h1>Admin access</h1><div class="admin-empty"><h2>Access unavailable</h2><p>This area is not available for this account.</p></div>';
      return;
    }
    renderAdminShell();
    page.scrollIntoView({ behavior: 'smooth', block: 'start' });
    await loadListings();
  } catch (error) {
    console.error('Listing manager failed to open', error);
    page.innerHTML = '<h1>Listing manager</h1><div class="admin-empty"><p>The admin area could not open. Refresh the page and try again.</p></div>';
  }
}

function renderAdminShell() {
  const page = document.getElementById('dynamicPage');
  page.innerHTML = `
    <div class="admin-heading">
      <div><span class="eyebrow">KUMASI CONNECT</span><h1>Listing manager</h1><p class="page-intro">Add places and review community submissions.</p></div>
      <button class="admin-back" id="adminBack" type="button">← Profile</button>
    </div>
    <section class="admin-create">
      <div class="admin-section-heading"><div><span class="eyebrow">NEW DIRECTORY ENTRY</span><h2>Add a place</h2></div><span class="admin-tag">Admin</span></div>
      <form id="adminPlaceForm" class="admin-form">
        <label>Business or place name<input name="name" maxlength="120" required placeholder="Name of the place"></label>
        <div class="admin-two">
          <label>Category<select name="category" required>${categories.map(c=>`<option value="${c}">${c}</option>`).join('')}</select></label>
          <label>Neighbourhood<input name="neighbourhood" maxlength="80" placeholder="e.g. Adum"></label>
        </div>
        <label>Address<input name="address" maxlength="220" placeholder="Street, landmark or area"></label>
        <label>Description<textarea name="description" maxlength="1200" rows="3" placeholder="What should visitors know?"></textarea></label>
        <div class="admin-two">
          <label>Phone<input name="phone" maxlength="40" type="tel" placeholder="Contact number"></label>
          <label>Price information<input name="price_label" maxlength="100" placeholder="e.g. From GH₵…"></label>
        </div>
        <div class="admin-two">
          <label>Website<input name="website" type="url" maxlength="300" placeholder="https://…"></label>
          <label>Photo URL<input name="image_url" type="url" maxlength="600" placeholder="https://…"></label>
        </div>
        <div class="admin-two">
          <label>Latitude<input name="latitude" type="number" step="any" min="-90" max="90" placeholder="Optional"></label>
          <label>Longitude<input name="longitude" type="number" step="any" min="-180" max="180" placeholder="Optional"></label>
        </div>
        <button class="admin-primary" id="adminAddButton" type="submit">Add and publish listing</button>
        <p class="admin-notice" id="adminNotice" aria-live="polite"></p>
      </form>
    </section>
    <section class="admin-list-section">
      <div class="admin-section-heading"><div><span class="eyebrow">DIRECTORY CONTROL</span><h2>Manage listings</h2></div><button class="admin-refresh" id="adminRefresh" type="button">Refresh</button></div>
      <div class="admin-filters">
        <button type="button" data-admin-filter="all" class="selected">All</button>
        <button type="button" data-admin-filter="pending">Pending</button>
        <button type="button" data-admin-filter="verified">Verified</button>
        <button type="button" data-admin-filter="rejected">Rejected</button>
      </div>
      <div id="adminListingCount" class="admin-listing-count"></div>
      <div id="adminListings" class="admin-listings"><div class="admin-loading">Loading listings…</div></div>
    </section>
    <section class="admin-video-review"><div class="admin-section-heading"><div><span class="eyebrow">COMMUNITY MEDIA</span><h2>Photo & video review</h2></div><span class="admin-tag">Moderation</span></div><div id="adminVideoQueue" class="admin-listings"><div class="admin-loading">Loading media submissions…</div></div></section>`;
  document.getElementById('adminBack').addEventListener('click', () => document.querySelector('[data-page="profile"].nav-item')?.click());
  document.getElementById('adminRefresh').addEventListener('click', loadListings);
  document.getElementById('adminPlaceForm').addEventListener('submit', addPlace);
  document.querySelectorAll('[data-admin-filter]').forEach(button => button.addEventListener('click', () => {
    currentFilter = button.dataset.adminFilter;
    document.querySelectorAll('[data-admin-filter]').forEach(item => item.classList.toggle('selected', item === button));
    renderListings();
  }));
}

async function loadListings() {
  const root = document.getElementById('adminListings');
  if (!root) return;
  root.innerHTML = '<div class="admin-loading">Loading listings…</div>';
  const { data, error } = await supabase.from('kc_places')
    .select('id,name,category,description,neighbourhood,address,phone,website,price_label,latitude,longitude,image_url,verification_status,is_published,created_at')
    .order('created_at', { ascending: false }).limit(300);
  if (error) {
    root.innerHTML = '<div class="admin-empty"><p>Listings could not be loaded. Please try again.</p><button class="admin-refresh" id="adminTryAgain" type="button">Try again</button></div>';
    document.getElementById('adminTryAgain')?.addEventListener('click', loadListings);
    return;
  }
  listings = data || [];
  renderListings();
  await loadVideoQueue();
}

function renderListings() {
  const root = document.getElementById('adminListings');
  if (!root) return;
  const filtered = listings.filter(item => currentFilter === 'all' || item.verification_status === currentFilter);
  const pending = listings.filter(item => item.verification_status === 'pending').length;
  document.getElementById('adminListingCount').textContent = `${listings.length} total · ${pending} awaiting review`;
  if (!filtered.length) {
    root.innerHTML = '<div class="admin-empty"><h3>Nothing here yet</h3><p>Listings matching this filter will appear here.</p></div>';
    return;
  }
  root.innerHTML = filtered.map(item => {
    const status = item.verification_status;
    const statusLabel = status === 'verified' ? (item.is_published ? 'Published' : 'Verified · Unpublished') : status;
    const actions = status === 'pending'
      ? `<button data-admin-action="approve" data-id="${item.id}" class="admin-action approve">Approve & publish</button><button data-admin-action="reject" data-id="${item.id}" class="admin-action reject">Reject</button>`
      : status === 'verified'
        ? `<button data-admin-action="${item.is_published ? 'unpublish' : 'publish'}" data-id="${item.id}" class="admin-action">${item.is_published ? 'Unpublish' : 'Publish'}</button>`
        : '';
    return `<article class="admin-listing">
      <div class="admin-listing-top"><div><span class="admin-category">${esc(item.category)}</span><h3>${esc(item.name)}</h3><p>${esc(item.neighbourhood || 'Kumasi')}${item.address ? ' · ' + esc(item.address) : ''}</p></div><span class="admin-status ${esc(status)}">${esc(statusLabel)}</span></div>
      ${item.description ? `<p class="admin-description">${esc(item.description)}</p>` : ''}
      <div class="admin-listing-actions">${actions}</div>
    </article>`;
  }).join('');
  root.querySelectorAll('[data-admin-action]').forEach(button => button.addEventListener('click', () => updateListing(button.dataset.id, button.dataset.adminAction, button)));
}

async function addPlace(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = document.getElementById('adminAddButton');
  const values = Object.fromEntries(new FormData(form).entries());
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return notice('Please sign in again.', true);
  const payload = {
    name: values.name.trim(),
    category: values.category,
    neighbourhood: values.neighbourhood.trim() || null,
    address: values.address.trim() || null,
    description: values.description.trim(),
    phone: values.phone.trim() || null,
    website: values.website.trim() || null,
    price_label: values.price_label.trim() || null,
    image_url: values.image_url.trim() || null,
    latitude: values.latitude === '' ? null : Number(values.latitude),
    longitude: values.longitude === '' ? null : Number(values.longitude),
    verification_status: 'verified',
    is_published: true,
    created_by: session.user.id
  };
  if ((payload.latitude === null) !== (payload.longitude === null)) return notice('Enter both map coordinates, or leave both blank.', true);
  button.disabled = true;
  notice('Adding listing…');
  const { error } = await supabase.from('kc_places').insert(payload);
  button.disabled = false;
  if (error) return notice('The listing could not be saved. Check the details and try again.', true);
  form.reset();
  notice('Listing added and published.');
  await loadListings();
}

async function updateListing(id, action, button) {
  const changes = {
    approve: { verification_status: 'verified', is_published: true },
    reject: { verification_status: 'rejected', is_published: false },
    publish: { verification_status: 'verified', is_published: true },
    unpublish: { is_published: false }
  }[action];
  if (!changes) return;
  button.disabled = true;
  const { error } = await supabase.from('kc_places').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) {
    button.disabled = false;
    notice('That change could not be saved. Please try again.', true);
    return;
  }
  await loadListings();
  notice('Listing updated.');
}


async function loadVideoQueue() {
  const root = document.getElementById('adminVideoQueue');
  if (!root) return;
  const { data, error } = await supabase.from('kc_place_videos')
    .select('id,title,description,storage_path,duration_seconds,file_size_bytes,mime_type,media_type,created_at,place:kc_places(name)')
    .eq('moderation_status', 'pending')
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) {
    root.innerHTML = '<div class="admin-empty"><p>Media submissions could not be loaded.</p></div>';
    return;
  }
  if (!data?.length) {
    root.innerHTML = '<div class="admin-empty"><h3>No photos or videos waiting for review</h3><p>New community photo and video submissions will appear here.</p></div>';
    return;
  }
  const cards = await Promise.all(data.map(async video => {
    const { data: signed } = await supabase.storage.from('kc-place-videos').createSignedUrl(video.storage_path, 86400);
    const url = signed?.signedUrl || '';
    const placeName = video.place?.name || 'Place';
    const isImage = video.media_type === 'image';
    const preview = isImage ? `<img class="admin-media-preview" src="${esc(url)}" alt="${esc(video.title)}">` : `<video class="admin-video-preview" controls playsinline preload="metadata" src="${esc(url)}"></video>`;
    const size = (video.file_size_bytes / 1048576).toFixed(1) + ' MB';
    const info = isImage ? 'Photo · ' + size : Math.floor(video.duration_seconds / 60) + ':' + String(video.duration_seconds % 60).padStart(2,'0') + ' · ' + size;
    return `<article class="admin-listing admin-video-item">
      <div class="admin-listing-top"><div><span class="admin-category">${esc(placeName)} · ${isImage ? 'Photo' : 'Video'}</span><h3>${esc(video.title)}</h3><p>${info}</p></div><span class="admin-status pending">Pending</span></div>
      ${video.description ? `<p class="admin-description">${esc(video.description)}</p>` : ''}
      ${preview}
      <div class="admin-listing-actions"><button class="admin-action approve" data-video-review="approve" data-id="${video.id}" data-path="${esc(video.storage_path)}">Approve & publish</button><button class="admin-action reject" data-video-review="reject" data-id="${video.id}" data-path="${esc(video.storage_path)}">Reject</button></div>
    </article>`;
  }));
  root.innerHTML = cards.join('');
  root.querySelectorAll('[data-video-review]').forEach(button => button.addEventListener('click', () => reviewVideo(button)));
}

async function reviewVideo(button) {
  const action = button.dataset.videoReview;
  const id = button.dataset.id;
  const path = button.dataset.path;
  button.disabled = true;
  const changes = action === 'approve'
    ? { moderation_status: 'approved', is_published: true }
    : { moderation_status: 'rejected', is_published: false };
  const { error } = await supabase.from('kc_place_videos').update(changes).eq('id', id);
  if (error) {
    button.disabled = false;
    notice('The video review could not be saved. Please try again.', true);
    return;
  }
  if (action === 'reject') await supabase.storage.from('kc-place-videos').remove([path]);
  await loadVideoQueue();
  notice(action === 'approve' ? 'Video approved and published.' : 'Video rejected.');
}
