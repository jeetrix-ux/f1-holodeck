import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "F1 Telemetry Holodeck",
  description: "3D Formula 1 telemetry playback with braking-zone analysis powered by OpenF1 and FastAPI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
