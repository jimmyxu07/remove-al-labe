"use client";

// The site's shared chrome: the header every page renders first and the
// footer every page renders last. The look is this site's (graphite, one
// mint accent); the geometry is the platform frame's (ss-header, ss-container,
// ss-footer-columns). The skip link is the page's first focusable element.
//
// Free-first launch: no sign-in controls and no checkout anywhere (the header
// right end stays empty until the owner enables accounts). Both components
// take the site's SiteConfig as a prop and render exactly what it names:
// the header strip from config.nav, the brand mark from config.brandLogo,
// the footer columns from config.footerGroups.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand, Footer } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import { SiteNavLinks } from "./SiteNavLinks";
import { SubscribeForm } from "./SubscribeForm";

const norm = (path: string) => (path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path);

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const t = uiStringsFor(config.language);
  // The current path comes from the router so aria-current never depends on
  // each page passing it; a page may still pass currentPath to override it.
  const pathname = usePathname() ?? "/";
  const here = norm(currentPath ?? pathname);
  return (
    <header className="ss-header" data-chrome="site">
      <SiteEvents />
      <a className="rl-skip" href="#main">
        {t["chrome.skip"]}
      </a>
      <div className="ss-container ss-header-row">
        <Brand
          name={config.brandName}
          logo={config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} /> : undefined}
          href="/"
        />
        <nav className="ss-header-nav" aria-label={t["chrome.primaryNav"]}>
          <SiteNavLinks links={config.nav} currentPath={here} />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const year = new Date().getFullYear();
  const t = uiStringsFor(config.language);
  return (
    <Footer
      smallprint={
        <>
          {config.footerNote ? <p>{config.footerNote}</p> : null}
          <p>© {year} {config.brandName}</p>
        </>
      }
    >
      <div>
        <h3 className="rl-footer-head">{t["subscribe.button"]}</h3>
        <SubscribeForm t={t} id="footer-subscribe" />
      </div>
      {(config.footerGroups ?? []).map((group) => (
        <div key={group.title}>
          <h3 className="rl-footer-head">{group.title}</h3>
          <ul className="rl-footer-list">
            {group.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
