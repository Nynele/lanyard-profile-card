import React, { useState, useEffect, useRef } from "react";
import type { LanyardData, Activity } from "../hooks/useLanyard";
import { Music, HelpCircle } from "lucide-react";

interface MusicLyricsProps {
  data: LanyardData;
  activity: Activity;
}

interface LyricLine {
  time: number; // in seconds
  text: string;
}

// Global in-memory cache for resolved lyrics to prevent redundant network requests
const lyricsCache = new Map<
  string,
  { lyrics: LyricLine[] | null; plainLyrics: string | null }
>();

// Parse LRC lyrics file helper
const parseLRCString = (lrcText: string): LyricLine[] => {
  const lines = lrcText.split("\n");
  const parsed: LyricLine[] = [];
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

export const MusicLyrics: React.FC<MusicLyricsProps> = ({ activity }) => {
  const [lyrics, setLyrics] = useState<LyricLine[] | null>(null);
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [currentLineIndex, setCurrentLineIndex] = useState<number>(-1);
  const [playbackTime, setPlaybackTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [songInfo, setSongInfo] = useState<{ title: string; artist: string }>({
    title: "",
    artist: "",
  });

  const lyricContainerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);

  // Parse title and artist from YouTube Music presence
  useEffect(() => {
    if (!activity) return;

    let artist = "";
    let title = "";

    // The activity details holds "Artist - Song (Video Info)"
    const details = activity.details || "";
    const state = activity.state || ""; // usually the album name

    if (details.includes(" - ")) {
      const parts = details.split(" - ");
      artist = parts[0].trim();
      // Clean up common video suffixes like "(Official Video)", "(Official Audio)", etc.
      title = parts[1]
        .replace(/\(Official Video\)|\(Official Audio\)|\[Official Video\]|\[Official Audio\]|\(Official Music Video\)/gi, "")
        .trim();
    } else {
      title = details || "Unknown Song";
      artist = state || "Unknown Artist";
    }

    // Use functional updater to prevent re-triggering hooks if values are unchanged
    setSongInfo((prev) => {
      if (prev.title === title && prev.artist === artist) {
        return prev;
      }
      return { title, artist };
    });
  }, [activity]);

  // Fetch lyrics from LRCLIB
  useEffect(() => {
    if (!songInfo.title || !songInfo.artist) return;

    const cacheKey = `${songInfo.artist.toLowerCase()} - ${songInfo.title.toLowerCase()}`;

    // Return cached value immediately if available
    if (lyricsCache.has(cacheKey)) {
      const cached = lyricsCache.get(cacheKey)!;
      setLyrics(cached.lyrics);
      setPlainLyrics(cached.plainLyrics);
      return;
    }

    const query = encodeURIComponent(`${songInfo.artist} ${songInfo.title}`);
    const fetchLyrics = async () => {
      setLoading(true);
      setLyrics(null);
      setPlainLyrics(null);
      try {
        const res = await fetch(`https://lrclib.net/api/search?q=${query}`);
        if (res.ok) {
          const results = await res.json();
          if (results && results.length > 0) {
            // Find the best match
            const track = results[0];
            let parsedLyrics: LyricLine[] | null = null;
            let plainTextLyrics: string | null = null;

            if (track.syncedLyrics) {
              parsedLyrics = parseLRCString(track.syncedLyrics);
              setLyrics(parsedLyrics);
            } else if (track.plainLyrics) {
              plainTextLyrics = track.plainLyrics;
              setPlainLyrics(plainTextLyrics);
            }

            // Save to cache
            lyricsCache.set(cacheKey, { lyrics: parsedLyrics, plainLyrics: plainTextLyrics });
          } else {
            // No lyrics found, cache empty result to prevent repeated searches
            lyricsCache.set(cacheKey, { lyrics: null, plainLyrics: null });
          }
        }
      } catch (err) {
        console.error("Failed to fetch lyrics:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLyrics();
  }, [songInfo.title, songInfo.artist]);

  // Sync playback progress
  useEffect(() => {
    if (!activity || !activity.timestamps || !activity.timestamps.start) return;

    const start = activity.timestamps.start;
    const end = activity.timestamps.end || 0;
    
    // Total duration in seconds
    const totalDuration = end ? (end - start) / 1000 : 0;
    setDuration(totalDuration);

    const updateTimer = () => {
      const elapsed = (Date.now() - start) / 1000;
      setPlaybackTime(Math.max(0, elapsed));
    };

    // Initialize
    updateTimer();

    // Loop
    const interval = setInterval(updateTimer, 100);
    return () => clearInterval(interval);
  }, [activity]);

  // Match current time to active lyric line
  useEffect(() => {
    if (!lyrics) return;

    let activeIndex = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (playbackTime >= lyrics[i].time) {
        activeIndex = i;
      } else {
        break;
      }
    }

    setCurrentLineIndex(activeIndex);
  }, [playbackTime, lyrics]);

  // Smooth scroll to active line
  useEffect(() => {
    if (activeLineRef.current && lyricContainerRef.current) {
      const container = lyricContainerRef.current;
      const activeLine = activeLineRef.current;
      
      const containerHeight = container.clientHeight;
      const activeLineTop = activeLine.offsetTop;
      const activeLineHeight = activeLine.clientHeight;

      container.scrollTo({
        top: activeLineTop - containerHeight / 2 + activeLineHeight / 2,
        behavior: "smooth",
      });
    }
  }, [currentLineIndex]);

  // Helper to format track progress
  const formatTime = (timeInSeconds: number) => {
    const min = Math.floor(timeInSeconds / 60);
    const sec = Math.floor(timeInSeconds % 60);
    return `${min}:${sec.toString().padStart(2, "0")}`;
  };

  // Get Discord media asset cover
  const getCoverArt = () => {
    if (activity.assets && activity.assets.large_image) {
      const img = activity.assets.large_image;
      if (img.startsWith("mp:external/")) {
        return `https://media.discordapp.net/external/${img.replace("mp:external/", "")}`;
      }
    }
    return null;
  };

  const coverArtUrl = getCoverArt();

  return (
    <div className="music-lyrics-card">
      <div className="music-player-bar">
        {coverArtUrl ? (
          <img src={coverArtUrl} alt="Album Art" className="album-art-apple" />
        ) : (
          <div className="music-icon-fallback">
            <Music size={24} />
          </div>
        )}
        <div className="player-meta">
          <div className="track-title">{songInfo.title}</div>
          <div className="track-artist">{songInfo.artist}</div>
          {duration > 0 && (
            <div className="progress-bar-container">
              <div
                className="progress-bar-fill"
                style={{ width: `${Math.min(100, (playbackTime / duration) * 100)}%` }}
              />
              <div className="time-stamps">
                <span>{formatTime(playbackTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="lyrics-box" ref={lyricContainerRef}>
        {loading ? (
          <div className="lyrics-state">Loading lyrics...</div>
        ) : lyrics ? (
          <div className="lyrics-wrapper">
            {lyrics.map((line, idx) => (
              <div
                ref={idx === currentLineIndex ? activeLineRef : null}
                key={idx}
                className={`lyric-line ${idx === currentLineIndex ? "active" : ""}`}
              >
                {line.text}
              </div>
            ))}
          </div>
        ) : plainLyrics ? (
          <div className="lyrics-wrapper plain-lyrics">
            {plainLyrics.split("\n").map((line, idx) => (
              <div key={idx} className="plain-lyric-line">
                {line}
              </div>
            ))}
          </div>
        ) : (
          <div className="lyrics-state empty">
            <HelpCircle size={32} />
            <div>No synced lyrics found for this song</div>
          </div>
        )}
      </div>
    </div>
  );
};
