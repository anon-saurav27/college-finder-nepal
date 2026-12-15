'use client';

import React, { useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface GalleryImageItem {
  id: string;
  url: string;
  caption: string;
}

interface CampusGalleryProps {
  institutionName: string;
  images: GalleryImageItem[];
}

export function CampusGallery({ institutionName, images }: CampusGalleryProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  if (!images || images.length === 0) {
    return null;
  }

  const openLightbox = (index: number) => {
    setActiveIndex(index);
    dialogRef.current?.showModal();
  };

  const closeLightbox = () => {
    dialogRef.current?.close();
  };

  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isInDialog =
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width;
    if (!isInDialog) {
      dialog.close();
    }
  };

  const currentImage = images[activeIndex] || images[0];

  return (
    <section data-testid="campus-gallery" className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-blue-600" />
          <h2 className="font-serif text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            Campus Gallery
          </h2>
        </div>
        <span className="text-xs font-medium tabular-nums text-slate-500">
          {images.length} Photos
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {images.map((img, idx) => {
          const isLead = idx === 0 && images.length >= 4;
          const isWideFourth = idx === 3 && images.length === 4;
          return (
            <button
              key={img.id}
              type="button"
              onClick={() => openLightbox(idx)}
              aria-label={`View photo: ${img.caption}`}
              className={`group relative overflow-hidden rounded-2xl bg-slate-100 text-left shadow-sm ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-800 dark:ring-slate-800 ${
                isLead
                  ? 'sm:col-span-2 lg:col-span-2 lg:row-span-2'
                  : isWideFourth
                    ? 'sm:col-span-2 lg:col-span-2'
                    : ''
              }`}
            >
              <img
                src={img.url}
                alt={`${institutionName} — ${img.caption}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                width={isLead ? 900 : 600}
                height={isLead ? 675 : 450}
                className={`w-full object-cover transition duration-500 group-hover:scale-105 ${
                  isLead
                    ? 'aspect-[4/3] lg:h-full lg:aspect-auto'
                    : isWideFourth
                      ? 'aspect-[4/3] lg:aspect-[16/7]'
                      : 'aspect-[4/3]'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent opacity-80 transition group-hover:opacity-100" />
              <p className="absolute bottom-3 left-3.5 right-3.5 line-clamp-2 text-xs font-medium text-white drop-shadow">
                {img.caption}
              </p>
            </button>
          );
        })}
      </div>

      {/* Native <dialog> Lightbox */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as any)}
        onClick={handleDialogClick}
        aria-label={`${institutionName} Photo Gallery Viewer`}
        className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/80 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold">{institutionName}</h3>
            <p className="text-xs text-slate-500">
              {activeIndex + 1} / {images.length} — {currentImage.caption}
            </p>
          </div>
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Close gallery viewer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative bg-slate-950">
          <img
            src={currentImage.url}
            alt={`${institutionName} — ${currentImage.caption}`}
            fetchPriority="low"
            loading="lazy"
            decoding="async"
            width={1200}
            height={750}
            className="aspect-[16/10] max-h-[70dvh] w-full object-contain"
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                }
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-900 shadow-md hover:bg-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-900 shadow-md hover:bg-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}
