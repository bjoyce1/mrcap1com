import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import * as s from './brand.ts'

interface Props {
  downloadUrl?: string
  hoursValid?: number
}

// Only a link to this site's own download page is ever shown, whatever the caller passes.
const SAFE = /^https:\/\/((www\.)?mrcap1\.com|mrcap1com\.lovable\.app|[a-z0-9-]*7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c[a-z0-9-]*\.(lovable\.app|lovableproject\.com))\/bet-on-her\/download#t=[A-Za-z0-9_-]{43}$/
const FALLBACK = 'https://mrcap1.com/bet-on-her'

const BetOnHerDownload = ({ downloadUrl, hoursValid }: Props) => {
  const ok = typeof downloadUrl === 'string' && SAFE.test(downloadUrl)
  const hours = typeof hoursValid === 'number' && hoursValid > 0 ? hoursValid : 24
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your free MP3 of Bet On Her is ready</Preview>
      <Body style={s.main}>
        <Container style={s.container}>
          <Text style={s.eyebrow}>Mr. CAP ft. Billy Cook</Text>
          <Heading style={s.h1}>Bet On Her: your free MP3</Heading>
          {ok ? (
            <>
              <Text style={s.text}>
                You asked for the free MP3 of Bet On Her. Tap the button to download it. The link is private to you
                and works for {hours} hours.
              </Text>
              <Button style={s.button} href={downloadUrl}>Download the MP3</Button>
              <Text style={{ ...s.small, marginTop: '20px' }}>
                Button not working? Copy this link into your browser:{' '}
                <Link style={s.link} href={downloadUrl}>{downloadUrl}</Link>
              </Text>
              <Text style={{ ...s.small, marginTop: '12px' }}>
                Link expired? Ask for a fresh one any time at mrcap1.com/bet-on-her. If you did not ask for this,
                ignore this email and nothing else happens.
              </Text>
            </>
          ) : (
            <>
              <Text style={s.text}>
                Your download link could not be included in this email. Ask for a fresh one on the Bet On Her page.
              </Text>
              <Button style={s.button} href={FALLBACK}>Go to Bet On Her</Button>
            </>
          )}
          <Text style={{ ...s.text, marginTop: '24px', marginBottom: 0 }}>Mr. CAP</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: BetOnHerDownload,
  subject: (d: Record<string, any>) => `${s.testPrefix(d)}Your free MP3: Bet On Her`,
  fromName: 'Mr. CAP',
  displayName: 'Bet On Her free MP3',
  previewData: { downloadUrl: 'https://mrcap1.com/bet-on-her/download#t=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', hoursValid: 24 },
} satisfies TemplateEntry
