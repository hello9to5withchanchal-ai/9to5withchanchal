import { resolveAssetUrl } from '../api/client';
import brandLogoImg from '../assets/images/brand_logo.webp';

interface BrandMarkProps {
  brandName?: string;
  logoUrl?: string;
  dark?: boolean;
}

export function BrandMark({
  brandName = '9to5withChanchal',
  logoUrl = '',
  dark = false,
}: BrandMarkProps) {
  const src = logoUrl ? resolveAssetUrl(logoUrl) : brandLogoImg;

  return (
    <span
      className={`inline-flex shrink-0 items-center overflow-hidden rounded-xl border transition ${
        dark
          ? 'border-white/15 bg-[#1B1734] px-2.5 py-1.5 shadow-sm'
          : 'border-[var(--navy)]/15 bg-[#1B1734] px-2 py-1 shadow-xs'
      }`}
    >
      <img
        src={src}
        alt={brandName}
        className={`${dark ? 'h-10 sm:h-11' : 'h-8 sm:h-9'} w-auto object-contain`}
      />
    </span>
  );
}
