CREATE TABLE public.release_download_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_slug text NOT NULL CHECK (release_slug ~ '^[a-z0-9-]{1,80}$'),
  email text NOT NULL CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254),
  marketing_consent boolean NOT NULL DEFAULT false,
  marketing_consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_download_requests_release_email_key UNIQUE (release_slug, email),
  CONSTRAINT release_download_requests_consent_time CHECK (marketing_consent = (marketing_consent_at IS NOT NULL))
);
GRANT ALL ON public.release_download_requests TO service_role;
ALTER TABLE public.release_download_requests ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.release_download_requests IS 'Free release download signups. Service role only: no policies on purpose, so no browser can read an email address.';

CREATE TABLE public.release_download_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.release_download_requests(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  download_count integer NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  last_downloaded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX release_download_links_request_created_idx ON public.release_download_links (request_id, created_at DESC);
GRANT ALL ON public.release_download_links TO service_role;
ALTER TABLE public.release_download_links ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.release_download_links IS 'Expiring private download links. Only the SHA-256 of each token is stored. Service role only: no policies on purpose.';