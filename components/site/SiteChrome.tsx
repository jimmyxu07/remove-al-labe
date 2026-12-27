// The site's shared chrome: the header every page renders first and the
// footer every page renders last. The look is this site's (graphite, one
// mint accent); the geometry is the platform frame's (ss-header, ss-container,
// ss-footer-columns). The skip link is the page's first focusable element.
//
// Free-first launch: no sign-in controls and no checkout anywhere (the header
// right end stays empty until the owner enables accounts).

import { Brand, Footer } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { uiStringsFor } from "@/lib/ui-strings";
import config from "@/lib/site-config.json";
import { SiteNavLinks } from "./SiteNavLinks";

type NavLink = { label: string; href: string };
type FooterGroup = { title: string; links: NavLink[] };

const cfg = config as {
  brandName?: string;
  brandLogo?: string;
  language?: string;
  nav?: NavLink[];
  footerGroups?: FooterGroup[];
  footerNote?: string;
};

const brandName = cfg.brandName ?? "Remove Al Labe";
const brandLogo = cfg.brandLogo;
const language = cfg.language ?? "en";
const nav = cfg.nav ?? [];
const footerGroups = cfg.footerGroups ?? [];
const footerNote = cfg.footerNote;

export function SiteHeader() {
  const t = uiStringsFor(language);
  return (
    <header className="ss-header" data-chrome="site">
      <SiteEvents />
      <a className="rl-skip" href="#main">
        {t["chrome.skip"]}
      </a>
      <div className="ss-container ss-header-row">
        <Brand name={brandName} logo={brandLogo} href="/" />
        <nav className="ss-header-nav" aria-label={t["chrome.primaryNav"]}>
          <SiteNavLinks links={nav} />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <Footer
      smallprint={
        <>
          {footerNote ? <p>{footerNote}</p> : null}
          <p>© {year} {brandName}</p>
        </>
      }
    >
      {footerGroups.map((group) => (
        <div key={group.title}>
          <h3 className="rl-footer-head">{group.title}</h3>
          <ul className="rl-footer-list">
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
