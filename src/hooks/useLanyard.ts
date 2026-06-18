import { useState, useEffect } from "react";

export interface DiscordUser {
  id: string;
  username: string;
  avatar: string;
  global_name: string;
  discriminator: string;
  public_flags?: number;
}

export interface Activity {
  id: string;
  name: string;
  type: number;
  details?: string;
  state?: string;
  application_id?: string;
  emoji?: {
    name: string;
    id?: string;
    animated?: boolean;
  };
  timestamps?: {
    start?: number;
    end?: number;
  };
  assets?: {
    large_image?: string;
    large_text?: string;
    small_image?: string;
    small_text?: string;
  };
}

export interface LanyardData {
  discord_user: DiscordUser;
  discord_status: "online" | "idle" | "dnd" | "offline";
  activities: Activity[];
  listening_to_spotify: boolean;
  active_on_discord_desktop: boolean;
  active_on_discord_mobile: boolean;
}

export interface DiscordBadge {
  id: string;
  description: string;
  iconUrl: string;
  link?: string;
}

export function useLanyard(userId: string) {
  const [data, setData] = useState<LanyardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [badges, setBadges] = useState<DiscordBadge[]>([]);

  useEffect(() => {
    if (!userId) return;

    async function fetchBadges() {
      const resolvedBadges: DiscordBadge[] = [];

      // 1. dstn.to Badges
      try {
        const dstnRes = await fetch(`https://dcdn.dstn.to/profile/${userId}`);
        if (dstnRes.ok) {
          const dstnJson = await dstnRes.json();
          if (dstnJson && dstnJson.badges) {
            dstnJson.badges.forEach((b: any) => {
              resolvedBadges.push({
                id: b.id,
                description: b.description,
                iconUrl: `https://cdn.discordapp.com/badge-icons/${b.icon}.png`,
                link: b.link
              });
            });
          }
        }
      } catch (e) {
        console.error("Failed to fetch dstn.to badges:", e);
      }

      // 2. Equicord Badges
      try {
        const equiRes = await fetch(`https://badges.equicord.org/${userId}`);
        if (equiRes.ok) {
          const equiJson = await equiRes.json();
          if (equiJson && equiJson.badges) {
            const translatorBadge = equiJson.badges.find((b: any) => b.tooltip === 'Equicord Translator');
            if (translatorBadge) {
              resolvedBadges.push({
                id: 'equicord_translator',
                description: translatorBadge.tooltip,
                iconUrl: translatorBadge.badge,
                link: 'https://equicord.org'
              });
            }
          }
        }
      } catch (e) {
        console.error("Failed to fetch equicord badges:", e);
      }

      setBadges(resolvedBadges);
    }

    fetchBadges();
  }, [userId]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let heartbeatInterval: any = null;
    let reconnectTimeout: any = null;

    function connect() {
      ws = new WebSocket("wss://api.lanyard.rest/socket");

      ws.onopen = () => {
        console.log("Lanyard WebSocket Connected");
        setError(null);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          const { op, t, d } = payload;

          if (op === 1) {
            // Hello operation, start heartbeat
            const interval = d.heartbeat_interval;
            heartbeatInterval = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 3 }));
              }
            }, interval);

            // Subscribe to user ID
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  op: 2,
                  d: {
                    subscribe_to_id: userId,
                  },
                })
              );
            }
          } else if (op === 0) {
            // Event operation, handle INIT_STATE and PRESENCE_UPDATE
            if (t === "INIT_STATE" || t === "PRESENCE_UPDATE") {
              setData(d);
            }
          }
        } catch (e) {
          console.error("Error parsing Lanyard WebSocket message:", e);
        }
      };

      ws.onerror = (e) => {
        console.error("Lanyard WebSocket Error:", e);
        setError("WebSocket connection error");
      };

      ws.onclose = () => {
        console.log("Lanyard WebSocket Closed. Reconnecting...");
        cleanup();
        reconnectTimeout = setTimeout(connect, 5000);
      };
    }

    function cleanup() {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
    }

    connect();

    return () => {
      cleanup();
      if (ws) {
        ws.close();
      }
    };
  }, [userId]);

  return { data, error, badges };
}
