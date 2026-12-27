const KEY = 'geonotes_items';
const $ = (id) => document.getElementById(id);
const loadNotes = () => JSON.parse(localStorage.getItem(KEY) || '[]');
const saveNotes = (list) => localStorage.setItem(KEY, JSON.stringify(list));
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let photo = null, loc = '', stream = null;

// Switch between the 3 views (#notes, #add, #info)
function showView() {
  const name = ['#add', '#info'].includes(location.hash) ? location.hash.slice(1) : 'notes';
  if (name !== 'add') stopCamera();

  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${name}`; });
  document.querySelectorAll('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.view === name));

  if (name === 'notes') renderNotes();
  if (name === 'info') {
    $('info-status').textContent = navigator.onLine ? 'Online' : 'Offline';
    $('info-count').textContent = loadNotes().length;
  }
}

function renderNotes() {
  const notes = loadNotes();
  $('empty-state').hidden = notes.length > 0;
  $('notes-list').innerHTML = notes.map((n) => `
    <article class="card note-card">
      ${n.photo ? `<img src="${n.photo}" alt="${esc(n.title)}">` : ''}
      <h2>${esc(n.title)}</h2>
      ${n.body ? `<p>${esc(n.body)}</p>` : ''}
      ${n.location ? `<p class="muted small">Location: ${esc(n.location)}</p>` : ''}
      <p class="muted small">${new Date(n.createdAt).toLocaleString()}</p>
      <button type="button" class="btn danger" data-delete="${n.id}">Delete</button>
    </article>`).join('');
}

// Native feature 1: Camera (MediaDevices API)
async function openCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: true }));
    $('camera-video').srcObject = stream;
    $('camera-video').hidden = $('btn-snap').hidden = false;
    $('camera-status').textContent = 'Camera ready. Click "Take Photo".';
  } catch {
    $('camera-status').textContent = 'Camera unavailable or permission denied.';
  }
}

function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = $('camera-video').srcObject = null;
  $('camera-video').hidden = $('btn-snap').hidden = true;
}

function takePhoto() {
  const video = $('camera-video'), canvas = $('camera-canvas');
  if (!stream || !video.videoWidth) return;
  const scale = Math.min(1, 400 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  photo = $('photo-preview').src = canvas.toDataURL('image/jpeg', 0.7);
  $('photo-preview').hidden = false;
  $('camera-status').textContent = 'Photo captured.';
  stopCamera();
}

// Native feature 2: Geolocation API + OpenStreetMap address lookup
function getLocation() {
  if (!navigator.geolocation) return ($('location-status').textContent = 'Geolocation not supported.');
  $('location-status').textContent = 'Getting location...';
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    const lat = coords.latitude.toFixed(5), lng = coords.longitude.toFixed(5);
    loc = `${lat}, ${lng}`;
    if (navigator.onLine) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const a = (await res.json()).address || {};
        loc = [a.road, a.city || a.town || a.village, a.country].filter(Boolean).join(', ') || loc;
      } catch {}
    }
    $('location-status').textContent = `Location: ${loc}`;
  }, () => { $('location-status').textContent = 'Could not get location.'; });
}

// Form, delete, offline status & Service Worker
$('note-form').onsubmit = (e) => {
  e.preventDefault();
  saveNotes([{ id: String(Date.now()), title: $('note-title').value.trim(), body: $('note-body').value.trim(), photo, location: loc, createdAt: Date.now() }, ...loadNotes()]);
  $('note-form').reset(); photo = null; loc = '';
  $('photo-preview').hidden = true; $('camera-status').textContent = ''; $('location-status').textContent = 'No location attached.';
  location.hash = '#notes';
};

$('notes-list').onclick = (e) => { if (e.target.dataset.delete) { saveNotes(loadNotes().filter((n) => n.id !== e.target.dataset.delete)); renderNotes(); } };
$('btn-camera').onclick = openCamera;
$('btn-snap').onclick = takePhoto;
$('btn-location').onclick = getLocation;
$('btn-clear').onclick = () => { if (confirm('Delete all notes?')) { localStorage.removeItem(KEY); showView(); } };

const updateOnline = () => { $('offline-banner').hidden = navigator.onLine; if (!$('view-info').hidden) showView(); };
['online', 'offline'].forEach((ev) => window.addEventListener(ev, updateOnline));
window.addEventListener('hashchange', showView);
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));

updateOnline();
showView();
