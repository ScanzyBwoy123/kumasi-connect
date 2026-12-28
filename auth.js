import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://dchmgbhywyvprnhcjuma.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Z7IAXc3Mcot4omAC6Al5EQ_7FR2vk99';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const overlay = document.getElementById('authOverlay');
const accountButton = document.getElementById('accountButton');
const authForm = document.getElementById('authForm');
const authTitle = document.getElementById('authTitle');
const authName = document.getElementById('authName');
const nameField = document.getElementById('nameField');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const authSubmit = document.getElementById('authSubmit');
const authMessage = document.getElementById('authMessage');
const signOutButton = document.getElementById('signOutButton');
let mode = 'login';

function message(text, error = false) {
  authMessage.textContent = text;
  authMessage.classList.toggle('error', error);
}
function setMode(next) {
  mode = next;
  const signup = mode === 'signup';
  authTitle.textContent = signup ? 'Create your account.' : 'Your city. Your account.';
  nameField.hidden = !signup;
  authName.required = signup;
  authPassword.autocomplete = signup ? 'new-password' : 'current-password';
  authSubmit.textContent = signup ? 'Create account' : 'Sign in';
  document.getElementById('showLogin').classList.toggle('selected', !signup);
  document.getElementById('showSignup').classList.toggle('selected', signup);
  message('');
}
function openAuth() {
  overlay.hidden = false;
  authForm.hidden = false;
  document.querySelector('.auth-tabs').hidden = false;
  signOutButton.hidden = true;
  setMode('login');
}
function closeAuth() { overlay.hidden = true; }

accountButton.addEventListener('click', async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const profileNav = document.querySelector('[data-page="profile"].nav-item');
    if (profileNav?.classList.contains('active')) {
      window.dispatchEvent(new CustomEvent('kc:profile-open'));
    } else {
      profileNav?.click();
    }
  } else openAuth();
});
document.getElementById('authClose').addEventListener('click', closeAuth);
overlay.addEventListener('click', e => { if (e.target === overlay) closeAuth(); });
document.getElementById('showLogin').addEventListener('click', () => setMode('login'));
document.getElementById('showSignup').addEventListener('click', () => setMode('signup'));

authForm.addEventListener('submit', async e => {
  e.preventDefault();
  authSubmit.disabled = true;
  message(mode === 'signup' ? 'Creating your account…' : 'Signing you in…');
  try {
    const email = authEmail.value.trim();
    const password = authPassword.value;
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { display_name: authName.value.trim() } }
      });
      if (error) throw error;
      if (data.session) {
        message('Account created. You are signed in.');
        await refreshAccount(true);
      } else {
        message('Account created. Check your email for the confirmation link, then sign in.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      message('Signed in successfully.');
      await refreshAccount(true);
    }
  } catch (error) {
    message(error.message || 'Something went wrong. Please try again.', true);
  } finally {
    authSubmit.disabled = false;
  }
});

signOutButton.addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return message(error.message, true);
  await refreshAccount();
  setMode('login');
  message('You have signed out.');
});

