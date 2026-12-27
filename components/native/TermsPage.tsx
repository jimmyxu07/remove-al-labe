// The terms of service: what the service is, what visitors may use it for,
// and the limits both sides accept.

import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function TermsPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
