// Storage key used in localStorage
const STORAGE_KEY = 'geonotes_items';

// Temporary state for the "New Note" form
let currentPhotoData = null;
let currentLocation = null;
let cameraStream = null;
let deferredInstallPrompt = null;

// Cached DOM elements
const views = {
  notes: document.getElementById('view-notes'),
  add: document.getElementById('view-add'),
  detail: document.getElementById('view-detail'),
  info: document.getElementById('view-info'),
};

const navLinks = document.querySelectorAll('.nav-link');
const offlineBanner = document.getElementById('offline-banner');
const connectionBadge = document.getElementById('connection-badge');

// Notes list view elements
const notesListEl = document.getElementById('notes-list');
const emptyStateEl = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');

// Add form elements
const noteForm = document.getElementById('note-form');
const titleInput = document.getElementById('note-title');
const bodyInput = document.getElementById('note-body');

// Camera elements
const btnOpenCamera = document.getElementById('btn-open-camera');
const btnTakePhoto = document.getElementById('btn-take-photo');
const btnCloseCamera = document.getElementById('btn-close-camera');
const photoFileInput = document.getElementById('photo-file-input');
const cameraVideo = document.getElementById('camera-video');
const cameraCanvas = document.getElementById('camera-canvas');
const photoPreviewWrap = document.getElementById('photo-preview-wrap');
const photoPreview = document.getElementById('photo-preview');
const btnRemovePhoto = document.getElementById('btn-remove-photo');
const cameraStatus = document.getElementById('camera-status');

// Geolocation elements
const btnGetLocation = document.getElementById('btn-get-location');
const btnClearLocation = document.getElementById('btn-clear-location');
const locationStatus = document.getElementById('location-status');

// Detail & info elements
const detailContent = document.getElementById('detail-content');
const infoConnection = document.getElementById('info-connection');
const infoCount = document.getElementById('info-count');
const infoStorage = document.getElementById('info-storage');
const btnInstall = document.getElementById('btn-install');
const btnClearAll = document.getElementById('btn-clear-all');

// --- Local storage helpers ---

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('Failed to read notes from localStorage:', err);
    return [];
  }
}

function saveNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (err) {
    alert('Could not save note. Local storage might be full.');
    console.error('Failed to save notes:', err);
    return false;
  }
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

// --- Routing between views ---

function handleRoute() {
  const hash = window.location.hash || '#notes';

  // Turn off the camera if the user navigates away from the form
  if (!hash.startsWith('#add')) {
    stopCamera();
  }

  Object.values(views).forEach((section) => {
    section.hidden = true;
  });

  let activeTab = 'notes';

  if (hash === '#add') {
    views.add.hidden = false;
    activeTab = 'add';
  } else if (hash === '#info') {
    views.info.hidden = false;
    activeTab = 'info';
    renderInfo();
  } else if (hash.startsWith('#detail/')) {
    const noteId = hash.replace('#detail/', '');
    views.detail.hidden = false;
    activeTab = 'notes';
    renderDetail(noteId);
  } else {
    views.notes.hidden = false;
    activeTab = 'notes';
    renderNotes();
  }

  navLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.view === activeTab);
  });
}

// --- View 1: Notes list ---