async function refreshAccount(showConnectedPanel = false) {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  accountButton.textContent = user ? (user.user_metadata?.display_name || user.email.split('@')[0]) : 'Sign in';
  signOutButton.hidden = !user;
  authForm.hidden = !!user;
  document.querySelector('.auth-tabs').hidden = !!user;
  authTitle.textContent = user ? 'You’re connected.' : 'Your city. Your account.';
  document.querySelector('.auth-intro').textContent = user ? 'Your Kumasi Connect account is active on this device.' : 'Sign in or create an account to join your community.';
  if (user && showConnectedPanel) {
    overlay.hidden = false;
    message('Signed in as ' + user.email);
  } else if (!user) {
    overlay.hidden = true;
  }
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function renderProfile() {
  const page = document.getElementById('dynamicPage');
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) {
    page.innerHTML = '<span class="eyebrow">YOUR ACCOUNT</span><h1>Your profile</h1><div class="profile-card"><h2>Sign in to manage your profile</h2><p>Your profile is where people can recognise you and learn a little about you.</p><button class="profile-save" id="profileSignIn" type="button">Sign in</button></div>';
    document.getElementById('profileSignIn').addEventListener('click', openAuth);
    return;
  }

  page.innerHTML = `<span class="eyebrow">YOUR SPACE IN THE CITY</span><h1>My profile</h1><p class="profile-lead">Set up how people see you across Kumasi Connect.</p><form class="profile-card" id="profileForm"><div class="profile-photo-row"><div class="profile-photo" id="profilePhoto">KC</div><div><strong>Profile photo</strong><p>Use a clear photo so your community can recognise you.</p><label class="profile-upload" for="avatarFile">Choose photo</label><input id="avatarFile" type="file" accept="image/*,.heic,.heif" hidden><div id="avatarStatus" class="avatar-status" role="status" aria-live="polite">Choose a JPG, PNG or WebP photo · up to 5 MB</div></div></div><div class="profile-fields"><label>Full name<input id="profileName" maxlength="70" required></label><label>Username<input id="profileUsername" maxlength="24" minlength="3" pattern="[A-Za-z0-9_]+" placeholder="e.g. kwame_01"><small>3–24 letters, numbers or underscores.</small></label><label>About you<textarea id="profileBio" maxlength="160" rows="3" placeholder="A short introduction (optional)"></textarea></label><div class="profile-two"><label>City<input id="profileCity" maxlength="60" required></label><label>Region<input id="profileRegion" maxlength="60" required></label></div><label>Email address<input value="${escapeHTML(user.email)}" disabled></label></div><button class="profile-save" id="profileSave" type="submit">Save profile</button><p class="profile-feedback" id="profileFeedback" aria-live="polite"></p></form>`;
  document.getElementById('avatarFile').addEventListener('change', uploadAvatar);
  const { data: adminMembership } = await supabase.from('kc_admins').select('user_id').eq('user_id', user.id).eq('is_active', true).maybeSingle();
  if (adminMembership) {
    page.insertAdjacentHTML('beforeend', '<section class="admin-access-card"><div><span class="eyebrow">MANAGE KUMASI CONNECT</span><h2>Listing manager</h2><p>Add places and review community submissions.</p></div><button class="profile-save" id="openAdminManager" type="button">Open admin area</button></section>');
    document.getElementById('openAdminManager').addEventListener('click', () => {
    const button = document.getElementById('openAdminManager');
    button.disabled = true;
    button.textContent = 'Opening admin area…';
    if (typeof window.kcOpenAdmin === 'function') window.kcOpenAdmin();
    else window.dispatchEvent(new CustomEvent('kc:admin-open'));
    window.setTimeout(() => {
      const current = document.getElementById('openAdminManager');
      if (current) { current.disabled = false; current.textContent = 'Open admin area'; }
    }, 2500);
  });
  }

  let { data: profile, error } = await supabase.from('kc_profiles').select('display_name, username, avatar_url, bio, city, region').eq('id', user.id).maybeSingle();
  if (error) {
    console.error('Profile lookup failed', error);
    document.getElementById('profileFeedback').textContent = 'Could not load your profile. Please refresh and try again.';
    return;
  }
  if (!profile) {
    const initialName = user.user_metadata?.display_name || user.email?.split('@')[0] || 'New member';
    const { data: createdProfile, error: createError } = await supabase
      .from('kc_profiles')
      .insert({ id: user.id, display_name: initialName, city: 'Kumasi', region: 'Ashanti' })
      .select('display_name, username, avatar_url, bio, city, region')
      .single();
    if (createError) {
      console.error('Profile setup failed', createError);
      document.getElementById('profileFeedback').textContent = 'Your profile needs setup. Please refresh and try again.';
      return;
    }
    profile = createdProfile;
  }
  document.getElementById('profileName').value = profile.display_name || user.user_metadata?.display_name || '';
  document.getElementById('profileUsername').value = profile.username || '';
  document.getElementById('profileBio').value = profile.bio || '';
  document.getElementById('profileCity').value = profile.city || 'Kumasi';
  document.getElementById('profileRegion').value = profile.region || 'Ashanti';
  if (profile.avatar_url) showAvatar(profile.avatar_url);
  else document.getElementById('profilePhoto').textContent = initials(profile.display_name || user.email);

  page.insertAdjacentHTML('beforeend', '<section class="profile-card account-session-card"><h2>Account</h2><p>Signed in as ' + escapeHTML(user.email) + '</p><button class="profile-save" id="profileSignOut" type="button">Log out</button><p class="profile-feedback" id="signOutFeedback" aria-live="polite"></p></section>');
  document.getElementById('profileSignOut').addEventListener('click', async () => {
    const button = document.getElementById('profileSignOut');
    const feedback = document.getElementById('signOutFeedback');
    button.disabled = true;
    button.textContent = 'Logging out…';
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      feedback.textContent = 'Could not log out. Please try again.';
      button.disabled = false;
      button.textContent = 'Log out';
      return;
    }
    await refreshAccount();
    renderProfile();
  });

  document.getElementById('profileForm').addEventListener('submit', saveProfile);
}

