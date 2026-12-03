# GeoNotes

GeoNotes is a lightweight, offline-first Progressive Web App (PWA) for saving personal notes with photos and GPS coordinates. It is built with plain HTML, CSS, and JavaScript without any external frameworks or build tools.

**Live Demo (HTTPS):** https://rhmvvcyb3r.github.io/geonotes-pwa/

## Features

- **Installable PWA:** Includes a web app manifest (`manifest.json`), app icons (`192x192` and `512x512`), theme metadata, and an optional in-app install button on the Info view.
- **Four Connected Views:**
  1. **Notes (`#notes`):** Displays all saved notes with real-time search by title, description, or location.
  2. **New Note (`#add`):** Form for creating a note with a photo from the camera and current GPS location.
  3. **Note Details (`#detail/<id>`):** Full view of a single note with its photo, coordinates, creation timestamp, external map link (when online), and delete option.
  4. **App Info (`#info`):** Shows online/offline connection status, note count, local storage usage, install option, offline capabilities summary, and a clear-data control.
- **Offline Support:** Uses a Service Worker and the Cache API for app resources, and `localStorage` for user notes. When the device loses connection, a banner appears explaining which features remain available offline.
- **Responsive Design:** Adapts from single-column mobile screens to a two-column card grid on tablets and desktops.

## Native Device Features

1. **Camera (`navigator.mediaDevices.getUserMedia`)**
   - Used in the **New Note** view so users can capture a photo directly inside the app and attach it to a note.
   - The video stream is rendered inside a `<video>` element (preferring the rear camera on mobile devices and falling back to the default webcam on desktop). Clicking **Take Photo** draws the current frame onto a `<canvas>`, resizes it to a maximum width of `480px`, and saves it as a compressed JPEG data URL. All media tracks are stopped right after capture or when leaving the view.
   - An **Upload Image** file input (`accept="image/*" capture="environment"`) is included as a fallback for devices without a webcam or denied camera permissions.

2. **Geolocation (`navigator.geolocation.getCurrentPosition`)**
   - Used in the **New Note** view to tag a note with the user's current position.
   - The app reads latitude and longitude from the device GPS/location provider. When online, it sends the coordinates to OpenStreetMap's Nominatim reverse-geocoding endpoint to display a readable street and city name. When offline, the raw GPS coordinates are still saved and displayed cleanly.

## Caching Strategies

The Service Worker (`sw.js`) applies different caching strategies depending on the resource type:

| Resource Type | Strategy | Justification |
| --- | --- | --- |
| App icons (`icons/*.png`) and `manifest.json` | **Cache First** | Static assets rarely change. Returning them straight from the cache makes repeat loads instant and avoids unnecessary network requests. |
| App Shell (`index.html`, `style.css`, `app.js`) | **Stale-While-Revalidate** | Serves the cached UI immediately so the app opens fast and works offline, while fetching updated versions in the background for the next visit. |
| Reverse-geocoding requests (`nominatim.openstreetmap.org`) | **Network First (with Cache Fallback)** | Address lookup results should be fetched fresh from the network whenever possible. If the connection drops, the Service Worker falls back to any previously cached response for those coordinates, and the UI gracefully keeps the raw GPS coordinates. |

User-created notes (text, compressed thumbnails, and location data) are persisted in `localStorage`, ensuring saved data remains available offline across all views.

## Technologies and Dependencies

- **HTML5** — semantic structure and accessible form controls
- **CSS3** — Flexbox, CSS Grid, custom properties, responsive media queries
- **JavaScript (ES6)** — hash routing, `localStorage`, MediaDevices API, Geolocation API, Service Worker API, Cache API
- **Dependencies:** None (zero runtime libraries or build dependencies)
- **External API (optional online feature):** [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/) for reverse geocoding

## Running Locally

Service Workers, Camera, and Geolocation require either HTTPS or `localhost`.

1. Clone the repository:
   ```bash
   git clone https://github.com/rhmvvCYB3R/geonotes-pwa.git
   cd geonotes-pwa
   ```
2. Start any local static HTTP server, for example with Python:
   ```bash
   python3 -m http.server 8000
   ```
   Or with Node.js:
   ```bash
   npx serve .
   ```
3. Open `http://localhost:8000` in a modern browser (Chrome, Edge, Firefox, or Safari).
4. To test offline mode, open **DevTools -> Application -> Service Workers** (or **Network**) and toggle **Offline**, then reload and navigate through the app.

## Project Structure

```text
geonotes-pwa/
├── index.html          # App markup and the four views
├── style.css           # Responsive styles and layout
├── app.js              # Routing, notes storage, camera, geolocation, offline UI
├── sw.js               # Service Worker with caching strategies
├── manifest.json       # Web App Manifest for PWA installation
├── icons/
│   ├── icon-192.png    # 192x192 app icon
│   └── icon-512.png    # 512x512 app icon
└── README.md           # Project documentation
```
