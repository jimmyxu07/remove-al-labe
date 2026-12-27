// The refund policy: what a buyer bought, when a refund applies, how to
// request one step by step, and the questions buyers ask before writing in.

import { LegalDoc } from "./LegalDoc";
import type { NativeRouteProps } from "./registry";

export default function RefundPage(props: NativeRouteProps) {
  return <LegalDoc {...props} />;
}
