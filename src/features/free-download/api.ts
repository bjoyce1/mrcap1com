const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/release-download`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export interface ApiReply {
  status: number;
  body: Record<string, any>;
}

/** Every call answers with a status and a small body; a network failure reads as "unavailable". */
export async function call(payload: Record<string, unknown>, accessToken?: string): Promise<ApiReply> {
  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${accessToken ?? KEY}` },
      body: JSON.stringify(payload),
    });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  } catch {
    return { status: 0, body: { error: "unavailable" } };
  }
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A signed path from the server becomes a full address on this site's own backend. */
export const signedUrl = (path: string) => `${import.meta.env.VITE_SUPABASE_URL}${path}`;
