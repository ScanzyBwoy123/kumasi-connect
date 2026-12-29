import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { Upload } from 'https://cdn.jsdelivr.net/npm/tus-js-client@4/+esm';

const PROJECT_REF = 'dchmgbhywyvprnhcjuma';
const BUCKET = 'kc-place-videos';
const MAX_BYTES = 45 * 1024 * 1024;
const MAX_SECONDS = 300;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'];
const supabase = createClient(
  'https://dchmgbhywyvprnhcjuma.supabase.co',
  'sb_publishable_Z7IAXc3Mcot4omAC6Al5EQ_7FR2vk99'
);
let activePlaceId = '';
let activePlaceName = '';
let previewUrl = '';
let selectedMediaType = 'video';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatDuration = seconds => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

window.addEventListener('kc:place-open', event => {
  activePlaceId = event.detail?.placeId || '';
  activePlaceName = event.detail?.placeName || 'this place';
  loadPlaceVideos();
});

async function loadPlaceVideos() {
  const root = document.getElementById('placeVideoContent');
  if (!root || !activePlaceId) return;
  root.innerHTML = '<div class="directory-loading">Loading photos and videos…</div>';
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('kc_place_videos')
    .select('id,created_by,title,description,storage_path,duration_seconds,file_size_bytes,mime_type,media_type,is_published,moderation_status,created_at')
    .eq('place_id', activePlaceId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) {
    root.innerHTML = '<p class="video-note">Media is temporarily unavailable. Please try again.</p>';
    return;
  }
  const publicVideos = (data || []).filter(v => v.is_published && v.moderation_status === 'approved');
  const ownPending = (data || []).filter(v => user && v.created_by === user.id && !v.is_published);
  const videoCards = await Promise.all(publicVideos.map(async video => {
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(video.storage_path, 86400);
    return signed?.signedUrl ? mediaCard(video, signed.signedUrl) : '';
  }));
  const ownPendingCards = await Promise.all(ownPending.map(async video => {
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(video.storage_path, 86400);
    return signed?.signedUrl ? mediaCard(video, signed.signedUrl, true) : '';
  }));
  root.innerHTML = `
    <div class="video-upload-card">
      <div class="video-upload-copy"><strong>Share photos or videos of ${esc(activePlaceName)}</strong><p>Help visitors see what this place looks like and what they can experience.</p></div>
      <button class="video-share-button" id="videoShareToggle" type="button">＋ Add photos or videos</button>
      <form class="video-upload-form" id="placeVideoForm" hidden>
        <label>Media title<input name="title" maxlength="120" required placeholder="Give your photo or video a clear title"></label>
        <label>Description<textarea name="description" maxlength="1200" rows="2" placeholder="Tell viewers what they are seeing"></textarea></label>
        <label class="video-file-picker">Choose photos or a video<input id="placeVideoFile" name="media" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.mp4,.mov" required><span id="videoFileName">JPG, PNG, WebP, GIF or iPhone HEIC · 10 MB max, or MP4/MOV · 5 minutes · 45 MB max</span></label>
        <img id="imageLocalPreview" class="image-local-preview" alt="Selected photo preview" hidden>
        <video id="videoLocalPreview" class="video-local-preview" controls playsinline muted hidden></video>
        <div class="video-progress-wrap" id="videoProgressWrap" hidden><div class="video-progress"><span id="videoProgressBar"></span></div><small id="videoProgressText">Preparing upload…</small></div>
        <p class="video-form-message" id="videoFormMessage" aria-live="polite"></p>
        <div class="video-form-actions"><button type="button" class="video-cancel" id="videoCancel">Cancel</button><button type="submit" class="video-submit" id="videoSubmit">Upload media</button></div>
        <p class="video-guidelines">Photos: JPG, PNG, WebP, GIF or iPhone HEIC up to 10 MB. Videos: MP4 or MOV up to 5 minutes and 45 MB. All uploads are reviewed before appearing publicly.</p>
      </form>
    </div>
    ${ownPending.length ? `<div class="video-pending"><strong>Your uploads awaiting review</strong><span>${ownPending.length} pending</span></div><div class="place-video-grid">${ownPendingCards.join('')}</div>` : ''}
    ${publicVideos.length ? `<div class="place-video-grid">${videoCards.join('')}</div>` : (!ownPending.length ? '<div class="video-empty"><span>▶</span><strong>No photos or videos yet</strong><p>Be the first to show others what this place is like.</p></div>' : '')}
  `;
  document.getElementById('videoShareToggle').addEventListener('click', async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      document.getElementById('accountButton')?.click();
      return;
    }
    const form = document.getElementById('placeVideoForm');
    form.hidden = !form.hidden;
  });
  document.getElementById('videoCancel').addEventListener('click', () => {
    document.getElementById('placeVideoForm').hidden = true;
    clearPreview();
  });
  document.getElementById('placeVideoFile').addEventListener('change', inspectSelectedFile);
  document.getElementById('placeVideoForm').addEventListener('submit', uploadPlaceVideo);
}

