import './StoreCarousel.css';
import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ShopImage } from './catalog';
import { carouselSlides } from '../lib/storefront';

const SLIDE_MS = 6_000;

/**
 * One to three shop photos in a quiet, design-token carousel.
 *
 * It sits under the shop header as a single framed image with arrows and dots.
 * Auto-advance pauses on hover/focus and is disabled under reduced motion; the
 * keyboard and dot controls keep every slide reachable without it.
 */
export function StoreCarousel({
  images,
  shopName,
}: {
  images?: readonly string[] | null;
  shopName: string;
}) {
  const slides = useMemo(() => carouselSlides(images), [images]);
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);

  // A removed photo must never leave the track on a now-empty slide.
  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, count - 1)));
  }, [count]);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % count);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!count) return null;
  const go = (next: number) => setIndex((next + count) % count);

  // Swipe is additive to the arrow/dot controls: a short tap still reaches the
  // button underneath, while a horizontal drag changes the slide on a phone.
  function startSwipe(event: TouchEvent) {
    touchStart.current = event.touches[0]?.clientX ?? null;
    setPaused(true);
  }

  function endSwipe(event: TouchEvent) {
    const end = event.changedTouches[0]?.clientX;
    const start = touchStart.current;
    touchStart.current = null;
    setPaused(false);
    if (start == null || end == null || Math.abs(end - start) < 40) return;
    go(end < start ? index + 1 : index - 1);
  }

  return (
    <section
      className={`shop-carousel${count === 1 ? ' is-single' : ''}`}
      aria-roledescription="carousel"
      aria-label={`${shopName} photos`}
    >
      <div
        className="shop-carousel-viewport"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={startSwipe}
        onTouchEnd={endSwipe}
        onTouchCancel={() => {
          touchStart.current = null;
          setPaused(false);
        }}
      >
        <div
          className="shop-carousel-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((key, slide) => (
            <figure
              className="shop-carousel-slide"
              key={key}
              aria-hidden={slide !== index}
            >
              <ShopImage
                value={key}
                alt=""
                eager={slide === 0}
                fallbackName={shopName}
              />
            </figure>
          ))}
        </div>
        {count > 1 && (
          <>
            <button
              type="button"
              className="shop-carousel-arrow is-previous"
              aria-label="Previous photo"
              onClick={() => go(index - 1)}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="shop-carousel-arrow is-next"
              aria-label="Next photo"
              onClick={() => go(index + 1)}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="shop-carousel-count" aria-hidden="true">
              {index + 1} / {count}
            </span>
            <div className="shop-carousel-dots">
              {slides.map((key, slide) => (
                <button
                  type="button"
                  key={key}
                  className={slide === index ? 'is-active' : undefined}
                  aria-label={`Show photo ${slide + 1}`}
                  aria-current={slide === index}
                  onClick={() => setIndex(slide)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