function renderNotes() {
  const notes = loadNotes();
  const query = searchInput.value.trim().toLowerCase();

  const filtered = notes.filter((note) => {
    if (!query) return true;
    const text = [
      note.title,
      note.body,
      note.location ? note.location.label : '',
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(query);
  });

  notesListEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyStateEl.hidden = false;
    return;
  }

  emptyStateEl.hidden = true;

  filtered.forEach((note) => {
    const card = document.createElement('a');
    card.href = `#detail/${note.id}`;
    card.className = 'note-card';

    if (note.photo) {
      const img = document.createElement('img');
      img.src = note.photo;
      img.alt = note.title;
      img.className = 'note-thumb';
      img.loading = 'lazy';
      card.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'note-card-body';

    const title = document.createElement('h2');
    title.className = 'note-card-title';
    title.textContent = note.title;
    body.appendChild(title);

    if (note.body) {
      const excerpt = document.createElement('p');
      excerpt.className = 'note-card-excerpt';
      excerpt.textContent = note.body;
      body.appendChild(excerpt);
    }

    const meta = document.createElement('div');
    meta.className = 'note-meta';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formatDate(note.createdAt);
    meta.appendChild(dateSpan);

    if (note.location) {
      const locSpan = document.createElement('span');
      locSpan.textContent = `Location: ${note.location.label}`;
      meta.appendChild(locSpan);
    }

    body.appendChild(meta);
    card.appendChild(body);
    notesListEl.appendChild(card);
  });
}

// --- View 3: Single note detail ---

function renderDetail(noteId) {
  const notes = loadNotes();
  const note = notes.find((item) => item.id === noteId);

  detailContent.innerHTML = '';

  if (!note) {
    const msg = document.createElement('p');
    msg.textContent = 'Note not found.';
    detailContent.appendChild(msg);
    return;
  }

  if (note.photo) {
    const img = document.createElement('img');
    img.src = note.photo;
    img.alt = note.title;
    img.className = 'detail-photo';
    detailContent.appendChild(img);
  }

  const heading = document.createElement('h1');
  heading.textContent = note.title;
  detailContent.appendChild(heading);

  if (note.body) {
    const body = document.createElement('p');
    body.className = 'detail-body';
    body.textContent = note.body;
    detailContent.appendChild(body);
  }

  const meta = document.createElement('div');
  meta.className = 'detail-meta';

  const dateLine = document.createElement('span');
  dateLine.textContent = `Created: ${formatDate(note.createdAt)}`;
  meta.appendChild(dateLine);

  if (note.location) {
    const locLine = document.createElement('span');
    locLine.textContent = `Location: ${note.location.label}`;
    meta.appendChild(locLine);

    const coordsLine = document.createElement('span');
    coordsLine.textContent = `Coordinates: ${note.location.lat.toFixed(5)}, ${note.location.lng.toFixed(5)}`;
    meta.appendChild(coordsLine);
  }

  detailContent.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'detail-actions';

  if (note.location && navigator.onLine) {
    const mapLink = document.createElement('a');
    mapLink.href = `https://www.openstreetmap.org/?mlat=${note.location.lat}&mlon=${note.location.lng}#map=16/${note.location.lat}/${note.location.lng}`;
    mapLink.target = '_blank';
    mapLink.rel = 'noopener noreferrer';
    mapLink.className = 'btn btn-secondary';
    mapLink.textContent = 'Open on Map';
    actions.appendChild(mapLink);
  }

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'btn btn-danger-outline';
  deleteBtn.textContent = 'Delete Note';
  deleteBtn.addEventListener('click', () => {
    if (confirm('Delete this note?')) {
      const updated = loadNotes().filter((item) => item.id !== note.id);
      saveNotes(updated);
      window.location.hash = '#notes';
    }
  });
  actions.appendChild(deleteBtn);

  detailContent.appendChild(actions);
}

// --- View 4: Info & status ---

function renderInfo() {
  const notes = loadNotes();
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  const sizeKb = (new Blob([raw]).size / 1024).toFixed(1);

  infoConnection.textContent = navigator.onLine ? 'Online' : 'Offline';
  infoCount.textContent = String(notes.length);
  infoStorage.textContent = `${sizeKb} KB`;
}

// --- Native feature 1: Camera (MediaDevices API) ---

async function openCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraStatus.textContent = 'Camera API is not supported in this browser. Use "Upload Image" instead.';
    return;
  }

  cameraStatus.textContent = 'Starting camera...';

  try {
    // Prefer rear camera on mobile, fall back to default webcam on desktop
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
    } catch {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }

    cameraVideo.srcObject = cameraStream;
    cameraVideo.hidden = false;
    btnOpenCamera.hidden = true;
    btnTakePhoto.hidden = false;
    btnCloseCamera.hidden = false;
    cameraStatus.textContent = 'Camera ready. Click "Take Photo" to capture.';
  } catch (err) {
    cameraStatus.textContent = 'Could not access camera. Check permissions or use "Upload Image".';
    console.error('Camera error:', err);
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
  cameraVideo.srcObject = null;
  cameraVideo.hidden = true;
  btnOpenCamera.hidden = false;
  btnTakePhoto.hidden = true;
  btnCloseCamera.hidden = true;
}

function drawResizedImage(source, sourceWidth, sourceHeight) {
  const maxWidth = 480;
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
  cameraCanvas.width = Math.round(sourceWidth * scale);
  cameraCanvas.height = Math.round(sourceHeight * scale);

  const ctx = cameraCanvas.getContext('2d');
  ctx.drawImage(source, 0, 0, cameraCanvas.width, cameraCanvas.height);

  // Compress as JPEG so photos stay small inside localStorage
  return cameraCanvas.toDataURL('image/jpeg', 0.72);
}

