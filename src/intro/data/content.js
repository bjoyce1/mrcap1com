// Site copy + editorial data, adapted from the live mrcap1.com pages
// (/, /who-is-mr-cap, /south-park-coalition, /live, /booking, /press, /videos, /nft, /art-of-ism, /merch, /blog).

export const SOCIALS = [
  { id: 'spotify', label: 'Spotify', href: 'https://open.spotify.com/artist/69pjfQNXA1xjusnI2wfgug' },
  { id: 'apple', label: 'Apple Music', href: 'https://music.apple.com/us/artist/mr-cap/555450213' },
  { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@mrcap1' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/mrcapism/' },
  { id: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/@mrcapism' },
  { id: 'x', label: 'X', href: 'https://x.com/mrcap1' },
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/mrcap11' },
];

export const CONTACT = {
  email: 'music@mrcap1.com',
  cashapp: '$CorneliusAPratt',
  zelle: '713-423-5333 (Cap Distributions)',
  bookSpc: 'https://bookspc.com/artists/mr-cap',
};

export const ROLES = [
  ['01', 'Artist', 'Three decades of narrative-driven Southern hip-hop, from cassette-era South Park to global streaming.'],
  ['02', 'South Park Coalition', 'Original Member of the South Park Coalition, the DIY collective that wrote the independent playbook for Houston.'],
  ['03', 'Entrepreneur', 'Founder of CAP Distributions, Mortuary Media LLC and a creative agency: infrastructure other artists rent.'],
  ['04', 'Cultural Architect', 'Documentary contributor, blockchain pioneer, Capicoin builder, engineering the systems the next era will use.'],
];

// The years: five beats, each with its own picture in the 3D world (gl/universe.js). A picture with a
// caption hangs as a paper print; an album cover hangs as a sleeve. The albums themselves are on the wall in SOUND.
export const TIMELINE = [
  { year: '1987', tag: 'Foundation', title: 'The Foundation', text: 'South Park, Houston. Son of two musicians, on stage at eight years old. Where the ISM was born.', art: { src: '/intro/img/story/houston-skyline.webp', caption: 'H-Town', w: 1.5, h: 1 } },
  { year: '1990s', tag: 'Coalition', title: 'South Park Coalition', text: 'Joins the collective that codified independence for Houston hip-hop, alongside K-Rino, Klondike Kat and Point Blank.', art: { src: '/intro/img/story/mixing-board.webp', caption: 'On the boards', w: 2, h: 3 } },
  { year: '2005', tag: 'Catalog', title: 'O.N.E. on O.N.E.', text: 'The grind years. Independent releases that built a catalog and a reputation, one record at a time.', art: { src: '/intro/img/covers/one-on-one.jpg' } },
  { year: '2019', tag: 'Opus', title: 'The Art of ISM', text: 'The statement album, distributed by Sony Music / The Orchard. A philosophy pressed to wax.', art: { src: '/intro/img/covers/art-of-ism.webp' } },
  { year: 'NOW', tag: 'Era', title: 'Legacy in Motion', text: 'The Art of ISM book, new music, Capicoin (CCHX). The story is still being written.', art: { src: '/intro/img/story/spc-austin-2025.webp', caption: 'SPC · Austin 2025', w: 0.78, h: 1 } },
];

export const GALLERY = [
  { src: '/intro/img/story/childhood.webp', caption: 'Origin · Houston', w: 1, h: 1 },
  { src: '/intro/img/story/studio.jpg', caption: "Keep'em Clappin", w: 1, h: 1 },
];

export const NFT = {
  collection: 'The Art of ISM (NFT album)',
  chain: 'Ethereum',
  standard: 'ERC-1155',
  contract: '0x495f947276749ce646f68ac8c248420045cb7b5e',
  creator: '0xf69120023756f1d1f539c23ade135efb66e3f494',
  opensea: 'https://opensea.io/mrcap1/created',
  etherscan: 'https://etherscan.io/address/0x495f947276749ce646f68ac8c248420045cb7b5e',
};

export const BOOK = {
  title: 'The Art of ISM',
  kicker: 'A Code of Thought, Movement, and Mastery',
  text: "A philosophy built from experience. Refined through movement. Tested under pressure. This isn't just something you read. It's something you live.",
  features: ['11 immersive chapters', 'Exclusive ISM codes', 'The quote vault', 'Interactive experience'],
  href: 'https://theartofism.com/',
  vinyl: '/albums/the-art-of-ism',
};

export const DOCUMENTARY = {
  title: 'The Life: Sex Trafficking and Modern-Day Slavery',
  note: 'PBS documentary · Featured contributor · 2024 Lone Star Emmy Award winner',
  text: 'Mr. CAP contributes firsthand perspective, using the platform for community engagement and cultural commentary that reaches well outside the record.',
  href: 'https://www.pbs.org/show/the-life/',
  img: '/intro/img/story/the-life-documentary.webp',
};

export const VIDEOS = [
  { id: 'nojd0u9jBr0', title: 'Limitless ft. K-Rino', kind: 'Official Music Video', len: '3:38', year: 2021 },
  { id: 'VxHenx3r9F4', title: 'Space Aged ISM ft. Desiree McKinney', kind: 'Music Video', len: '3:37', year: 2020 },
  { id: 'eId0L7j4B6c', title: 'Nothing Without It ft. Andre Killian, Jhiame Sinatra & Da Homie', kind: 'Music Video', len: '5:12', year: 2020 },
  { id: 'aLpEsr5KF8I', title: 'Enough Is Enough ft. Jhiame Sinatra', kind: 'Music Video · RIP George Floyd', len: '3:53', year: 2020 },
  { id: 'Zd1uuyF3-u8', title: 'Top Living: Da Homie ft. King Prez & Mr. CAP', kind: 'Feature', len: '3:17', year: 2020 },
  { id: 'p1TMvshzCkc', title: 'B Where U R: Original G-Man of Hip Hop', kind: 'Feature', len: '3:59', year: 2020 },
  { id: 'JFsq-WE5tIo', title: 'Money Mission & Go', kind: 'Promo', len: '2:17', year: 2020 },
  { id: '1s9lTNn2l5Q', title: 'PWA (Power Weed & Alcohol)', kind: 'Drop', len: '1:01', year: 2023 },
  { id: '2s-6lwNxwEA', title: 'Point Blank B-Day Bash', kind: 'Live · K-Rino & Klondike Kat', len: '1:31', year: 2019 },
];

// stages already played, undated on purpose: a list of finished shows reads as an empty calendar
export const VENUES = ['House of Blues', 'Warehouse Live', 'Trees', 'Paper Tiger', 'Flamingo Cantina'];

export const BOOKING_TYPES = [
  { value: 'show', label: 'Live Performance', text: 'Full headline set or featured appearance: clubs, festivals, private events. Classic SPC era to current releases.' },
  { value: 'feature', label: 'Verse / Feature', text: 'Custom verses delivered on schedule with professional recording quality. One revision pass included.' },
  { value: 'interview', label: 'Interview / Podcast', text: 'Houston hip-hop history, the SPC, music-business independence. Remote or in person.' },
  { value: 'speaking', label: 'Speaking Engagement', text: 'Ownership, independence and longevity, for schools, conferences and community programs. Includes Q&A.' },
  { value: 'other', label: 'Other', text: '' },
];

export const STORE_URL = '/merch';

export const JOURNAL = [
  { title: 'Legacy Energy and Building a Digital Empire', cat: 'Music Industry Playbook', date: 'Mar 23, 2026', img: '/intro/img/blog/digital-empire.webp', href: '/blog/the-hustle-doesnt-age-it-evolves-mr-cap-on-legacy-energy-and-building-a-digital-empire' },
  { title: 'Why Music NFTs Will Change the Way You Collect Houston Hip Hop', cat: 'NFT Art & Music', date: 'Mar 19, 2026', img: '/intro/img/blog/music-nfts.webp', href: '/blog/why-music-nfts-will-change-the-way-you-collect-houston-hip-hop' },
  { title: '10 Things You Should Know About the South Park Coalition', cat: 'South Park Coalition', date: 'Mar 15, 2025', img: '/intro/img/blog/spc-10-things.jpg', href: '/blog/10-things-south-park-coalition' },
  { title: "Why 'Bet'n On Me' Is More Than a Song", cat: 'Behind the Music', date: 'Dec 19, 2024', img: '/intro/img/blog/betn-on-me.webp', href: '/blog/why-betn-on-me-is-more-than-a-song' },
  { title: "The Untold Story of Mr. CAP: Houston's Hidden Architect", cat: 'Houston Hip-Hop History', date: '2024', img: '/intro/img/blog/untold-story.webp', href: '/blog/the-untold-story-of-mr-cap' },
  { title: "How Blockchain, NFTs and Hip-Hop Collide", cat: 'Blockchain & AI', date: '2023', img: '/intro/img/blog/blockchain-nfts.webp', href: '/blog/blockchain-nfts-and-hip-hop-mr-cap' },
];

export const MORE_LINKS = [
  ['Full biography', '/who-is-mr-cap'],
  ['South Park Coalition archive', '/south-park-coalition'],
  ['Houston hip-hop history', '/houston-hip-hop-history'],
  ['Press kit', '/press#press-kit'],
  ['Discography', '/mr-cap-discography'],
  ['Journal', '/blog'],
  ['Privacy policy', '/privacy'],
];

// the three places on the site the story hands off to
export const WORLDS = [
  ['The Record Shop', '/music'],
  ['SPC Legends', '/legends'],
  ['Social', '/social'],
];
