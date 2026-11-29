import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CallCraft — Voice rooms with an AI forward-deployed engineer",
    template: "%s · CallCraft",
  },
  description:
    "Audio-only voice rooms where an AI forward-deployed engineer turns your conversation into a live website specification.",
};

export const viewport: Viewport = {
  themeColor: "#06070b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
