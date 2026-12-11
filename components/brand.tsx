import Link from "next/link";
import { Leaf } from "lucide-react";
export function Brand() {
  return <Link href="/" className="brand" aria-label="MealLedger home"><span><Leaf size={22} aria-hidden="true" /></span>MealLedger</Link>;
}
