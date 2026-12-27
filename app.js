const STORAGE_KEY = 'geonotes_items';
const $ = (id) => document.getElementById(id);

let photoData = null;
let locationData = null;
let cameraStream = null;
let installPrompt = null;

// --- Helpers ---

function loadNotes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch {
    alert('Could not save note. Browser storage may be full.');
    return false;
  }
}

// Escape user text before inserting into HTML templates
function esc(text) {
  return String(text || '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function formatDate(ts) {
  return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// --- Views & routing ---

function handleRoute() {
  const hash = location.hash || '#notes';
  if (!hash.startsWith('#add')) stopCamera();

  document.querySelectorAll('.view').forEach((v) => { v.hidden = true; });

  let tab = 'notes';
  if (hash === '#add') {
    $('view-add').hidden = false;
    tab = 'add';
  } else if (hash === '#info') {
    $('view-info').hidden = false;
    tab = 'info';
    renderInfo();
  } else if (hash.startsWith('#detail/')) {
    $('view-detail').hidden = false;
    renderDetail(hash.slice(8));
  } else {
    $('view-notes').hidden = false;
    renderNotes();
  }

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.view === tab);
  });
}

function renderNotes() {
  const q = $('search-input').value.trim().toLowerCase();
  const notes = loadNotes().filter((n) =>
    !q || `${n.title} ${n.body} ${n.location?.label || ''}`.toLowerCase().includes(q)
  );

  $('empty-state').hidden = notes.length > 0;
  $('notes-list').innerHTML = notes.map((n) => `
    <a href="#detail/${esc(n.id)}" class="note-card">
      ${n.photo ? `<img src="${n.photo}" alt="${esc(n.title)}" class="note-thumb" loading="lazy">` : ''}
      <div class="note-card-body">
        <h2 class="note-card-title">${esc(n.title)}</h2>
        ${n.body ? `<p class="note-card-excerpt">${esc(n.body)}</p>` : ''}
        <div class="note-meta">
          <span>${formatDate(n.createdAt)}</span>
          ${n.location ? `<span>Location: ${esc(n.location.label)}</span>` : ''}
        </div>
      </div>
    </a>
  `).join('');
}

function renderDetail(id) {
  const note = loadNotes().find((n) => n.id === id);
  if (!note) {
    $('detail-content').innerHTML = '<p>Note not found.</p>';
    return;
  }

  const mapUrl = note.location
    ? `https://www.openstreetmap.org/?mlat=${note.location.lat}&mlon=${note.location.lng}#map=16/${note.location.lat}/${note.location.lng}`
    : '';

  $('detail-content').innerHTML = `
    ${note.photo ? `<img src="${note.photo}" alt="${esc(note.title)}" class="detail-photo">` : ''}
    <h1>${esc(note.title)}</h1>
    ${note.body ? `<p class="detail-body">${esc(note.body)}</p>` : ''}
    <div class="detail-meta">
      <span>Created: ${formatDate(note.createdAt)}</span>
      ${note.location ? `
        <span>Location: ${esc(note.location.label)}</span>
        <span>Coordinates: ${note.location.lat.toFixed(5)}, ${note.location.lng.toFixed(5)}</span>
      ` : ''}
    </div>
    <div class="detail-actions">
      ${note.location && navigator.onLine ? `<a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Open on Map</a>` : ''}
      <button type="button" id="btn-delete-note" class="btn btn-danger-outline">Delete Note</button>
    </div>
  `;

  $('btn-delete-note').addEventListener('click', () => {
    if (confirm('Delete this note?')) {
      saveNotes(loadNotes().filter((n) => n.id !== note.id));
      location.hash = '#notes';
    }
  });
}

function renderInfo() {
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  $('info-connection').textContent = navigator.onLine ? 'Online' : 'Offline';
  $('info-count').textContent = loadNotes().length;
  $('info-storage').textContent = `${(new Blob([raw]).size / 1024).toFixed(1)} KB`;
}

// --- Native feature 1: Camera (MediaDevices API) ---

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    $('camera-status').textContent = 'Camera not supported. Use "Upload Image" instead.';
    return;
  }

  $('camera-status').textContent = 'Starting camera...';
  try {
    // Try rear camera first on phones, fall back to any webcam on desktop
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: true }));

    $('camera-video').srcObject = cameraStream;
    $('camera-video').hidden = false;
    $('btn-open-camera').hidden = true;
    $('btn-take-photo').hidden = false;
    $('btn-close-camera').hidden = false;
    $('camera-status').textContent = 'Camera ready. Click "Take Photo".';
  } catch {
    $('camera-status').textContent = 'Camera access denied or unavailable. Use "Upload Image".';
  }
}

