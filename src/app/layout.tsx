import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "복약·식단·음주 건강 체크",
  description: "복용 중인 약과 식단, 음주의 상호작용을 확인하는 참고용 앱",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen pb-24 font-sans antialiased">{children}</body>
    </html>
  );
}
