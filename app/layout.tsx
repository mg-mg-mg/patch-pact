import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Patch Pact — a scope checker for AI-generated Git patches",
  description: "Check staged Git changes against a scope contract and turn violations into a correction request. All in your browser.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
