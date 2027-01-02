ALTER TABLE public.tracks
  ADD COLUMN free_mp3_sha256 text,
  ADD COLUMN free_mp3_bytes integer;

ALTER TABLE public.tracks
  ADD CONSTRAINT tracks_free_mp3_pair CHECK ((free_mp3_sha256 IS NULL) = (free_mp3_bytes IS NULL)),
  ADD CONSTRAINT tracks_free_mp3_sha256_format CHECK (free_mp3_sha256 IS NULL OR free_mp3_sha256 ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT tracks_free_mp3_bytes_positive CHECK (free_mp3_bytes IS NULL OR free_mp3_bytes > 0),
  ADD CONSTRAINT tracks_free_mp3_standalone_free CHECK (
    free_mp3_sha256 IS NULL OR (
      price_cents = 0
      AND album_id IS NULL
      AND requires_nft = false
      AND isrc IS NOT NULL AND isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'
      AND slug ~ '^[a-z0-9-]{1,80}$'
    )
  );

COMMENT ON COLUMN public.tracks.free_mp3_sha256 IS 'Opt-in for a free MP3 by email: lowercase SHA-256 of the approved file stored privately at release-downloads/<slug>/<ISRC>.mp3. NULL means the song is not given away.';
COMMENT ON COLUMN public.tracks.free_mp3_bytes IS 'Exact size in bytes of the approved free MP3. Set together with free_mp3_sha256.';