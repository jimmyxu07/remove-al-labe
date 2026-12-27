// The privacy policy: what the site collects (almost nothing), where the
// visitor's files stay (their device), and how to reach the operator.

import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function PrivacyPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
