import { samagriImageSrc } from '@yagnika/shared';
import { cn } from '@/lib/utils';

export interface SamagriImageSource {
  slug: string;
  category: string;
  image_url?: string | null;
}

/**
 * A Samagri item's picture (uploaded photo, else generated artwork) as a square thumbnail.
 * Usable from server and client components (no hooks).
 */
export function SamagriImage({
  item,
  alt,
  size = 48,
  className,
}: {
  item: SamagriImageSource;
  /** Localised item name, or '' when the name is printed right next to the picture */
  alt: string;
  /** Rendered edge length in px */
  size?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={samagriImageSrc({ slug: item.slug, category: item.category, image_url: item.image_url ?? null })}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn('block aspect-square shrink-0 rounded-xl border border-line bg-sand object-cover', className)}
      style={{ width: size, height: size }}
    />
  );
}
