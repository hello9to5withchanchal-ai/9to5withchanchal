import { resolveAssetUrl } from '../api/client';
import brandLogoImg from '../assets/images/brand_logo.png';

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
      className={`inline-flex items-center overflow-hidden rounded-xl border transition shrink-0 ${
        dark
          ? 'border-white/15 bg-[#221638] px-2.5 py-1.5 shadow-sm'
          : 'border-[#221638]/15 bg-[#221638] px-2 py-1 shadow-xs'
      }`}
    >
      <img
        src={src}
        alt={brandName}
        className={`${dark ? 'h-12' : 'h-9 sm:h-10'} w-auto object-contain`}
      />
    </span>
  );
}