function takePhoto() {
  if (!cameraStream || cameraVideo.videoWidth === 0) return;

  currentPhotoData = drawResizedImage(
    cameraVideo,
    cameraVideo.videoWidth,
    cameraVideo.videoHeight
  );

  showPhotoPreview(currentPhotoData);
  stopCamera();
  cameraStatus.textContent = 'Photo captured.';
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      currentPhotoData = drawResizedImage(img, img.width, img.height);
      showPhotoPreview(currentPhotoData);
      cameraStatus.textContent = 'Image attached.';
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function showPhotoPreview(dataUrl) {
  photoPreview.src = dataUrl;
  photoPreviewWrap.hidden = false;
}

function removePhoto() {
  currentPhotoData = null;
  photoPreview.src = '';
  photoPreviewWrap.hidden = true;
  photoFileInput.value = '';
  cameraStatus.textContent = '';
}

// --- Native feature 2: Geolocation API ---

async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Geocoding request failed');
  }

  const data = await response.json();
  const addr = data.address || {};
  const parts = [
    addr.road || addr.neighbourhood,
    addr.city || addr.town || addr.village,
    addr.country,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : data.display_name;
}

function getLocation() {
  if (!('geolocation' in navigator)) {
    locationStatus.textContent = 'Geolocation is not supported by this browser.';
    return;
  }

  btnGetLocation.disabled = true;
  locationStatus.textContent = 'Getting your GPS coordinates...';

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      const coordsText = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      currentLocation = { lat, lng, label: coordsText };
      btnClearLocation.hidden = false;
      btnGetLocation.disabled = false;

      if (!navigator.onLine) {
        locationStatus.textContent = `Saved coordinates: ${coordsText} (offline, address lookup skipped).`;
        return;
      }

      locationStatus.textContent = `Coordinates found (${coordsText}). Looking up address...`;

      try {
        const placeName = await reverseGeocode(lat, lng);
        if (placeName && currentLocation) {
          currentLocation.label = placeName;
          locationStatus.textContent = `Location: ${placeName}`;
        }
      } catch {
        locationStatus.textContent = `Location: ${coordsText} (could not fetch street name).`;
      }
    },
    (err) => {
      btnGetLocation.disabled = false;
      if (err.code === err.PERMISSION_DENIED) {
        locationStatus.textContent = 'Location permission was denied.';
      } else {
        locationStatus.textContent = 'Unable to get your current location.';
      }
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function clearLocation() {
  currentLocation = null;
  btnClearLocation.hidden = true;
  locationStatus.textContent = 'No location attached.';
}

// --- Form submission ---

function resetForm() {
  noteForm.reset();
  stopCamera();
  removePhoto();
  clearLocation();
}

noteForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const title = titleInput.value.trim();
  if (!title) return;

  const newNote = {
    id: String(Date.now()),
    title,
    body: bodyInput.value.trim(),
    photo: currentPhotoData,
    location: currentLocation,
    createdAt: Date.now(),
  };

  const notes = loadNotes();
  notes.unshift(newNote);

  if (saveNotes(notes)) {
    resetForm();
    window.location.hash = '#notes';
  }
});

// --- Online / offline status handling ---

function updateConnectionStatus() {
  const isOnline = navigator.onLine;
  offlineBanner.hidden = isOnline;
  connectionBadge.textContent = isOnline ? 'Online' : 'Offline';
  connectionBadge.classList.toggle('online', isOnline);
  connectionBadge.classList.toggle('offline', !isOnline);

  if (!views.info.hidden) {
    renderInfo();
  }
}

// --- Event listeners ---

searchInput.addEventListener('input', renderNotes);
btnOpenCamera.addEventListener('click', openCamera);
btnTakePhoto.addEventListener('click', takePhoto);
btnCloseCamera.addEventListener('click', () => {
  stopCamera();
  cameraStatus.textContent = '';
});
photoFileInput.addEventListener('change', handleFileUpload);
btnRemovePhoto.addEventListener('click', removePhoto);
btnGetLocation.addEventListener('click', getLocation);
btnClearLocation.addEventListener('click', clearLocation);

btnClearAll.addEventListener('click', () => {
  if (confirm('Delete all saved notes? This cannot be undone.')) {
    localStorage.removeItem(STORAGE_KEY);
    renderInfo();
  }
});

// Capture the browser's install prompt so we can trigger it from the Info view
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  btnInstall.hidden = false;
});

btnInstall.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  btnInstall.hidden = true;
});

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
window.addEventListener('hashchange', handleRoute);

// Register Service Worker for offline caching
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service Worker registration failed:', err);
    });
  });
}

// Initial render
updateConnectionStatus();
handleRoute();
