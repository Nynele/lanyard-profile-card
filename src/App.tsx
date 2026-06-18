import { useLanyard } from "./hooks/useLanyard";
import { MusicLyrics } from "./components/MusicLyrics";
import { Disc, HelpCircle } from "lucide-react";
import "./App.css";

// Discord User ID
const DISCORD_USER_ID = "799251427839049818";

function App() {
  const { data, error } = useLanyard(DISCORD_USER_ID);

  if (error) {
    return (
      <div className="app-loading-screen">
        <div className="error-card">
          <HelpCircle size={48} className="error-icon" />
          <h2>Connection Error</h2>
          <p>Failed to connect to Lanyard API. Retrying...</p>
        </div>
      </div>
    );
  }

  // Ensure data exists and is a valid presence object (has discord_user field)
  if (!data || !data.discord_user) {
    return (
      <div className="app-loading-screen">
        <div className="spinner-container">
          <div className="loading-spinner" />
          <p>Connecting to Lanyard Presence...</p>
          <p style={{ marginTop: "1rem", color: "var(--text-muted)", fontSize: "0.85rem" }}>
            Note: Make sure your Discord presence is public and you have joined the Lanyard Discord Server.
          </p>
        </div>
      </div>
    );
  }

  // Find YouTube Music activity (safe to access activities here)
  const ytMusicActivity = (data.activities || []).find(
    (act) => act.name === "YouTube Music"
  );

  // Get dynamic background style based on album art or status
  const getBackgroundStyles = () => {
    if (ytMusicActivity && ytMusicActivity.assets?.large_image) {
      const img = ytMusicActivity.assets.large_image;
      if (img.startsWith("mp:external/")) {
        const coverUrl = `https://media.discordapp.net/external/${img.replace("mp:external/", "")}`;
        return {
          backgroundImage: `url(${coverUrl})`,
        };
      }
    }
    return {};
  };

  return (
    <div className="app-container">
      {/* Blurred background glow */}
      <div className="background-blur" style={getBackgroundStyles()} />
      <div className="background-overlay" />

      <header className="app-header">
        <h1 className="app-title">
          <span>Presence</span>
        </h1>
        <p className="app-subtitle">Real-time Status & Synced Lyrics</p>
      </header>

      <main className="dashboard-grid">
        <div className="dashboard-wrapper">
          {/* YouTube Music Lyrics Card */}
          <div className="grid-item music-grid-item">
            {ytMusicActivity ? (
              <MusicLyrics data={data} activity={ytMusicActivity} />
            ) : (
              <div className="no-music-card">
                <Disc size={64} className="spinning-vinyl-placeholder" />
                <h3>No music playing right now</h3>
                <p>Play a song on YouTube Music to display synchronized lyrics.</p>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="app-footer">
        <p>Powered by Lanyard WebSocket API & LRCLIB Synced Lyrics Database</p>
      </footer>
    </div>
  );
}

export default App;
