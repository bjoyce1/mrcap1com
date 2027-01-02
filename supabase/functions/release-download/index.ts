// Free release download by email (Bet On Her, and catalog singles the owner opted in). Public, no sign-in:
//   status   : is the offer open (approved file stored, email sending set up)
//   request  : sign up with an email, get a private link by email
//   redeem   : turn an emailed link into a two-minute signed download of the private MP3
//   readiness: owner check, admins only, also verifies the stored file's fingerprint
// Email addresses and tokens are never logged and never returned.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import {
  findRelease, readiness, redeem, requestLink, sha256Hex,
  type Deps, type Files, type LinkRow, type Mailer, type MailResult, type Release, type RequestRow, type Store, type TrackRow, type Tracks,
} from '../_shared/release-download/core.ts'

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), slug: z.string().max(80) }),
  z.object({
    action: z.literal('request'),
    slug: z.string().max(80),
    email: z.string().max(320),
    marketingConsent: z.boolean().optional(),
    website: z.string().max(200).optional(),
  }),
  z.object({ action: z.literal('redeem'), token: z.string().max(100) }),
  z.object({ action: z.literal('readiness'), slug: z.string().max(80) }),
])

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

function store(db: SupabaseClient): Store {
  const must = <T>(r: { data: T; error: { code?: string } | null }): T => {
    if (r.error) throw new Error(`db ${r.error.code ?? 'error'}`)
    return r.data
  }
  return {
    async getRequest(slug: string, email: string) {
      return must(await db.from('release_download_requests').select('id, marketing_consent').eq('release_slug', slug).eq('email', email).maybeSingle()) as RequestRow | null
    },
    async createRequest(slug: string, email: string) {
      // Two requests at once for a new address: the second insert is ignored and both read the same row.
      must(await db.from('release_download_requests').upsert({ release_slug: slug, email }, { onConflict: 'release_slug,email', ignoreDuplicates: true }))
      return must(await db.from('release_download_requests').select('id, marketing_consent').eq('release_slug', slug).eq('email', email).single()) as RequestRow
    },
    async grantConsent(requestId: string, at: Date) {
      must(await db.from('release_download_requests').update({ marketing_consent: true, marketing_consent_at: at.toISOString(), updated_at: at.toISOString() }).eq('id', requestId).eq('marketing_consent', false))
    },
    async linkTimesSince(requestId: string, since: Date) {
      const rows = must(await db.from('release_download_links').select('created_at').eq('request_id', requestId).gte('created_at', since.toISOString()).order('created_at', { ascending: false }).limit(50)) as { created_at: string }[]
      return rows.map((r: { created_at: string }) => new Date(r.created_at))
    },
    async insertLink(requestId: string, tokenHash: string, expiresAt: Date) {
      const row = must(await db.from('release_download_links').insert({ request_id: requestId, token_hash: tokenHash, expires_at: expiresAt.toISOString() }).select('id').single()) as { id: string }
      return row.id
    },
    async deleteLink(linkId: string) {
      must(await db.from('release_download_links').delete().eq('id', linkId))
    },
    async getLinkByHash(tokenHash: string) {
      const row = must(await db.from('release_download_links').select('id, expires_at, download_count, release_download_requests(release_slug)').eq('token_hash', tokenHash).maybeSingle()) as
        | { id: string; expires_at: string; download_count: number; release_download_requests: { release_slug: string } | { release_slug: string }[] | null }
        | null
      if (!row) return null
      const parent = Array.isArray(row.release_download_requests) ? row.release_download_requests[0] : row.release_download_requests
      if (!parent) return null
      return { id: row.id, expires_at: row.expires_at, download_count: row.download_count, release_slug: parent.release_slug } as LinkRow
    },
    async claimDownload(linkId: string, seen: number, at: Date) {
      const rows = must(await db.from('release_download_links').update({ download_count: seen + 1, last_downloaded_at: at.toISOString() }).eq('id', linkId).eq('download_count', seen).select('id')) as { id: string }[]
      return rows.length === 1
    },
  }
}

