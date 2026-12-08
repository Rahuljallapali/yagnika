import { poojaDeityImage, poojaImageSrc } from '@yagnika/shared';
import { cn } from '@/lib/utils';

/**
 * Attribution for the default deity picture (required by CC BY / CC BY-SA licences). Renders
 * nothing when an Admin photo is uploaded or the pooja uses generated artwork. Use it wherever the
 * picture is shown large; cards and thumbnails don't need it.
 * `template` is e.g. "Image: {credit} ({license})".
 */
export function DeityCredit({ pooja, template, className }: { pooja: Pick<PoojaImageSource, 'slug' | 'image_url'>; template: string; className?: string }) {
  if (pooja.image_url?.trim()) return null;
  const img = poojaDeityImage(pooja.slug);
  if (!img) return null;
  const text = template.replace('{credit}', img.credit).replace('{license}', img.license);
  return (
    <p className={cn('text-[11px] leading-snug text-muted', className)}>
      <a href={img.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-saffron hover:underline">
        {text}
      </a>
    </p>
  );
}

export interface PoojaImageSource {
  slug: string;
  deity: string;
  image_url?: string | null;
  categorySlug?: string | null;
}

/**
 * A pooja's picture: the photo uploaded by Admin, else the default deity picture (site-relative
 * /deities/… file), else its generated artwork. Plain <img> so data-URI artwork, local files and
 * Supabase public URLs all work without an image-optimisation round trip; 4:3 boxes use
 * object-cover (the pictures are composed 4:3). Usable from server and client components (no hooks).
 */
export function PoojaImage({
  pooja,
  alt,
  className,
  ratio = '4/3',
  rounded = 'arch',
  eager = false,
}: {
  pooja: PoojaImageSource;
  /** Localised pooja name, or '' when the name is printed right next to the picture */
  alt: string;
  className?: string;
  /** '4/3' (cards, heroes) · 'square' (thumbnails) · 'fill' (sized by className) */
  ratio?: '4/3' | 'square' | 'fill';
  rounded?: 'arch' | 'xl' | '2xl' | 'none';
  eager?: boolean;
}) {
  const src = poojaImageSrc({ slug: pooja.slug, deity: pooja.deity, categorySlug: pooja.categorySlug ?? undefined, image_url: pooja.image_url ?? null });
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={ratio === 'square' ? 400 : 800}
      height={ratio === 'square' ? 400 : 600}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn(
        'block bg-sand object-cover',
        ratio === '4/3' && 'aspect-[4/3] w-full',
        ratio === 'square' && 'aspect-square',
        rounded === 'arch' && 'rounded-t-[2rem] rounded-b-xl',
        rounded === 'xl' && 'rounded-xl',
        rounded === '2xl' && 'rounded-2xl',
        className,
      )}
    />
  );
}
