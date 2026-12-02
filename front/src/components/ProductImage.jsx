import { HiOutlineCube } from "react-icons/hi";

/**
 * Product image with a graceful placeholder.
 * `imageLink` is a user supplied URL (admin panel) and may point anywhere, so we render a
 * plain <img> instead of routing arbitrary hosts through the Next.js image optimizer.
 */
function ProductImage({ src, alt, className = "" }) {
  if (!src) {
    return (
      <div
        aria-hidden="true"
        className={`flex items-center justify-center bg-gradient-to-br from-primary-100 to-primary-50 text-primary-900 ${className}`}
      >
        <HiOutlineCube className="w-10 h-10 opacity-50" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" decoding="async" className={className} />
  );
}

export default ProductImage;
