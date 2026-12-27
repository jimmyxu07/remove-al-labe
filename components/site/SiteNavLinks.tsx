"use client";

// The header's nav row. A client island only so the active link can carry
// aria-current="page"; the links themselves arrive as props (a client
// component never reads lib/site-config.json itself).

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLink = { label: string; href: string };

const norm = (path: string) => (path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path);

export function SiteNavLinks({ links, currentPath }: { links: NavLink[]; currentPath?: string }) {
  const pathname = usePathname() ?? "/";
  const here = norm(currentPath ?? pathname);
  return (
    <ul className="rl-nav-list">
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href} aria-current={here === norm(link.href) ? "page" : undefined}>
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
