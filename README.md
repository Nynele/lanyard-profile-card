# Standalone YouTube Music Synced Lyrics Widget 🎵

A premium, Apple-inspired glassmorphic player widget that displays your real-time **YouTube Music** playback status and synchronizes it with **live scrolling karaoke-style lyrics** powered by LRCLIB.

Ideal for displaying on your personal portfolio or linking from your **GitHub Profile README**.

Built using **React, TypeScript, Vite**, and styled with clean, custom, fluid **Apple-style CSS**.

---

## ✨ Features

*   **Apple Music-Style Lyrics Visualizer:**
    *   Queries **LRCLIB** (free open-source synced lyrics database) using clean metadata.
    *   Parses `.lrc` timestamp logs on the client.
    *   **Depth-of-field effect:** Highlights the active lyric line in crisp white with a soft text glow, while blurring (`filter: blur(1.5px)`) and reducing the opacity of inactive lines.
    *   Falls back to plain text scrollable lyrics or a placeholder vinyl spin animation if no lyrics are found.
*   **iOS-Style Squircle Artwork:** Rounded squircle cover art with a soft breathing scale animation (`scale(1)` to `scale(1.03)`).
*   **Performance Optimized:**
    *   **In-Memory Lyrics Cache:** Caches lyrics by `artist - track` to resolve lyrics instantly in 0ms without re-fetching.
    *   **Functional State Updaters:** Prevents redundant network requests to LRCLIB when Lanyard sends progress timestamp updates every second.
    *   **Preconnect Resource Hints:** Uses `<link rel="preconnect">` and `dns-prefetch` inside `index.html` to establish early TLS handshakes, shaving 100ms - 300ms off load times.
*   **Real-time WebSocket Sync:** Connects to Lanyard WebSocket API to sync track details, cover art, and progress timeline.

---

## 🛠️ Installation & Setup

1.  **Clone this repository:**
    ```bash
    git clone https://github.com/Nynele/lanyard-profile-card.git
    cd lanyard-profile-card
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Run the local development server:**
    ```bash
    npm run dev
    ```

---

## ⚙️ Configuration

To connect this widget to your own Discord account:

1.  Open [`src/App.tsx`](file:///K:/PROGRAMACION/WEBS%20-%20IA/github%20repo/lanyard-profile-card/src/App.tsx).
2.  Replace the `DISCORD_USER_ID` constant with your Discord account ID:
    ```typescript
    const DISCORD_USER_ID = "YOUR_DISCORD_ID";
    ```
    *(To obtain your ID, enable Developer Mode in Discord under **Settings > Advanced**, right-click your avatar, and click **Copy User ID**).*

---

## 🚀 How to Embed in your GitHub README

Since GitHub README files do not support direct JavaScript execution or dynamic iframes, you can add a beautiful card to your profile linking to your hosted widget:

### Option A: Clean Markdown Badge
Add this to your `README.md` to show a beautiful badge pointing to your live widget:
```markdown
[![Listening to YouTube Music](https://img.shields.io/badge/YouTube_Music-Live_Lyrics-red?style=for-the-badge&logo=youtube-music&logoColor=white)](https://your-deployed-widget-url.com)
```

### Option B: Centered Preview Card
Use a styled banner pointing to your live page:
```html
<a href="https://your-deployed-widget-url.com" target="_blank">
  <img src="https://github.com/Nynele/lanyard-profile-card/raw/main/public/preview-banner.png" alt="Live YouTube Music Synced Lyrics" width="480" />
</a>
```

### Option C: Replit Dynamic SVG Widget
If you deploy this project on **Replit**, the server will host the static player page and generate a dynamic SVG image on the fly. 

To embed the live player directly in your GitHub README, copy and paste this code (replacing the URL with your Replit address):
```markdown
[![Now Playing](https://your-replit-url.replit.app/api/lyrics)](https://nynele.github.io/lanyard-profile-card/)
```
*(This will fetch your Lanyard status, fetch LRCLIB, parse the lyrics, and output the active verses with Apple’s signature blur and text glow effect dynamically!)*

---

## 🔍 How It Works Under the Hood

### 1. Real-time WebSocket Protocol
The dashboard communicates directly with Lanyard's API via a heartbeat-driven WebSocket. It handles:
*   Initial handshakes (`op: 1 Hello`) and heartbeats (`op: 3`) to prevent connections from idling.
*   Subscription messages (`op: 2`) targeting a specific Discord ID.
*   State synchronization on updates (`INIT_STATE` and `PRESENCE_UPDATE`), meaning changes in your status or songs update the dashboard in less than a second.

### 2. YouTube Music Metadata Cleaning
Unlike Spotify, YouTube Music activity details on Discord often contain music video suffixes like `(Official Video)` or `[Official Audio]`. To ensure high search match rates in LRCLIB:
*   The title is parsed using a clean-up regular expression that strips video/audio attributes.
*   The artist is separated from track details by splitting on the ` - ` delimiter.

```typescript
title = parts[1]
  .replace(/\(Official Video\)|\(Official Audio\)|\[Official Video\]|\[Official Audio\]|\(Official Music Video\)/gi, "")
  .trim();
```

### 3. LRC Synced Timer & Smooth Scrolling
*   The app parses the `.lrc` text into timestamps (in seconds) and text lines.
*   A `setInterval` timer keeps track of the song's current progress based on Lanyard's timestamp start value.
*   An active lyric finder keeps track of the current line index and centers it vertically within the viewport using a smooth DOM scroll animation:
```typescript
container.scrollTo({
  top: activeLineTop - containerHeight / 2 + activeLineHeight / 2,
  behavior: "smooth",
});
```

---

## 📂 Project Structure

```text
lanyard-profile-card/
├── public/                 # Static assets
├── src/
│   ├── components/         # React UI modules
│   │   └── MusicLyrics.tsx    # Synced lyrics player & LRCLIB searcher
│   ├── hooks/
│   │   └── useLanyard.ts   # WebSocket handler hook
│   ├── App.css             # Fluid premium dark theme glassmorphic styles
│   ├── App.tsx             # Main coordinator component
│   ├── index.css           # Global typography and reset values
│   └── main.tsx            # React entrypoint
├── index.html              # HTML shell
├── package.json            # Dependencies and npm scripts
└── tsconfig.json           # TypeScript configuration compiler flags
```

---

## 🚀 Technologies Used

*   [React](https://react.dev/) - UI design library
*   [TypeScript](https://www.typescriptlang.org/) - Typed code reliability
*   [Vite](https://vitejs.dev/) - Next-generation bundler
*   [Lanyard API](https://github.com/Phineas/lanyard) - Live status WebSocket gateway
*   [LRCLIB](https://lrclib.net/) - Open-source lyrics database
*   [Lucide React](https://lucide.dev/) - Modern icons pack
