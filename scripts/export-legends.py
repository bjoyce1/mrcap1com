"""Prepare a standalone Legends source tree without changing the live app."""
import json
import re
import shutil
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/spc-legends-export')
if OUT.exists():
    raise SystemExit('Choose an empty export destination.')
OUT.mkdir(parents=True)

def write(path, content):
    if path == 'index.html':
        content = content.replace('<body><div', '<body><noscript><!--seo:body-->SPC Legends: Spin the Mix requires JavaScript.<!--/seo:body--></noscript><div')
        content = content.replace('</head>', '<meta name="theme-color" content="#06040b"/></head>')
        content = content.replace('/>', ' />')
    if path == 'src/seo/app-head.ts':
        content = content.replace('manifest: "/manifest.json", icon: "/icons/icon-192.png", themeColor: "#110B18"', 'manifest: "/legends-manifest.json", icon: "/games/spc-legends/app/apple-touch-icon.png", themeColor: "#06040b"')
    target = OUT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content)

overrides = {
    'src/components/Navigation.tsx': '''import { createContext } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './ui/button';
export const NavigationManagedContext = createContext(false);
export default function Navigation() { return <nav aria-label="Main navigation" className="fixed inset-x-0 top-0 z-[65] bg-background/95 px-4 py-3 backdrop-blur"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3"><Button asChild variant="ghost"><Link to="/legends">SPC LEGENDS</Link></Button><Button asChild variant="ghost"><Link to="/legends/storefront">Storefront</Link></Button><Button asChild variant="ghost"><Link to="/legends/vault">Vault</Link></Button><Button asChild variant="ghost"><Link to="/auth">Account</Link></Button><Button asChild variant="link"><a href="https://mrcap1.com">Mr. CAP Legacy</a></Button></div></nav>; }
''',
    'src/components/Footer.tsx': '''import { Link } from 'react-router-dom';
export default function Footer() { return <footer className="bg-background px-6 py-10 text-muted-foreground"><div className="mx-auto flex max-w-7xl flex-wrap gap-6"><Link to="/legends">SPC Legends</Link><Link to="/legends/terms">Terms</Link><a href="https://mrcap1.com/legends/artists">Artist bios</a><a href="https://mrcap1.com">Mr. CAP Legacy</a></div></footer>; }
''',
    'src/seo/routes.ts': '''import type { SeoEntry } from './types';
import { infoPages } from '../features/legends-marketing/content';
export function routeSeo(path: string): SeoEntry {
 const info = infoPages.find(page => page.path === path);
 return { path, title: info?.title ?? 'SPC Legends: Spin the Mix | Mr. CAP', description: info?.description ?? 'Play SPC Legends: Spin the Mix, the South Park Coalition music arcade game. Explore artist legends, Houston symbols, virtual XP and the Vault.', h1: info?.h1 ?? 'SPC Legends: Spin the Mix', summary: info?.summary ?? [], canonical: `https://mrcap1.com${path}`, noIndex: true, app: path === '/legends' ? {manifest:'/legends-manifest.json',icon:'/games/spc-legends/app/apple-touch-icon.png',title:'SPC Legends',themeColor:'#06040b'} : undefined };
}
''',
    'src/integrations/supabase/client.ts': '''import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Configure the public backend URL and publishable key in .env.local before starting SPC Legends.');
export const supabase = createClient<Database>(url, key, { auth: {persistSession:true,autoRefreshToken:true} });
''',
}
pending = [*overrides]
pending += [str(p.relative_to(ROOT)) for p in (ROOT / 'src/features/legends').rglob('*') if p.is_file()]
pending += [str(p.relative_to(ROOT)) for p in (ROOT / 'src/assets/legends').glob('*.asset.json')]
pending += ['src/pages/Auth.tsx', 'src/pages/ResetPassword.tsx', 'src/hooks/useAuth.tsx', 'src/index.css', 'src/vite-env.d.ts', 'src/components/ui/toaster.tsx', 'src/components/ui/sonner.tsx', 'src/components/ui/tooltip.tsx']
pending += [str(p.relative_to(ROOT)) for p in (ROOT / 'supabase/functions').glob('legends-*/*') if p.is_file()]
seen = set()
missing = []
pattern = re.compile(r'''(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])([^"']+)\1''')
while pending:
    path = pending.pop()
    if path in seen:
        continue
    seen.add(path)
    source = ROOT / path
    if not source.is_file() and path not in overrides:
        missing.append(path)
        continue
    text = overrides.get(path)
    if text is None:
        text = source.read_text()
    if path.endswith('.asset.json'):
        data = json.loads(text)
        if data.get('url', '').startswith('/'):
            data['url'] = 'https://mrcap1.com' + data['url']
        text = json.dumps(data, indent=2) + '\n'
    text = text.replace('"/__l5e/', '"https://mrcap1.com/__l5e/').replace("'/__l5e/", "'https://mrcap1.com/__l5e/")
    write(path, text)
    for match in pattern.finditer(text):
        name = match.group(2)
        if name.startswith('@/'):
            base = ROOT / 'src' / name[2:]
        elif name.startswith('.'):
            base = source.parent / name
        else:
            continue
        base = base.resolve()
        choices = [base, *[Path(str(base) + ext) for ext in ['.ts','.tsx','.js','.jsx','.json','.css']], *[base / ('index' + ext) for ext in ['.ts','.tsx','.js']]]
        resolved = next((p for p in choices if p.is_file()), None)
        if resolved:
            pending.append(str(resolved.relative_to(ROOT)))
        else:
            missing.append(f'{path}: {name}')
