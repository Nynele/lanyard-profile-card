import React from "react";
import type { LanyardData, DiscordBadge } from "../hooks/useLanyard";
import { MessageSquare } from "lucide-react";

interface DiscordProfileProps {
  data: LanyardData;
  badges: DiscordBadge[];
}

export const DiscordProfile: React.FC<DiscordProfileProps> = ({ data, badges = [] }) => {
  const { discord_user, discord_status, activities = [] } = data;

  // Status mapping
  const statusColors = {
    online: "#30d158", // iOS Green
    idle: "#ff9f0a",   // iOS Orange
    dnd: "#ff453a",    // iOS Red
    offline: "#8e8e93", // iOS Gray
  };

  const statusNames = {
    online: "Online",
    idle: "Idle",
    dnd: "Do Not Disturb",
    offline: "Offline",
  };

  // Custom status is type 4
  const customStatus = activities.find((act) => act.type === 4);

  // Get Discord avatar URL
  const avatarUrl = discord_user.avatar
    ? `https://cdn.discordapp.com/avatars/${discord_user.id}/${discord_user.avatar}.png?size=256`
    : `https://cdn.discordapp.com/embed/avatars/${parseInt(discord_user.discriminator || "0") % 5}.png`;

  return (
    <div className="discord-profile-card">
      <div className="profile-header">
        <div className="avatar-container">
          <img
            src={avatarUrl}
            alt={discord_user.global_name || discord_user.username}
            className="discord-avatar"
            style={{ borderColor: statusColors[discord_status] }}
          />
          <div
            className="status-indicator"
            style={{ backgroundColor: statusColors[discord_status] }}
            title={statusNames[discord_status]}
          />
        </div>

        <div className="user-details">
          <div className="user-name-row">
            <h2 className="user-name">
              {discord_user.global_name || discord_user.username}
            </h2>
            {badges.length > 0 && (
              <div className="discord-badges-container">
                {badges.map((b) => (
                  <a
                    key={b.id}
                    href={b.link || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="discord-badge-link"
                    style={{ pointerEvents: b.link ? "auto" : "none" }}
                  >
                    <img
                      src={b.iconUrl}
                      alt={b.description}
                      title={b.description}
                      className="discord-badge-icon"
                    />
                  </a>
                ))}
              </div>
            )}
          </div>
          <span className="user-tag">@{discord_user.username}</span>
          <div className="status-text-badge" style={{ color: statusColors[discord_status] }}>
            {statusNames[discord_status]}
          </div>
        </div>
      </div>

      {customStatus && (
        <div className="custom-status-bubble">
          <MessageSquare className="status-icon-bubble" size={14} />
          <span className="custom-status-content">
            {customStatus.emoji && (
              <span className="status-emoji">{customStatus.emoji.name}</span>
            )}
            {customStatus.state}
          </span>
        </div>
      )}
    </div>
  );
};
