// Renders the shared free MP3 email with no mail service involved: nothing here sends anything.
import * as React from 'npm:react@18.3.1'
import { renderToStaticMarkup } from 'npm:react-dom@18.3.1/server'
import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1'
import { TEMPLATES } from '../_shared/transactional-email-templates/registry.ts'

const entry = TEMPLATES['free-mp3-download']
const TOKEN = 'A'.repeat(43)
const html = (data: Record<string, unknown>) => renderToStaticMarkup(React.createElement(entry.component, data))
const subject = (data: Record<string, unknown>) => (typeof entry.subject === 'function' ? entry.subject(data) : entry.subject)

Deno.test('names the requested song and links to its own download page', () => {
  const url = `https://mrcap1.com/track/example-single/download#t=${TOKEN}`
  const out = html({ downloadUrl: url, hoursValid: 24, title: 'Example Single', artist: 'Mr. CAP ft. Guest' })
  assertStringIncludes(out, 'Example Single: your free MP3')
  assertStringIncludes(out, 'Mr. CAP ft. Guest')
  assertStringIncludes(out, `href="${url}"`)
  assertStringIncludes(out, 'href="https://mrcap1.com/track/example-single"')
  assert(!out.includes('bet-on-her'))
  assertEquals(subject({ title: 'Example Single' }), 'Your free MP3: Example Single')
})

Deno.test('escapes a title or artist that looks like markup and keeps the subject to one line', () => {
  const out = html({
    downloadUrl: `https://mrcap1.com/track/example-single/download#t=${TOKEN}`,
    title: '<script>alert(1)</script> & "Co"', artist: '<img src=x onerror=alert(1)>',
  })
  assert(!out.includes('<script>'))
  assert(!out.includes('<img src=x'))
  assertStringIncludes(out, '&lt;script&gt;alert(1)&lt;/script&gt; &amp;')
  assertEquals(subject({ title: 'Song\r\nBcc: someone@example.com' }), 'Your free MP3: Song Bcc: someone@example.com')
})

Deno.test('shows no link at all when the address is not a track download page on this site', () => {
  for (const bad of [
    `https://evil.example/track/example-single/download#t=${TOKEN}`,
    `https://mrcap1.com.evil.example/track/example-single/download#t=${TOKEN}`,
    `https://mrcap1.com/bet-on-her/download#t=${TOKEN}`,
    `https://mrcap1.com/track/../admin/download#t=${TOKEN}`,
    `javascript:alert(1)`,
    undefined,
  ]) {
    const out = html({ downloadUrl: bad, title: 'Example Single', artist: 'Mr. CAP' })
    assert(!out.includes('#t='))
    assertStringIncludes(out, 'href="https://mrcap1.com/music"')
  }
})

Deno.test("Bet On Her's own email is still registered and unchanged in what it says", () => {
  const bet = TEMPLATES['bet-on-her-download']
  const out = renderToStaticMarkup(React.createElement(bet.component, { downloadUrl: `https://mrcap1.com/bet-on-her/download#t=${TOKEN}`, hoursValid: 24 }))
  assertStringIncludes(out, 'Bet On Her: your free MP3')
  assertStringIncludes(out, 'Mr. CAP ft. Billy Cook')
})
