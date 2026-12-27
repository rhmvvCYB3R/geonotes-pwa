const STORAGE_KEY = 'geonotes_items';

let photoData = null;
let locationText = '';
let cameraStream = null;

function byId(id) {
  return document.getElementById(id);
}

// Read and save notes in localStorage
function loadNotes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [];
}

function saveNotes(notes) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

// Prevent HTML tags in user text
function cleanText(text) {
  return String(text || '').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Switch between the 3 views (#notes, #add, #info)
function showView() {
  let page = 'notes';
  if (location.hash === '#add') page = 'add';
  if (location.hash === '#info') page = 'info';

  if (page !== 'add') stopCamera();

  byId('view-notes').hidden = page !== 'notes';
  byId('view-add').hidden = page !== 'add';
  byId('view-info').hidden = page !== 'info';

  document.querySelectorAll('.nav-link').forEach(function (link) {
    link.classList.toggle('active', link.dataset.view === page);
  });

  if (page === 'notes') renderNotes();
  if (page === 'info') {
    byId('info-status').textContent = navigator.onLine ? 'Online' : 'Offline';
    byId('info-count').textContent = loadNotes().length;
  }
}

// Show all saved notes on the first screen
function renderNotes() {
  const notes = loadNotes();
  byId('empty-state').hidden = notes.length > 0;

  let html = '';
  for (const note of notes) {
    html += '<article class="card note-card">';
    if (note.photo) html += '<img src="' + note.photo + '" alt="Note photo">';
    html += '<h2>' + cleanText(note.title) + '</h2>';
    if (note.body) html += '<p>' + cleanText(note.body) + '</p>';
    if (note.location) html += '<p class="muted small">Location: ' + cleanText(note.location) + '</p>';
    html += '<p class="muted small">' + new Date(note.createdAt).toLocaleString() + '</p>';
    html += '<button type="button" class="btn danger" data-delete="' + note.id + '">Delete</button>';
    html += '</article>';
  }
  byId('notes-list').innerHTML = html;
}

// Native feature 1: Camera (MediaDevices API)
async function openCamera() {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
    byId('camera-video').srcObject = cameraStream;
    byId('camera-video').hidden = false;
    byId('btn-snap').hidden = false;
    byId('camera-status').textContent = 'Camera ready. Click "Take Photo".';
  } catch (err) {
    byId('camera-status').textContent = 'Camera unavailable or permission denied.';
  }
}

function stopCamera() {
  if (cameraStream) {
    for (const track of cameraStream.getTracks()) {
      track.stop();
    }
    cameraStream = null;
  }
  byId('camera-video').srcObject = null;
  byId('camera-video').hidden = true;
  byId('btn-snap').hidden = true;
}

function takePhoto() {
  const video = byId('camera-video');
  const canvas = byId('camera-canvas');
  if (!cameraStream || !video.videoWidth) return;

  // Resize photo to 400px wide so it stays small in localStorage
  const scale = Math.min(1, 400 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

  photoData = canvas.toDataURL('image/jpeg', 0.7);
  byId('photo-preview').src = photoData;
  byId('photo-preview').hidden = false;
  byId('camera-status').textContent = 'Photo captured.';
  stopCamera();
}

// Native feature 2: Geolocation API + OpenStreetMap address lookup
function getLocation() {
  if (!navigator.geolocation) {
    byId('location-status').textContent = 'Geolocation not supported.';
    return;
  }

  byId('location-status').textContent = 'Getting location...';

  navigator.geolocation.getCurrentPosition(
    async function (pos) {
      const lat = pos.coords.latitude.toFixed(5);
      const lng = pos.coords.longitude.toFixed(5);
      locationText = lat + ', ' + lng;

      // When online, convert coordinates to an address via OpenStreetMap
      if (navigator.onLine) {
        try {
          const url = 'https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lng;
          const res = await fetch(url);
          const data = await res.json();
          if (data.display_name) locationText = data.display_name;
        } catch (err) {
          // If lookup fails, keep the GPS coordinates
        }
      }

      byId('location-status').textContent = 'Location: ' + locationText;
    },
    function () {
      byId('location-status').textContent = 'Could not get location.';
    }
  );
}

// Save a new note from the form
byId('note-form').addEventListener('submit', function (event) {
  event.preventDefault();

  const notes = loadNotes();
  notes.unshift({
    id: String(Date.now()),
    title: byId('note-title').value.trim(),
    body: byId('note-body').value.trim(),
    photo: photoData,
    location: locationText,
    createdAt: Date.now(),
  });
  saveNotes(notes);

  byId('note-form').reset();
  photoData = null;
  locationText = '';
  byId('photo-preview').hidden = true;
  byId('camera-status').textContent = '';
  byId('location-status').textContent = 'No location attached.';
  location.hash = '#notes';
});

// Delete a single note when its Delete button is clicked
byId('notes-list').addEventListener('click', function (event) {
  const id = event.target.dataset.delete;
  if (!id) return;

  const updated = loadNotes().filter(function (note) {
    return note.id !== id;
  });
  saveNotes(updated);
  renderNotes();
});

// Button click handlers
byId('btn-camera').addEventListener('click', openCamera);
byId('btn-snap').addEventListener('click', takePhoto);
byId('btn-location').addEventListener('click', getLocation);
byId('btn-clear').addEventListener('click', function () {
  if (confirm('Delete all notes?')) {
    localStorage.removeItem(STORAGE_KEY);
    showView();
  }
});

// Show or hide the offline banner when connection changes
function updateOnlineStatus() {
  byId('offline-banner').hidden = navigator.onLine;
  if (!byId('view-info').hidden) showView();
}

window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
window.addEventListener('hashchange', showView);

// Register Service Worker for offline mode
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js');
  });
}

updateOnlineStatus();
showView();
