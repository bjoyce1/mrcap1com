import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import * as s from './brand.ts'

// The free MP3 email shared by every catalog single. The song's title and artist come from the
// music catalog on the server; they are shown as plain text only, never as markup or as a link.

interface Props {
  downloadUrl?: string
  hoursValid?: number
  title?: string
  artist?: string
}

// Only a link to this site's own download page for a track is ever shown, whatever the caller passes.
const SAFE = /^(https:\/\/((www\.)?mrcap1\.com|mrcap1com\.lovable\.app|[a-z0-9-]*7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c[a-z0-9-]*\.(lovable\.app|lovableproject\.com))\/track\/[a-z0-9-]{1,80})\/download#t=[A-Za-z0-9_-]{43}$/
const FALLBACK = 'https://mrcap1.com/music'

/** One line of plain text: no control characters, no line breaks, a sane length. */
export const plain = (value: unknown, max = 200): string =>
  typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

const FreeMp3Download = ({ downloadUrl, hoursValid, title, artist }: Props) => {
  const match = typeof downloadUrl === 'string' ? SAFE.exec(downloadUrl) : null
  const trackUrl = match ? match[1] : FALLBACK
  const hours = typeof hoursValid === 'number' && hoursValid > 0 ? hoursValid : 24
  const song = plain(title) || 'your song'
  const by = plain(artist) || 'Mr. CAP'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your free MP3 of {song} is ready</Preview>
      <Body style={s.main}>
        <Container style={s.container}>
          <Text style={s.eyebrow}>{by}</Text>
          <Heading style={s.h1}>{song}: your free MP3</Heading>
          {match ? (
            <>
              <Text style={s.text}>
                You asked for the free MP3 of {song}. Tap the button to download it. The link is private to you
                and works for {hours} hours.
              </Text>
              <Button style={s.button} href={downloadUrl}>Download the MP3</Button>
              <Text style={{ ...s.small, marginTop: '20px' }}>
                Button not working? Copy this link into your browser:{' '}
                <Link style={s.link} href={downloadUrl}>{downloadUrl}</Link>
              </Text>
              <Text style={{ ...s.small, marginTop: '12px' }}>
                Link expired? Ask for a fresh one any time on the song's page:{' '}
                <Link style={s.link} href={trackUrl}>{trackUrl}</Link>. If you did not ask for this, ignore this
                email and nothing else happens.
              </Text>
            </>
          ) : (
            <>
              <Text style={s.text}>
                Your download link could not be included in this email. Ask for a fresh one on the song's page.
              </Text>
              <Button style={s.button} href={FALLBACK}>Go to the music</Button>
            </>
          )}
          <Text style={{ ...s.text, marginTop: '24px', marginBottom: 0 }}>Mr. CAP</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: FreeMp3Download,
  subject: (d: Record<string, any>) => `${s.testPrefix(d)}Your free MP3: ${plain(d?.title, 120) || 'your song'}`,
  fromName: 'Mr. CAP',
  displayName: 'Free MP3 (catalog singles)',
  previewData: { downloadUrl: 'https://mrcap1.com/track/example-single/download#t=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', hoursValid: 24, title: 'Example Single', artist: 'Mr. CAP ft. Guest Artist' },
} satisfies TemplateEntry
