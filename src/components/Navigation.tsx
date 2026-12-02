import { createContext, useContext, useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import mrCapCoin from "@/assets/mr-cap-coin.webp";
import ElectricIndicator from "@/components/nav/ElectricIndicator";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const primaryLinks = [
  { to: "/music", label: "Music" },
  { to: "/live", label: "Shows" },
  { to: "/merch", label: "Store" },
  { to: "/who-is-mr-cap", label: "About" },
  { to: "/booking", label: "Booking" },
];

const moreLinks = [
  { to: "/social", label: "Social" },
  { to: "/legends", label: "SPC Legends" },
  { to: "/press", label: "Press" },
  { to: "/blog", label: "Blog" },
  { to: "/videos", label: "Videos" },
  { to: "/mr-cap-discography", label: "Discography" },
  { to: "/nft", label: "NFT" },
];

// Existing page mounts are inert when the app owns the persistent header.
export const NavigationManagedContext = createContext(false);

export const PersistentNavigation = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const location = useLocation();
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  useEffect(() => {
    setIsMenuOpen(false);
    setPendingKey(null);
  }, [location.pathname]);

  const isMoreActive = moreLinks.some(link => location.pathname === link.to);
  // the item the electric underline rests under: a primary link, More, or nothing (home)
  const activeKey = pendingKey ?? primaryLinks.find((link) => location.pathname === link.to)?.to ?? (isMoreActive ? "more" : null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);

      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollHeight > 0 ? (window.scrollY / scrollHeight) * 100 : 0;
      setScrollProgress(progress);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-[var(--announcement-offset,0px)] left-0 right-0 z-50 transition-all duration-500",
        "bg-background/20 backdrop-blur-xl",
        isScrolled && "bg-background/60 border-b border-primary/10 shadow-[0_1px_30px_hsl(var(--primary)/0.05)]"
      )}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between px-6 h-16 lg:h-[72px]">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 group">
          <img 
            src={mrCapCoin} 
            alt="Mr. CAP" 
            className="w-9 h-9 rounded-full object-cover transition-transform duration-500 group-hover:rotate-[360deg]"
          />
          <div className="flex flex-col leading-none">
            <span className="font-display text-base tracking-wider text-foreground">
              MR. CAP
            </span>
            <span className="catalog-stamp mt-1 hidden sm:block">EST. HOUSTON TX</span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="relative hidden lg:flex items-center gap-8">
          {primaryLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={(event) => {
                if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setPendingKey(link.to);
              }}
              ref={(el) => { itemRefs.current[link.to] = el; }}
              aria-current={location.pathname === link.to ? "page" : undefined}
              className={cn(
                "text-[13px] font-medium tracking-widest uppercase transition-colors",
                location.pathname === link.to
                  ? "text-foreground"
                  : "text-foreground/50 hover:text-foreground"
              )}
            >
              {link.label}
            </Link>
          ))}

          {/* More Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger ref={(el) => { itemRefs.current.more = el; }} className={cn(
              "flex items-center gap-1 text-[13px] font-medium tracking-widest uppercase transition-colors outline-none",
              isMoreActive
                ? "text-foreground"
                : "text-foreground/50 hover:text-foreground"
            )}>
              More
              <ChevronDown className="w-3 h-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-card/95 backdrop-blur-xl border border-border z-50 min-w-[160px]">
              {moreLinks.map((link) => (
                <DropdownMenuItem key={link.to} asChild>
                  <Link
                    to={link.to}
                    className={cn(
                      "w-full cursor-pointer text-sm",
                      location.pathname === link.to && "text-primary"
                    )}
                  >
                    {link.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <ElectricIndicator activeKey={activeKey} activeEl={() => (activeKey ? itemRefs.current[activeKey] : null)} />
        </nav>

        {/* Right Side */}
        <div className="flex items-center gap-5">
          {/* the home page has no contact section any more; Contact is the team inbox */}
          <a
            href="mailto:music@mrcap1.com"
            className="hidden md:block text-[13px] font-medium tracking-widest uppercase text-foreground/50 hover:text-foreground transition-colors link-sweep"
          >
            Contact
          </a>
          
          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden p-2 text-foreground hover:text-primary transition-colors"
            aria-label="Toggle menu"
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </Button>
        </div>
      </div>

      {/* Scroll Progress Bar */}
      <div
        className="absolute bottom-0 left-0 h-[2px] bg-candy transition-none will-change-transform"
        style={{ width: `${scrollProgress}%` }}
      />

      {/* Mobile Menu */}
      {isMenuOpen && (
        <nav className="lg:hidden bg-background/95 backdrop-blur-xl border-t border-white/5 animate-fade-in">
          <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col gap-1">
            <Link
              to="/"
              onClick={() => setIsMenuOpen(false)}
              className={cn(
                "px-4 py-3 text-sm font-medium tracking-wide transition-colors rounded-lg",
                location.pathname === "/"
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              Home
            </Link>
            {[...primaryLinks, ...moreLinks].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setIsMenuOpen(false)}
                className={cn(
                  "px-4 py-3 text-sm font-medium tracking-wide transition-colors rounded-lg",
                  location.pathname === link.to
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                {link.label}
              </Link>
            ))}
            <a
              href="mailto:music@mrcap1.com"
              onClick={() => setIsMenuOpen(false)}
              className="px-4 py-3 text-sm font-medium tracking-wide text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors rounded-lg"
            >
              Contact
            </a>
          </div>
        </nav>
      )}
    </header>
  );
};

const Navigation = () => {
  const managed = useContext(NavigationManagedContext);
  return managed ? null : <PersistentNavigation />;
};

export default Navigation;
