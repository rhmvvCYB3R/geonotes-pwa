# GeoNotes

GeoNotes is a minimal, offline-first Progressive Web App (PWA) for saving notes with photos and GPS location. Built with plain HTML, CSS, and JavaScript with no external libraries or build tools.

**Live Demo (HTTPS):** https://rhmvvcyb3r.github.io/geonotes-pwa/

## Features

- **Installable PWA:** Uses `manifest.json` with app metadata, `display: standalone`, theme color, and `192x192` / `512x512` PNG icons.
- **Three Views:**
  1. **Notes (`#notes`):** Shows all saved notes with photos, location, date, and a delete button.
  2. **New Note (`#add`):** Form to create a note using the device camera and GPS location.
  3. **Info (`#info`):** Displays online/offline status, saved note count, offline capabilities, and a button to clear saved data.
- **Offline Support:** Uses a Service Worker (`sw.js`) and the Cache API for application files, and `localStorage` for user notes. An offline banner notifies the user when connection is lost and explains which features continue to work.
- **Responsive Layout:** Single column on mobile screens and a two-column grid on wider screens.

## Native Device Features

1. **Camera (`navigator.mediaDevices.getUserMedia`)**
   - Opens the device camera inside a `<video>` element in the **New Note** view (preferring the rear camera on mobile and falling back to the default webcam on desktop).
   - Clicking **Take Photo** draws the frame onto a `<canvas>`, resizes it to `400px` width, compresses it as JPEG (`toDataURL`), and stops the camera tracks.

2. **Geolocation (`navigator.geolocation.getCurrentPosition`)**
   - Reads the user's latitude and longitude in the **New Note** view.
   - When online, sends coordinates to OpenStreetMap's Nominatim API to get a readable street/city name. When offline, saves the raw GPS coordinates.

## Caching Strategies

The Service Worker (`sw.js`) uses a separate caching strategy for each type of resource:

| Resource Type | Strategy | Justification |
| --- | --- | --- |
| Icons (`icons/*.png`) and `manifest.json` | **Cache First** | Static assets rarely change; serving them directly from cache makes loads instant and saves bandwidth. |
| App Shell (`index.html`, `style.css`, `app.js`) | **Stale-While-Revalidate** | Serves the cached files right away for fast startup and offline use while updating them in the background for the next visit. |
| Geocoding API (`nominatim.openstreetmap.org`) | **Network First** | Tries to fetch fresh address data over the network first, falling back to a cached response if offline (otherwise the app keeps raw GPS coordinates). |

User notes are saved in `localStorage` so saved data stays available across all views offline.

## Technologies and Dependencies

- **HTML5, CSS3, Vanilla JavaScript (ES6)**
- **Dependencies:** None (no npm packages or frameworks)
- **External API (optional online feature):** OpenStreetMap Nominatim reverse geocoding

## Running Locally

Service Workers, Camera, and Geolocation require HTTPS or `localhost`.

```bash
git clone https://github.com/rhmvvCYB3R/geonotes-pwa.git
cd geonotes-pwa
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser. To test offline mode, enable **Offline** in DevTools (**Network** or **Application -> Service Workers**) and reload the page.

## Project Structure

```text
geonotes-pwa/
├── index.html          # Markup for the 3 views
├── style.css           # Minimal responsive styles
├── app.js              # Routing, localStorage, camera, geolocation, offline UI
├── sw.js               # Service Worker with 3 caching strategies
├── manifest.json       # Web App Manifest
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
└── README.md           # Documentation
```