if missing:
    raise SystemExit('Unresolved local imports: ' + repr(missing))

for path in ['tailwind.config.ts','postcss.config.js','tsconfig.json','tsconfig.app.json','tsconfig.node.json','vitest.config.ts']:
    write(path, (ROOT / path).read_text())
package = json.loads((ROOT / 'package.json').read_text())
package.update(name='spc-legends', version='1.0.0')
package['dependencies']['tar'] = '^7.5.2'
package['scripts'] = {'postinstall':'node scripts/restore-assets.mjs','dev':'vite','build':'vite build','preview':'vite preview','test':'vitest run --maxWorkers=2'}
write('package.json', json.dumps(package, indent=2) + '\n')
write('vite.config.ts', '''import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
export default defineConfig({plugins:[react()],server:{host:'127.0.0.1',port:8080},resolve:{alias:{'@':path.resolve(__dirname,'src')}}});
''')
write('src/App.tsx', '''import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './hooks/useAuth';
import Navigation, { NavigationManagedContext } from './components/Navigation';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/toaster';
import { Toaster as Sonner } from './components/ui/sonner';
const Game = lazy(() => import('./features/legends/LegendsPage'));
const Rewards = lazy(() => import('./features/legends/LegendsRewardsPage'));
const Vault = lazy(() => import('./features/legends/LegendsVaultPage'));
const Store = lazy(() => import('./features/legends/LegendsStorefrontPage'));
const Terms = lazy(() => import('./features/legends/LegendsTermsPage'));
const Auth = lazy(() => import('./pages/Auth'));
const Reset = lazy(() => import('./pages/ResetPassword'));
const queryClient = new QueryClient();
function OfficialPage() { const {pathname,search,hash} = useLocation(); useEffect(() => {window.location.assign(`https://mrcap1.com${pathname}${search}${hash}`)},[pathname,search,hash]); return <p className="pt-28 text-center text-foreground">Opening Mr. CAP Legacy...</p>; }
export default function App() { return <HelmetProvider><QueryClientProvider client={queryClient}><AuthProvider><TooltipProvider><BrowserRouter><NavigationManagedContext.Provider value={true}><Navigation/><Suspense fallback={<p className="pt-28 text-center text-foreground">Loading SPC Legends...</p>}><Routes><Route path="/" element={<Navigate to="/legends" replace/>}/><Route path="/legends" element={<Game/>}/><Route path="/legends/rewards" element={<Rewards/>}/><Route path="/legends/vault" element={<Vault/>}/><Route path="/legends/storefront" element={<Store/>}/><Route path="/legends/spend" element={<Store spend/>}/><Route path="/legends/terms" element={<Terms/>}/><Route path="/auth" element={<Auth/>}/><Route path="/auth/callback" element={<Auth/>}/><Route path="/reset-password" element={<Reset/>}/><Route path="*" element={<OfficialPage/>}/></Routes></Suspense><Toaster/><Sonner/></NavigationManagedContext.Provider></BrowserRouter></TooltipProvider></AuthProvider></QueryClientProvider></HelmetProvider>; }
''')
main = (ROOT / 'src/main.tsx').read_text().replace('createRoot(document.getElementById("root")!).render(<App />);','const root = document.getElementById("root");\nif (root) createRoot(root).render(<App />);')
write('src/main.tsx', main)
write('index.html', '''<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>SPC Legends: Spin the Mix | Mr. CAP</title><meta name="description" content="Play SPC Legends: Spin the Mix, the South Park Coalition music arcade game. Explore artist legends, Houston symbols, virtual XP and the Vault."/><meta name="robots" content="noindex,nofollow"/><meta property="og:title" content="SPC Legends: Spin the Mix | Mr. CAP"/><meta property="og:description" content="The South Park Coalition music arcade game from Mr. CAP Legacy. Virtual rewards only."/><meta property="og:type" content="website"/><meta name="twitter:card" content="summary_large_image"/><link rel="manifest" href="/legends-manifest.json"/><link rel="apple-touch-icon" href="/games/spc-legends/app/apple-touch-icon.png"/><script>window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event('lg-install-ready'))});</script></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>''')
write('.env.example', 'VITE_SUPABASE_URL=\nVITE_SUPABASE_PUBLISHABLE_KEY=\n')
write('.gitignore', 'node_modules/\ndist/\n.env\n.env.*\n!.env.example\npublic/games/\n')
write('public/_redirects', '/* /index.html 200\n')
write('public/robots.txt', 'User-agent: *\nDisallow: /\n')
write('public/legends-manifest.json', (ROOT / 'public/legends-manifest.json').read_text())
for p in (ROOT / 'drizzle/migrations').glob('*.sql'):
    if 'legends' in p.name or p.name in ['0004_migration.sql','0007_vault_purchase_write_grants.sql','0011_allow_psk13_vault_purchases.sql']:
        # Editorial seed records are not needed by a game-only repository.
        if p.name == '0009_legends_marketing_content.sql':
            continue
        write(str(p.relative_to(ROOT)), p.read_text())