function mailer(url: string, key: string): Mailer {
  return {
    // The queue worker needs this key to hand mail to the sending service; without it nothing would ever arrive.
    configured: () => !!Deno.env.get('LOVABLE_API_KEY'),
    async send({ template, to, idempotencyKey, data }): Promise<MailResult> {
      const r = await fetch(`${url}/functions/v1/send-transactional-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, apikey: key },
        body: JSON.stringify({ templateName: template, recipientEmail: to, idempotencyKey, templateData: data }),
      })
      const out = await r.json().catch(() => ({})) as { success?: boolean; reason?: string }
      if (r.ok && out.reason === 'email_suppressed') return 'suppressed'
      if (r.ok && out.success === true) return 'queued'
      console.error('release-download: email not accepted', { status: r.status })
      return 'failed'
    },
  }
}

/** The catalog row for a slug, read with the server's own access so private songs stay invisible to callers. */
function tracks(db: SupabaseClient): Tracks {
  return {
    async bySlug(slug: string) {
      const { data, error } = await db.from('tracks')
        .select('slug, title, artist, featured_artists, isrc, album_id, is_public, requires_nft, price_cents, free_mp3_sha256, free_mp3_bytes')
        .eq('slug', slug).maybeSingle()
      if (error) throw new Error(`db ${error.code ?? 'error'}`)
      return (data as TrackRow | null) ?? null
    },
  }
}

// Fingerprints already computed by this worker, keyed by the stored object's own version,
// so a replaced file is hashed again and an unchanged one is not downloaded twice.
const fingerprints = new Map<string, string>()

function files(db: SupabaseClient): Files {
  type Stored = { name: string; updated_at?: string; metadata?: { size?: number; eTag?: string; lastModified?: string } }
  const stored = async (release: Release): Promise<Stored | null> => {
    const at = release.objectPath.lastIndexOf('/')
    const folder = release.objectPath.slice(0, at), name = release.objectPath.slice(at + 1)
    const { data, error } = await db.storage.from(release.bucket).list(folder, { search: name, limit: 10 })
    if (error || !data) return null
    return ((data as Stored[]).find((o: Stored) => o.name === name)) ?? null
  }
  return {
    async size(release: Release) {
      const hit = await stored(release)
      return typeof hit?.metadata?.size === 'number' ? hit.metadata.size : null
    },
    async sha256(release: Release) {
      const hit = await stored(release)
      if (!hit?.metadata?.eTag) return null
      const version = [release.bucket, release.objectPath, hit.metadata.eTag, hit.metadata.lastModified ?? hit.updated_at ?? '', hit.metadata.size ?? ''].join('|')
      const known = fingerprints.get(version)
      if (known) return known
      const { data: blob, error } = await db.storage.from(release.bucket).download(release.objectPath)
      if (error || !blob) return null
      const hash = await sha256Hex(new Uint8Array(await blob.arrayBuffer()))
      if (fingerprints.size > 50) fingerprints.clear()
      fingerprints.set(version, hash)
      return hash
    },
    async sign(release: Release, seconds: number) {
      const { data, error } = await db.storage.from(release.bucket).createSignedUrl(release.objectPath, seconds, { download: release.filename })
      if (error || !data?.signedUrl) return null
      // Hand back the path only; the site adds its own backend address in front.
      const u = new URL(data.signedUrl)
      return `${u.pathname.slice(u.pathname.indexOf('/storage/v1/'))}${u.search}`
    },
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'not_ready' }, 503)

  const parsed = Body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid_request', fields: parsed.error.flatten().fieldErrors }, 400)
  const body = parsed.data

  const db = createClient(url, key, { auth: { persistSession: false } })
  const deps: Deps = { store: store(db), mailer: mailer(url, key), files: files(db), now: () => new Date(), tracks: tracks(db) }

  try {
    if (body.action === 'status') {
      const release = await findRelease(body.slug, deps)
      if (!release) return json({ error: 'unknown_release' }, 404)
      return json({ ready: (await readiness(release, deps)).ready })
    }
    if (body.action === 'request') {
      const out = await requestLink({ ...body, origin: req.headers.get('origin') }, deps)
      return json(out.body, out.status)
    }
    if (body.action === 'redeem') {
      const out = await redeem(body, deps)
      return json(out.body, out.status)
    }

    // readiness: the owner's check. Needs a signed-in admin, verified on the server.
    const auth = req.headers.get('Authorization') ?? ''
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? key, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
    const { data: who } = await asUser.auth.getUser()
    if (!who?.user) return json({ error: 'sign_in_required' }, 401)
    const { data: isAdmin } = await db.rpc('has_role', { _user_id: who.user.id, _role: 'admin' })
    if (isAdmin !== true) return json({ error: 'forbidden' }, 403)
    // The owner may check a single before it is made public; fans never can.
    const release = await findRelease(body.slug, deps, { staged: true })
    if (!release) return json({ error: 'unknown_release' }, 404)

    const state = await readiness(release, deps)
    let fingerprint = false
    if ((await deps.files.size(release)) === release.bytes) {
      const { data: blob } = await db.storage.from(release.bucket).download(release.objectPath)
      if (blob) fingerprint = (await sha256Hex(new Uint8Array(await blob.arrayBuffer()))) === release.sha256
    }
    const { error: tableError } = await db.from('release_download_links').select('id', { count: 'exact', head: true })
    return json({
      ready: state.ready && fingerprint && !tableError,
      checks: {
        file_stored: state.file || fingerprint,
        file_matches_approved_copy: fingerprint,
        signup_records: !tableError,
        email_sending: state.email,
      },
    })
  } catch (_e) {
    // The error itself may carry request details, so only the fact is logged.
    console.error('release-download: request failed', { action: body.action })
    return json({ error: 'unavailable' }, 503)
  }
})
