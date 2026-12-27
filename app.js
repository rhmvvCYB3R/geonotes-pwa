const STORAGE_KEY = 'geonotes_items';
const $ = (id) => document.getElementById(id);

let photoData = null;
let locationText = '';
let cameraStream = null;

// --- Storage helpers ---

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveNotes(notes) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// --- Routing between the 3 views ---

function showView() {
  const hash = location.hash || '#notes';
  if (hash !== '#add') stopCamera();

  document.querySelectorAll('.view').forEach((v) => { v.hidden = true; });
  const name = hash === '#add' || hash === '#info' ? hash.slice(1) : 'notes';
  $(`view-${name}`).hidden = false;

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.view === name);
  });

  if (name === 'notes') renderNotes();
  if (name === 'info') renderInfo();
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
    </article>
  `).join('');
}

function renderInfo() {
  $('info-status').textContent = navigator.onLine ? 'Online' : 'Offline';
  $('info-count').textContent = loadNotes().length;
}

// --- Native feature 1: Camera (MediaDevices API) ---

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    $('camera-status').textContent = 'Camera is not supported in this browser.';
    return;
  }

  try {
    // Prefer rear camera on mobile, fall back to default webcam on desktop
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: true }));

    $('camera-video').srcObject = cameraStream;
    $('camera-video').hidden = false;
    $('btn-snap').hidden = false;
    $('camera-status').textContent = 'Camera active. Click "Take Photo".';
  } catch {
    $('camera-status').textContent = 'Camera permission denied or no camera found.';
  }
}

function stopCamera() {
  cameraStream?.getTracks().forEach((t) => t.stop());
  cameraStream = null;
  $('camera-video').srcObject = null;
  $('camera-video').hidden = true;
  $('btn-snap').hidden = true;
}

function takePhoto() {
  const video = $('camera-video');
  const canvas = $('camera-canvas');
  if (!cameraStream || !video.videoWidth) return;

  // Resize photo to 400px width so it fits easily in localStorage
  const scale = Math.min(1, 400 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

  photoData = canvas.toDataURL('image/jpeg', 0.7);
  $('photo-preview').src = photoData;
  $('photo-preview').hidden = false;
  $('camera-status').textContent = 'Photo captured.';
  stopCamera();
}

// --- Native feature 2: Geolocation API ---

function getLocation() {
  if (!('geolocation' in navigator)) {
    $('location-status').textContent = 'Geolocation is not supported.';
    return;
  }

  $('btn-location').disabled = true;
  $('location-status').textContent = 'Getting coordinates...';

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const lat = coords.latitude.toFixed(5);
      const lng = coords.longitude.toFixed(5);
      locationText = `${lat}, ${lng}`;
      $('btn-location').disabled = false;

      if (!navigator.onLine) {
        $('location-status').textContent = `Coordinates: ${locationText} (offline)`;
        return;
      }

      // Convert GPS coordinates to a readable place name via OpenStreetMap
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        const a = data.address || {};
        const place = [a.road, a.city || a.town || a.village, a.country].filter(Boolean).join(', ');
        if (place) locationText = place;
      } catch {
        // Keep raw coordinates if the lookup fails
      }

      $('location-status').textContent = `Location: ${locationText}`;
    },
    () => {
      $('btn-location').disabled = false;
      $('location-status').textContent = 'Could not get location. Check permissions.';
    }
  );
}

// --- Online / offline status & events ---

function updateOnlineStatus() {
  $('offline-banner').hidden = navigator.onLine;
  if (!$('view-info').hidden) renderInfo();
}

$('note-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const notes = loadNotes();
  notes.unshift({
    id: String(Date.now()),
    title: $('note-title').value.trim(),
    body: $('note-body').value.trim(),
    photo: photoData,
    location: locationText,
    createdAt: Date.now(),
  });

  saveNotes(notes);
  $('note-form').reset();
  photoData = null;
  locationText = '';
  $('photo-preview').hidden = true;
  $('camera-status').textContent = '';
  $('location-status').textContent = 'No location attached.';
  location.hash = '#notes';
});

$('notes-list').addEventListener('click', (e) => {
  const id = e.target.dataset.delete;
  if (id) {
    saveNotes(loadNotes().filter((n) => n.id !== id));
    renderNotes();
  }
});

$('btn-camera').addEventListener('click', openCamera);
$('btn-snap').addEventListener('click', takePhoto);
$('btn-location').addEventListener('click', getLocation);
$('btn-clear').addEventListener('click', () => {
  if (confirm('Delete all notes?')) {
    localStorage.removeItem(STORAGE_KEY);
    renderInfo();
  }
});

window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
window.addEventListener('hashchange', showView);

// Register Service Worker for offline mode
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}

updateOnlineStatus();
showView();
