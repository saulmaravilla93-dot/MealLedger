import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "MealLedger · Every ingredient counts", description: "Budget meals and price recipes with the real cost of every ingredient." };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
