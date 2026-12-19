import React, { useState } from 'react';

interface ItemImageCarouselProps {
  photos: string[];
  title: string;
}

const ItemImageCarousel: React.FC<ItemImageCarouselProps> = ({
  photos = [],
  title,
}) => {
  const validPhotos = (photos || []).filter(Boolean);
  const [activeIdx, setActiveIdx] = useState(0);
  const currentSrc = validPhotos[activeIdx] || validPhotos[0];

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="w-full aspect-square rounded-2xl overflow-hidden bg-surface-subtle border border-border">
        {currentSrc ? (
          <img
            className="w-full h-full object-cover"
            src={currentSrc}
            alt={title}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-secondary">
            No Photo Available
          </div>
        )}
      </div>
      {validPhotos.length > 1 && (
        <div className="flex items-center justify-center gap-1.5">
          {validPhotos.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`h-10 w-10 rounded-lg overflow-hidden border-2 cursor-pointer transition ${
                idx === activeIdx
                  ? 'border-action-primary'
                  : 'border-border opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={src}
                alt={`${title} view ${idx + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ItemImageCarousel;
