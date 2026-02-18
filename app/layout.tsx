import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClipEngine — AI-Powered Live Seller Clip Engine",
  description:
    "Turn your live selling streams into viral short-form clips automatically. AI-powered analysis finds your best selling moments.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-gray-950 text-white">
        {children}
      </body>
    </html>
  );
}