function stopCamera() {
  cameraStream?.getTracks().forEach((t) => t.stop());
  cameraStream = null;
  $('camera-video').srcObject = null;
  $('camera-video').hidden = true;
  $('btn-open-camera').hidden = false;
  $('btn-take-photo').hidden = true;
  $('btn-close-camera').hidden = true;
}

// Resize image to max 480px width and compress as JPEG for localStorage
function compressImage(src, w, h) {
  const scale = w > 480 ? 480 / w : 1;
  const canvas = $('camera-canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

function setPhoto(dataUrl, msg) {
  photoData = dataUrl;
  $('photo-preview').src = dataUrl || '';
  $('photo-preview-wrap').hidden = !dataUrl;
  $('camera-status').textContent = msg;
  if (!dataUrl) $('photo-file-input').value = '';
}

function takePhoto() {
  const video = $('camera-video');
  if (!cameraStream || !video.videoWidth) return;
  setPhoto(compressImage(video, video.videoWidth, video.videoHeight), 'Photo captured.');
  stopCamera();
}

function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => setPhoto(compressImage(img, img.width, img.height), 'Image attached.');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// --- Native feature 2: Geolocation API ---

async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  const a = data.address || {};
  const parts = [a.road || a.neighbourhood, a.city || a.town || a.village, a.country].filter(Boolean);
  return parts.length ? parts.join(', ') : data.display_name;
}

function getLocation() {
  if (!('geolocation' in navigator)) {
    $('location-status').textContent = 'Geolocation is not supported in this browser.';
    return;
  }

  $('btn-get-location').disabled = true;
  $('location-status').textContent = 'Getting GPS coordinates...';

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const { latitude: lat, longitude: lng } = coords;
      const label = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      locationData = { lat, lng, label };
      $('btn-clear-location').hidden = false;
      $('btn-get-location').disabled = false;

      if (!navigator.onLine) {
        $('location-status').textContent = `Saved coordinates: ${label} (offline).`;
        return;
      }

      $('location-status').textContent = `Coordinates found (${label}). Looking up address...`;
      try {
        const place = await reverseGeocode(lat, lng);
        if (place && locationData) {
          locationData.label = place;
          $('location-status').textContent = `Location: ${place}`;
        }
      } catch {
        $('location-status').textContent = `Location: ${label}`;
      }
    },
    (err) => {
      $('btn-get-location').disabled = false;
      $('location-status').textContent = err.code === err.PERMISSION_DENIED
        ? 'Location permission denied.'
        : 'Unable to get your location.';
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function clearLocation() {
  locationData = null;
  $('btn-clear-location').hidden = true;
  $('location-status').textContent = 'No location attached.';
}

// --- Connection status & events ---

function updateConnectionStatus() {
  const online = navigator.onLine;
  $('offline-banner').hidden = online;
  $('connection-badge').textContent = online ? 'Online' : 'Offline';
  $('connection-badge').className = `status-badge ${online ? 'online' : 'offline'}`;
  if (!$('view-info').hidden) renderInfo();
}

$('note-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('note-title').value.trim();
  if (!title) return;

  const notes = loadNotes();
  notes.unshift({
    id: String(Date.now()),
    title,
    body: $('note-body').value.trim(),
    photo: photoData,
    location: locationData,
    createdAt: Date.now(),
  });

  if (saveNotes(notes)) {
    $('note-form').reset();
    stopCamera();
    setPhoto(null, '');
    clearLocation();
    location.hash = '#notes';
  }
});

$('search-input').addEventListener('input', renderNotes);
$('btn-open-camera').addEventListener('click', openCamera);
$('btn-take-photo').addEventListener('click', takePhoto);
$('btn-close-camera').addEventListener('click', () => { stopCamera(); $('camera-status').textContent = ''; });
$('photo-file-input').addEventListener('change', handleFileUpload);
$('btn-remove-photo').addEventListener('click', () => setPhoto(null, ''));
$('btn-get-location').addEventListener('click', getLocation);
$('btn-clear-location').addEventListener('click', clearLocation);

$('btn-clear-all').addEventListener('click', () => {
  if (confirm('Delete all saved notes?')) {
    localStorage.removeItem(STORAGE_KEY);
    renderInfo();
  }
});

// Optional in-app install button
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('btn-install').hidden = false;
});

$('btn-install').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('btn-install').hidden = true;
});

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
window.addEventListener('hashchange', handleRoute);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}

updateConnectionStatus();
handleRoute();