(OUT / 'assets').mkdir()
with tarfile.open(OUT / 'assets/game-public-assets.tar.gz','w:gz') as archive:
    archive.add(ROOT / 'public/games/spc-legends', arcname='games/spc-legends')
write('scripts/restore-assets.mjs', '''import { x } from 'tar';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
await mkdir(publicDir, {recursive:true});
await x({file:fileURLToPath(new URL('../assets/game-public-assets.tar.gz',import.meta.url)),cwd:publicDir});
console.log('Restored SPC Legends public artwork and app icons.');
''')
write('README.md', '''# SPC Legends: Spin the Mix

Standalone React and Vite source for the SPC Legends game from Mr. CAP Legacy.
The original website and its Git sync are not changed by this repository.

## Included

- Six-reel game, artwork, pop-outs, special hits and existing guest play.
- Rewards, Vault, storefront, spending history, terms and account screens.
- Original game engines, cash catalog, payment handlers and Legends migrations.
- Public game artwork and icons packed in assets/game-public-assets.tar.gz, restored automatically after installing dependencies.
- Artist profiles and other website pages open the approved official site rather than copying unrelated pages or private drafts.

## Run locally

1. Install Node.js 20 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local`. Set only the public backend URL and publishable key for an owner-approved backend. No keys are included here.
3. Run `npm run dev`, then open the local address. `/` opens `/legends`.
4. Run `npm test`. Run `npm run build` for deployment.

Media uploaded through Lovable asset pointers uses absolute URLs on mrcap1.com. Existing soundtrack recordings also remain remotely hosted. Those services must remain available; this is not an offline music archive.

## Accounts and real payments

This is source code, not a new deployed payment service. No user records, balances, purchase records, private credentials or production data are exported.
Do not apply these migrations to the existing production database again.
To use the current Lovable Cloud backend from another origin, the owner must authorize the origin and full `/auth/callback` and `/reset-password` URLs, and verify OAuth and account access before launch. Browser sessions are origin-specific and are not transferred from mrcap1.com.
For a separate backend, provision the existing profiles and protected user_roles dependencies, apply the Legends migrations in numeric order, and deploy the included Legends functions. Server environment names are referenced in the handlers; configure their values on the server only. Never place service-role or PayPal secrets in VITE variables.
The managed Google sign-in helper also needs a compatible, authorized Lovable origin. This repository does not create or authorize a new OAuth application.
Payments and account rewards remain server verified. The $0.99 Vault prices, pack rules and game scoring are unchanged. A new deployment requires an owner-approved payment test; no real purchase was made during export.
Standalone pages are noindex by default to avoid duplicating the official site's search pages. Configure final metadata, hosting rewrites, approved origin and payment/OAuth checks before public launch. `public/_redirects` supports Netlify-style SPA hosting; GitHub Pages needs a separate SPA fallback and domain/base-path setup.

## Rights

Artwork, recordings, artist names and game assets remain the owner's materials. This repository grants no additional license or third-party distribution rights. Keep it private unless the owner approves otherwise.
''')
write('AGENTS.md', '''# Standalone game boundaries
- Preserve the client/server game rules and service-only payment/reward writes; extraction must not change balances or purchases.
- Keep the production website separate; do not reconnect its Git sync or deploy this repository without owner approval.
- Restore local public assets after install and resolve uploaded asset pointers against the official site so external hosting does not depend on Lovable-only relative paths.
- Keep website-only links on the official site and duplicate standalone metadata noindex until an independent launch is approved.
''')
print(f'Prepared {len(seen)} dependency files in {OUT}')
print('Asset pack bytes:', (OUT / 'assets/game-public-assets.tar.gz').stat().st_size)