"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string | null;
  alt: string;
  isNew: boolean;
  isFeatured: boolean;
};

export default function ProductImageViewer({
  src,
  alt,
  isNew,
  isFeatured,
}: Props) {
  const [open, setOpen] = useState(false);
  const imageButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      imageButtonRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <div className="relative flex aspect-[4/5] max-h-[390px] items-center justify-center overflow-hidden rounded-lg bg-[#F7F4EC] p-0">
        {src ? (
          <button
            ref={imageButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Enlarge image of ${alt}`}
            className="storefront-interactive absolute inset-0 flex cursor-zoom-in items-center justify-center"
          >
            <img
              src={src}
              alt={alt}
              className="h-full w-full object-contain"
            />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-3 py-1.5 text-[10px] font-semibold text-white sm:text-xs">
              Tap to enlarge
            </span>
          </button>
        ) : (
          <div className="text-center text-xs text-gray-400">
            Product image unavailable
          </div>
        )}

        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {isNew && (
            <span className="rounded-full bg-[#25BDB8] px-2 py-1 text-[9px] font-bold text-white sm:text-xs">
              NEW
            </span>
          )}
          {isFeatured && (
            <span className="rounded-full bg-[#25F4EE] px-2 py-1 text-[9px] font-bold text-gray-900 sm:text-xs">
              FEATURED
            </span>
          )}
        </div>
      </div>

      {open && src && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} image preview`}
        >
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-zoom-out"
          />

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close image preview"
            className="storefront-interactive absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-3xl text-gray-900 shadow-lg"
          >
            ×
          </button>

          <img
            src={src}
            alt={alt}
            className="pointer-events-none relative z-[1] max-h-[88vh] max-w-[92vw] object-contain"
          />
        </div>
      )}
    </>
  );
}