function initials(value) {
  return String(value || 'KC').trim().split(/\s+/).slice(0,2).map(x => x[0] || '').join('').toUpperCase();
}
function showAvatar(url) {
  const photo = document.getElementById('profilePhoto');
  if (!photo || !url) return;
  const image = document.createElement('img');
  const separator = url.includes('?') ? '&' : '?';
  image.alt = 'Your profile photo';
  image.loading = 'eager';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.onerror = () => {
    photo.textContent = 'KC';
    const status = document.getElementById('avatarStatus');
    if (status) status.textContent = 'Photo is saved, but could not be displayed. Please choose the photo again.';
  };
  image.src = url + separator + 'v=' + Date.now();
  photo.replaceChildren(image);
}
async function uploadAvatar(event) {
  let file = event.target.files?.[0];
  if (!file) return;
  const status = document.getElementById('avatarStatus');
  const photo = document.getElementById('profilePhoto');
  const isHeic = /image\/(heic|heif)/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  try {
    status.textContent = 'Photo selected. Preparing upload…';
    if (!isHeic && ['image/jpeg','image/png','image/webp'].includes(file.type)) {
      const immediatePreview = document.createElement('img');
      immediatePreview.alt = 'Selected profile photo';
      immediatePreview.src = URL.createObjectURL(file);
      photo.replaceChildren(immediatePreview);
    }
    if (isHeic) {
      status.textContent = 'Converting iPhone photo…';
      const { default: heic2any } = await import('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/+esm');
      const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.88 });
      file = Array.isArray(converted) ? converted[0] : converted;
      file = new File([file], 'profile-photo.jpg', { type: 'image/jpeg', lastModified: Date.now() });
    }
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      status.textContent = 'This photo format is not supported. Choose JPG, PNG or WebP.';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      status.textContent = 'This photo is over 5 MB. Please choose a smaller image.';
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const preview = document.createElement('img');
    preview.alt = 'Selected profile photo';
    preview.src = previewUrl;
    photo.replaceChildren(preview);
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) throw new Error('Your sign-in session has expired. Please sign in again.');
    status.textContent = 'Uploading photo…';
    const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = session.user.id + '/avatar.' + extension;
    const { error: uploadError } = await supabase.storage.from('kc-avatars').upload(path, file, { upsert: true, contentType: file.type, cacheControl: '0' });
    if (uploadError) throw uploadError;
    const { data } = supabase.storage.from('kc-avatars').getPublicUrl(path);
    const { data: updatedRows, error: updateError } = await supabase.from('kc_profiles').update({ avatar_url: data.publicUrl, updated_at: new Date().toISOString() }).eq('id', session.user.id).select('id');
    if (updateError) throw updateError;
    if (!updatedRows?.length) throw new Error('The photo uploaded, but your profile could not be updated. Please try again.');
    showAvatar(data.publicUrl);
    status.textContent = 'Profile photo saved successfully.';
    URL.revokeObjectURL(previewUrl);
  } catch (error) {
    console.error('Profile photo upload failed', error);
    status.textContent = 'Photo upload failed: ' + (error?.message || 'Please try again.');
  } finally {
    event.target.value = '';
  }
}
async function saveProfile(event) {
  event.preventDefault();
  const button = document.getElementById('profileSave');
  const feedback = document.getElementById('profileFeedback');
  button.disabled = true;
  feedback.textContent = 'Saving your profile…';
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) {
    feedback.textContent = 'Your session has expired. Please sign in again.';
    button.disabled = false;
    return;
  }
  const updates = {
    display_name: document.getElementById('profileName').value.trim(),
    username: document.getElementById('profileUsername').value.trim().toLowerCase() || null,
    bio: document.getElementById('profileBio').value.trim(),
    city: document.getElementById('profileCity').value.trim(),
    region: document.getElementById('profileRegion').value.trim(),
    updated_at: new Date().toISOString()
  };
  const { error } = await supabase.from('kc_profiles').update(updates).eq('id', user.id);
  button.disabled = false;
  if (error) {
    feedback.textContent = error.code === '23505' ? 'That username is already taken. Try another one.' : error.message;
    return;
  }
  accountButton.textContent = updates.display_name || user.email.split('@')[0];
  feedback.textContent = 'Profile saved successfully.';
}

window.addEventListener('kc:profile-open', renderProfile);
supabase.auth.onAuthStateChange(() => { refreshAccount(); });
await refreshAccount();
