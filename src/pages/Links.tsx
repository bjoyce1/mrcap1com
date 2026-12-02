import { ExternalLink, Music, Calendar, ShoppingBag, Mail, Disc3, Users, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { EarlyAccessCard } from "@/components/music/EarlyAccess";
import Navigation from "@/components/Navigation";
import mrCapLogo from "@/assets/mr-cap-logo.webp";
import SEO from "@/components/SEO";
import { routeSeo } from "@/seo/routes";
import { SOCIAL_ACCOUNTS } from "@/features/social/accounts";
import { SocialGlyph } from "@/features/social/SocialGlyph";

const links = [
  {
    title: "🎵 Latest Music",
    description: "Stream on Spotify, Apple Music & more",
    url: "https://open.spotify.com/artist/69pjfQNXA1xjusnI2wfgug",
    icon: Music,
    featured: true,
  },
  {
    title: "🎤 Book a Show",
    description: "Bring Mr. CAP to your event",
    url: "https://bookspc.com/artists/mr-cap",
    internal: false,
    icon: Calendar,
  },
  {
    title: "🛒 Trap University Merch",
    description: "Official streetwear collection",
    url: "/merch",
    internal: true,
    icon: ShoppingBag,
  },
  {
    title: "🎨 NFT Art Gallery",
    description: "Collect exclusive digital art",
    url: "/nft",
    internal: true,
    icon: Sparkles,
  },
  {
    title: "📰 Press Kit",
    description: "Bios, photos, logos and press",
    url: "/press#press-kit",
    internal: true,
    icon: Users,
  },
  {
    title: "🎹 Discography",
    description: "35+ years of music",
    url: "/mr-cap-discography",
    internal: true,
    icon: Disc3,
  },
  {
    title: "🎬 Videos",
    description: "Music videos and the @mrcapism TikTok feed",
    url: "/videos",
    internal: true,
    icon: Sparkles,
  },
];


const Links = () => {
  return (
    <>
      <SEO entry={routeSeo("/links")} />

      <div className="min-h-screen bg-background text-foreground">
        <Navigation />
        {/* Decorative background */}
        <div className="fixed inset-0 pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-flux-accent/5" />
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-flux-accent/10 rounded-full blur-3xl" />
        </div>

        <main className="relative z-10 max-w-md mx-auto px-4 py-12">
          {/* Profile Header */}
          <div className="text-center mb-8">
            <div className="w-28 h-28 mx-auto mb-4 rounded-full overflow-hidden border-4 border-primary/20 shadow-lg shadow-primary/20">
              <img 
                src={mrCapLogo} 
                alt="Mr. CAP" 
                className="w-full h-full object-cover"
              />
            </div>
            <h1 className="mb-1 text-2xl font-display font-bold">
              Mr. CAP
              <span className="mt-1 block font-sans text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Music, Videos & Links
              </span>
            </h1>
            <p className="text-muted-foreground text-sm">
              Houston Hip-Hop Legend • Original Member of the South Park Coalition
            </p>
          </div>

          {/* Main Links */}
          <div className="space-y-3 mb-8">
            {links.map((link) => {
              const Icon = link.icon;
              const content = (
                <div className={`
                  group relative w-full p-4 rounded-xl border transition-all duration-300
                  ${link.featured 
                    ? 'bg-gradient-to-r from-primary/20 to-flux-accent/20 border-primary/30 hover:border-primary/50' 
                    : 'bg-card/50 border-border/50 hover:border-primary/30 hover:bg-card/80'
                  }
                `}>
                  <div className="flex items-center gap-4">
                    <div className={`
                      w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
                      ${link.featured ? 'bg-primary/20' : 'bg-card'}
                    `}>
                      <Icon className={`w-5 h-5 ${link.featured ? 'text-primary' : 'text-muted-foreground group-hover:text-primary transition-colors'}`} />
                    </div>
                    <div className="flex-1 text-left">
                      <h3 className="font-medium text-sm">{link.title}</h3>
                      <p className="text-xs text-muted-foreground">{link.description}</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-muted-foreground opacity-50 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              );

              return link.internal ? (
                <Link key={link.title} to={link.url} className="block">
                  {content}
                </Link>
              ) : (
                <a key={link.title} href={link.url} target="_blank" rel="noopener noreferrer" className="block">
                  {content}
                </a>
              );
            })}
          </div>

          {/* Social Links */}
          <div className="flex flex-wrap justify-center gap-3 mb-3">
            {SOCIAL_ACCOUNTS.map((social) => (
              <a
                key={social.id}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer me"
                className="w-11 h-11 rounded-full bg-card border border-border flex items-center justify-center hover:scale-110 transition-transform"
                style={{ color: social.color }}
                title={`${social.name} ${social.handle}`}
                aria-label={`Mr. CAP on ${social.name}`}
              >
                <SocialGlyph id={social.id} className="w-5 h-5" />
              </a>
            ))}
          </div>
          <p className="text-center mb-8">
            <Link to="/social" className="text-sm text-primary hover:underline">Every official account</Link>
          </p>

          {/* Newsletter Signup */}
          <div className="mb-8">
            <EarlyAccessCard source="links" />
          </div>

          {/* Website Link */}
          <div className="text-center">
            <Link 
              to="/" 
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <span>Visit Full Website</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </main>
      </div>
    </>
  );
};

export default Links;
