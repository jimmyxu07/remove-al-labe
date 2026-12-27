// The cookie policy: the site sets no non-essential cookies, so no consent
// banner is required; the page states that and the operator's contact.

import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function CookiesPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
