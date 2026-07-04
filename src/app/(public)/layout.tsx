import { Navbar } from "@/components/layout/navbar";
import { HeadlineTicker } from "@/components/layout/headline-ticker";
import { AdBanner } from "@/components/layout/ad-banner";
import { PopupAd } from "@/components/layout/popup-ad";
import { FloatingAd } from "@/components/ads/floating-ad";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HeadlineTicker />
      <Navbar />
      <AdBanner type="header_banner" className="w-full" />
      <main className="min-h-screen pb-14">{children}</main>
      <AdBanner type="footer_banner" className="w-full" />
      <PopupAd />
      <FloatingAd />
    </>
  );
}
