import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Discord ID to monitor
const DISCORD_ID = "799251427839049818";

// Global cache for lyrics to avoid rate-limiting LRCLIB
const lyricsCache = new Map();

// Helper to parse LRC lyrics
const parseLRC = (lrcText) => {
  if (!lrcText) return [];
  const lines = lrcText.split("\n");
  const parsed = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;

  for (const line of lines) {
    const match = timeRegex.exec(line);
    if (match) {
      const minutes = parseInt(match[1]);
      const seconds = parseInt(match[2]);
      const milliseconds = parseInt(match[3].padEnd(3, "0"));
      const time = minutes * 60 + seconds + milliseconds / 1000;
      const text = line.replace(timeRegex, "").trim();
      parsed.push({ time, text });
    }
  }

  return parsed.sort((a, b) => a.time - b.time);
};

// Helper to escape HTML characters in SVG
const escapeXML = (str) => {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
};

// API Endpoint to serve dynamic lyrics card as SVG
app.get("/api/lyrics", async (req, res) => {
  // Set headers to prevent caching by GitHub Camo proxy
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  let songTitle = "Not Listening";
  let songArtist = "Play a song on YouTube Music";
  let coverUrl = "https://nynele.top/icon"; // fallback icon
  let progressPercent = 0;
  let prevLine = "";
  let activeLine = "No active music playing";
  let nextLine = "";
  let isPlaying = false;

  try {
    // 1. Fetch Lanyard REST presence data
    const lanyardRes = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`);
    if (lanyardRes.ok) {
      const lanyardJson = await lanyardRes.json();
      if (lanyardJson.success && lanyardJson.data) {
        const presence = lanyardJson.data;
        const ytMusic = (presence.activities || []).find(
          (act) => act.name === "YouTube Music"
        );

        if (ytMusic) {
          isPlaying = true;
          const details = ytMusic.details || "";
          const state = ytMusic.state || "";

          // Parse artist and title
          let rawArtist = "";
          let rawTitle = "";
          if (details.includes(" - ")) {
            const parts = details.split(" - ");
            rawArtist = parts[0].trim();
            rawTitle = parts[1]
              .replace(/\(Official Video\)|\(Official Audio\)|\[Official Video\]|\[Official Audio\]|\(Official Music Video\)/gi, "")
              .trim();
          } else {
            rawTitle = details || "Unknown Song";
            rawArtist = state || "Unknown Artist";
          }

          songTitle = rawTitle;
          songArtist = rawArtist;

          // Parse album/cover art url
          if (ytMusic.assets && ytMusic.assets.large_image) {
            const img = ytMusic.assets.large_image;
            if (img.startsWith("mp:external/")) {
              coverUrl = `https://media.discordapp.net/external/${img.replace("mp:external/", "")}`;
            }
          }

          // Calculate playback progress
          if (ytMusic.timestamps && ytMusic.timestamps.start) {
            const start = ytMusic.timestamps.start;
            const end = ytMusic.timestamps.end || 0;
            const now = Date.now();
            const elapsed = (now - start) / 1000;
            const duration = end ? (end - start) / 1000 : 0;

            if (duration > 0) {
              progressPercent = Math.min(100, Math.max(0, (elapsed / duration) * 100));
            }

            // 2. Fetch lyrics from LRCLIB (checking cache first)
            const cacheKey = `${songArtist.toLowerCase()} - ${songTitle.toLowerCase()}`;
            let lyricsData = lyricsCache.get(cacheKey);

            if (!lyricsData) {
              const query = encodeURIComponent(`${songArtist} ${songTitle}`);
              try {
                const lrclibRes = await fetch(`https://lrclib.net/api/search?q=${query}`);
                if (lrclibRes.ok) {
                  const results = await lrclibRes.json();
                  if (results && results.length > 0) {
                    const track = results[0];
                    lyricsData = {
                      lyrics: track.syncedLyrics ? parseLRC(track.syncedLyrics) : null,
                      plainLyrics: track.plainLyrics || null,
                    };
                  } else {
                    lyricsData = { lyrics: null, plainLyrics: null };
                  }
                } else {
                  lyricsData = { lyrics: null, plainLyrics: null };
                }
              } catch (e) {
                lyricsData = { lyrics: null, plainLyrics: null };
              }
              // Cache results
              lyricsCache.set(cacheKey, lyricsData);
            }

            // 3. Find active lyric lines
            if (lyricsData && lyricsData.lyrics && lyricsData.lyrics.length > 0) {
              const parsed = lyricsData.lyrics;
              let activeIdx = -1;

              for (let i = 0; i < parsed.length; i++) {
                if (elapsed >= parsed[i].time) {
                  activeIdx = i;
                } else {
                  break;
                }
              }

              if (activeIdx !== -1) {
                activeLine = parsed[activeIdx].text;
                prevLine = activeIdx > 0 ? parsed[activeIdx - 1].text : "";
                nextLine = activeIdx < parsed.length - 1 ? parsed[activeIdx + 1].text : "";
              } else {
                activeLine = "...";
                nextLine = parsed[0].text;
              }
            } else if (lyricsData && lyricsData.plainLyrics) {
              activeLine = "Plain lyrics available on full page";
            } else {
              activeLine = "No synced lyrics found for this song";
            }
          }
        }
      }
    }
  } catch (err) {
    console.error("Error generating SVG:", err);
  }

  // XML escaping for safety
  const cleanTitle = escapeXML(songTitle);
  const cleanArtist = escapeXML(songArtist);
  const escPrev = escapeXML(prevLine);
  const escActive = escapeXML(activeLine);
  const escNext = escapeXML(nextLine);
  const progressWidth = Math.round(progressPercent * 4.4); // 440px total width * progressPercent

  // Render SVG Response
  const svg = `<svg width="480" height="240" viewBox="0 0 480 240" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1c1c1e" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#0a0a0c" stop-opacity="0.97"/>
    </linearGradient>
    <filter id="blur-prev">
      <feGaussianBlur stdDeviation="0.8" />
    </filter>
    <filter id="blur-next">
      <feGaussianBlur stdDeviation="1.1" />
    </filter>
    <clipPath id="squircle">
      <rect x="20" y="20" width="60" height="60" rx="14" />
    </clipPath>
  </defs>

  <!-- Background Card -->
  <rect x="0.5" y="0.5" width="479" height="239" rx="20" fill="url(#bg-grad)" stroke="rgba(255, 255, 255, 0.08)"/>

  <!-- Album Art -->
  <image href="${coverUrl}" x="20" y="20" width="60" height="60" clip-path="url(#squircle)"/>

  <!-- Song Details -->
  <text x="96" y="44" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, &apos;SF Pro Display&apos;, &apos;SF Pro Text&apos;, Segoe UI, sans-serif" font-size="14" font-weight="700">${cleanTitle}</text>
  <text x="96" y="62" fill="rgba(255,255,255,0.5)" font-family="-apple-system, BlinkMacSystemFont, &apos;SF Pro Text&apos;, Segoe UI, sans-serif" font-size="12">${cleanArtist}</text>

  <!-- Progress Bar -->
  <rect x="20" y="96" width="440" height="4" rx="2" fill="rgba(255,255,255,0.1)"/>
  <rect x="20" y="96" width="${progressWidth}" height="4" rx="2" fill="#ffffff"/>

  <!-- Lyrics Container (Apple Music Blurred Style) -->
  <text x="240" y="136" text-anchor="middle" fill="rgba(255,255,255,0.25)" font-family="-apple-system, BlinkMacSystemFont, &apos;SF Pro Display&apos;, Segoe UI, sans-serif" font-size="12" font-weight="600" filter="url(#blur-prev)">${escPrev}</text>
  <text x="240" y="172" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, &apos;SF Pro Display&apos;, Segoe UI, sans-serif" font-size="15" font-weight="800">${escActive}</text>
  <text x="240" y="208" text-anchor="middle" fill="rgba(255,255,255,0.15)" font-family="-apple-system, BlinkMacSystemFont, &apos;SF Pro Display&apos;, Segoe UI, sans-serif" font-size="12" font-weight="600" filter="url(#blur-next)">${escNext}</text>
</svg>`;

  res.send(svg);
});

// Serve compiled static Vite build files
app.use(express.static(path.join(__dirname, "dist")));

// Fallback to serve the React SPA index page for all navigation routes
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