function mediaCard(media, url, pending = false) {
  const isImage = media.media_type === 'image';
  const visual = isImage ? `<img class="place-media-image" src="${esc(url)}" alt="${esc(media.title)}" loading="lazy">` : `<video controls playsinline preload="metadata" src="${esc(url)}"></video>`;
  const duration = isImage ? '<span class="media-kind">Photo</span>' : `<span class="video-duration">${formatDuration(media.duration_seconds)}</span>`;
  return `<article class="place-video-card">${visual}<div class="place-video-card-copy">${duration}${pending ? '<span class="video-review-status">Awaiting review · Only you can see this</span>' : ''}<h4>${esc(media.title)}</h4>${media.description ? `<p>${esc(media.description)}</p>` : ''}</div></article>`;
}

function clearPreview() {
  const preview = document.getElementById('videoLocalPreview');
  if (preview) { preview.pause(); preview.removeAttribute('src'); preview.hidden = true; }
  const imagePreview = document.getElementById('imageLocalPreview');
  if (imagePreview) { imagePreview.removeAttribute('src'); imagePreview.hidden = true; }
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
  const file = document.getElementById('placeVideoFile');
  if (file) { file.value = ''; delete file.dataset.mime; delete file.dataset.duration; }
  selectedMediaType = 'video';
  const name = document.getElementById('videoFileName');
  if (name) name.textContent = 'JPG, PNG, WebP or GIF · 10 MB max, or MP4/MOV · 5 minutes · 45 MB max';
}

