// Every official Mr. CAP account, in one list. The social hub, the home page section and the
// links page all read it, so a handle only ever changes here. These match the profiles the
// site gives Google (SAME_AS in src/seo/site.ts).

export type SocialId = "tiktok" | "instagram" | "youtube" | "x" | "facebook" | "spotify" | "apple" | "linkedin";

export interface SocialAccount {
  id: SocialId;
  name: string;
  handle: string;
  url: string;
  /** what a fan finds there */
  blurb: string;
  /** the platform's own color, for glows and hover fills */
  color: string;
  /** the verb on the button */
  action: "Follow" | "Subscribe" | "Listen" | "Connect";
}

export const SOCIAL_ACCOUNTS: SocialAccount[] = [
  { id: "tiktok", name: "TikTok", handle: "@mrcapism", url: "https://www.tiktok.com/@mrcapism", blurb: "Clips, drops and behind the scenes", color: "#ff2d6f", action: "Follow" },
  { id: "instagram", name: "Instagram", handle: "@mrcapism", url: "https://www.instagram.com/mrcapism/", blurb: "Photos, reels and stories", color: "#e1306c", action: "Follow" },
  { id: "youtube", name: "YouTube", handle: "@mrcap1", url: "https://www.youtube.com/@mrcap1", blurb: "Music videos and live footage", color: "#ff1f1f", action: "Subscribe" },
  { id: "x", name: "X", handle: "@mrcap1", url: "https://x.com/mrcap1", blurb: "News and announcements", color: "#e8e6ea", action: "Follow" },
  { id: "facebook", name: "Facebook", handle: "mrcap11", url: "https://www.facebook.com/mrcap11", blurb: "Updates and events", color: "#1877f2", action: "Follow" },
  { id: "spotify", name: "Spotify", handle: "Mr. CAP", url: "https://open.spotify.com/artist/69pjfQNXA1xjusnI2wfgug", blurb: "Stream the catalog", color: "#1ed760", action: "Listen" },
  { id: "apple", name: "Apple Music", handle: "Mr. CAP", url: "https://music.apple.com/us/artist/mr-cap/555450213", blurb: "Stream the catalog", color: "#fa2d48", action: "Listen" },
  { id: "linkedin", name: "LinkedIn", handle: "in/mrcap", url: "https://www.linkedin.com/in/mrcap/", blurb: "Business and partnerships", color: "#2f8fe8", action: "Connect" },
];

export const account = (id: SocialId) => SOCIAL_ACCOUNTS.find((a) => a.id === id)!;
