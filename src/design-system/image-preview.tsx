/** An image shown at its natural size, scaled down to fit the page. */
export function ImagePreview({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="wtt-image-preview">
      <img src={src} alt={alt} />
    </div>
  );
}
