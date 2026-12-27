export interface IntroHandle {
  /** Play the exit transition, then call onEnter / onNavigate. */
  exit(path?: string): void;
  /** Tear down WebGL, audio, scroll and DOM. */
  destroy(): void;
}

export interface IntroOptions {
  /** Visitor pressed ENTER SITE (or skipped). */
  onEnter?: () => void;
  /** Visitor followed a same-site link from inside the intro (e.g. "/merch"). */
  onNavigate?: (path: string) => void;
  /** Aborting before boot finishes cancels loading and cleans up silently. */
  signal?: AbortSignal;
  /** Insert a row via the site's Supabase client; resolve true on success. */
  insert?: (table: string, row: Record<string, unknown>) => Promise<boolean>;
  /** Report intro_entered, intro_skipped (at which stop, to which page) and intro_finished. */
  track?: (event: string, params?: Record<string, unknown>) => void;
}

export function mountIntro(host: HTMLElement, options?: IntroOptions): Promise<IntroHandle>;
