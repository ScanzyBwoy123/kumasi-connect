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
  setMode('login');
}
function closeAuth() { overlay.hidden = true; }

accountButton.addEventListener('click', openAuth);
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
        await refreshAccount();
      } else {
        message('Account created. Check your email for the confirmation link, then sign in.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      message('Signed in successfully.');
      await refreshAccount();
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

async function refreshAccount() {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  accountButton.textContent = user ? (user.user_metadata?.display_name || user.email.split('@')[0]) : 'Sign in';
  signOutButton.hidden = !user;
  authForm.hidden = !!user;
  document.querySelector('.auth-tabs').hidden = !!user;
  authTitle.textContent = user ? 'You’re connected.' : 'Your city. Your account.';
  document.querySelector('.auth-intro').textContent = user ? 'Your Kumasi Connect account is active on this device.' : 'Sign in or create an account to join your community.';
  if (user) {
    overlay.hidden = false;
    message('Signed in as ' + user.email);
  }
}
supabase.auth.onAuthStateChange(() => { refreshAccount(); });
await refreshAccount();