async function inspectSelectedFile() {
  const input = document.getElementById('placeVideoFile');
  const file = input.files?.[0];
  const message = document.getElementById('videoFormMessage');
  const name = document.getElementById('videoFileName');
  const preview = document.getElementById('videoLocalPreview');
  const imagePreview = document.getElementById('imageLocalPreview');
  if (!file) return;
  message.textContent = '';
  message.classList.remove('is-error');
  const extension = file.name.toLowerCase().split('.').pop();
  const mime = file.type || '';
  const isImage = IMAGE_TYPES.includes(mime) || ['jpg','jpeg','png','webp','gif','heic','heif'].includes(extension);
  const isVideo = ['mp4','mov'].includes(extension) && (!mime || ['video/mp4','video/quicktime'].includes(mime));
  if (isImage) {
    const imageMime = mime || ({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',heic:'image/heic',heif:'image/heif'}[extension]);
    if (!IMAGE_TYPES.includes(imageMime)) return showVideoError('Choose a JPG, PNG, WebP or GIF image.');
    if (file.size > MAX_IMAGE_BYTES) return showVideoError('Images must be 10 MB or smaller.');
    selectedMediaType = 'image';
    input.dataset.mime = imageMime;
    delete input.dataset.duration;
    name.textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;
    imagePreview.hidden = false;
    preview.hidden = true;
    message.textContent = 'Photo ready to upload.';
    return;
  }
  if (!isVideo) return showVideoError('Choose JPG, PNG, WebP, GIF, HEIC, MP4 or MOV.');
  if (file.size > MAX_BYTES) return showVideoError('This video file is too large. Please compress it to 45 MB or less.');
  selectedMediaType = 'video';
  input.dataset.mime = mime || (extension === 'mov' ? 'video/quicktime' : 'video/mp4');
  name.textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  preview.src = previewUrl;
  preview.hidden = false;
  imagePreview.hidden = true;
  const duration = await readVideoDuration(preview);
  if (!Number.isFinite(duration) || duration <= 0) {
    preview.hidden = true;
    return showVideoError('We could not read this video. Please try an MP4 or supported MOV video.');
  }
  if (duration > MAX_SECONDS) {
    preview.hidden = true;
    return showVideoError('This video is longer than 5 minutes. Please trim it and try again.');
  }
  message.textContent = 'Video ready · ' + formatDuration(duration);
  input.dataset.duration = String(Math.ceil(duration));
}

function readVideoDuration(video) {
  return new Promise(resolve => {
    const done = () => resolve(video.duration);
    video.addEventListener('loadedmetadata', done, { once: true });
    video.addEventListener('error', () => resolve(NaN), { once: true });
    video.load();
  });
}

function showVideoError(message) {
  const el = document.getElementById('videoFormMessage');
  if (el) { el.textContent = message; el.classList.add('is-error'); }
  const input = document.getElementById('placeVideoFile');
  if (input) { input.value = ''; delete input.dataset.mime; delete input.dataset.duration; }
  selectedMediaType = 'video';
  const imagePreview = document.getElementById('imageLocalPreview');
  if (imagePreview) imagePreview.hidden = true;
  const preview = document.getElementById('videoLocalPreview');
  if (preview) preview.hidden = true;
  const duration = document.getElementById('placeVideoFile');
  if (duration) delete duration.dataset.duration;
}

async function uploadPlaceVideo(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const input = form.querySelector('[name="media"]');
  const file = input.files?.[0];
  const title = form.querySelector('[name="title"]').value.trim();
  const description = form.querySelector('[name="description"]').value.trim();
  const duration = selectedMediaType === 'video' ? Number(input.dataset.duration) : null;
  const mime = input.dataset.mime || file?.type || '';
  const button = document.getElementById('videoSubmit');
  const message = document.getElementById('videoFormMessage');
  if (!file || !title) return showVideoError('Choose a photo or video and add a title.');
  if (selectedMediaType === 'image' && (!IMAGE_TYPES.includes(mime) || file.size > MAX_IMAGE_BYTES)) return showVideoError('Choose a supported image up to 10 MB.');
  if (selectedMediaType === 'video' && (!duration || duration > MAX_SECONDS || file.size > MAX_BYTES || !['video/mp4','video/quicktime'].includes(mime))) return showVideoError('Choose an MP4 or MOV video up to 5 minutes and 45 MB.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return showVideoError('Please sign in before uploading media.');
  const extension = file.name.toLowerCase().split('.').pop();
  const path = session.user.id + '/' + activePlaceId + '/' + crypto.randomUUID() + '.' + extension;
  const progressWrap = document.getElementById('videoProgressWrap');
  const progressBar = document.getElementById('videoProgressBar');
  const progressText = document.getElementById('videoProgressText');
  button.disabled = true;
  progressWrap.hidden = false;
  message.textContent = 'Starting secure upload…';
  message.classList.remove('is-error');
  try {
    if (selectedMediaType === 'video') {
      await new Promise((resolve, reject) => {
        const upload = new Upload(file, {
          endpoint: 'https://' + PROJECT_REF + '.storage.supabase.co/storage/v1/upload/resumable',
          retryDelays: [0, 3000, 5000, 10000, 20000],
          headers: { authorization: 'Bearer ' + session.access_token, apikey: 'sb_publishable_Z7IAXc3Mcot4omAC6Al5EQ_7FR2vk99' },
          uploadDataDuringCreation: true,
          removeFingerprintOnSuccess: true,
          chunkSize: 6 * 1024 * 1024,
          metadata: { bucketName: BUCKET, objectName: path, contentType: mime, cacheControl: '31536000' },
          onError: reject,
          onProgress: (uploaded, total) => {
            const percent = Math.round(uploaded / total * 100);
            progressBar.style.width = percent + '%';
            progressText.textContent = 'Uploading video · ' + percent + '%';
          },
          onSuccess: resolve
        });
        upload.findPreviousUploads().then(previous => {
          if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
          upload.start();
        }).catch(reject);
      });
    } else {
      const { error: storageError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: mime, cacheControl: '31536000', upsert: false });
      if (storageError) throw storageError;
      progressBar.style.width = '100%';
      progressText.textContent = 'Photo uploaded · 100%';
    }
    const { error } = await supabase.from('kc_place_videos').insert({
      place_id: activePlaceId,
      created_by: session.user.id,
      title,
      description,
      storage_path: path,
      mime_type: mime,
      media_type: selectedMediaType,
      duration_seconds: duration,
      file_size_bytes: file.size,
      is_published: false,
      moderation_status: 'pending'
    });
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      throw error;
    }
    form.reset();
    clearPreview();
    selectedMediaType = 'video';
    message.textContent = 'Upload complete. Your media is waiting for review before it appears publicly.';
    progressText.textContent = 'Upload complete';
    await loadPlaceVideos();
  } catch (error) {
    console.error('Place media upload failed', error);
    message.textContent = 'The upload could not be completed. Check your connection and try again.';
    message.classList.add('is-error');
  } finally {
    button.disabled = false;
  }
}
