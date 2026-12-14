import './StoreCarousel.css';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ShopImage } from './catalog';
import { carouselSlides } from '../lib/storefront';

// Mirrored into CSS through a custom property, so the progress meter and the
// photo drift finish together before the next slide comes in.
const SLIDE_MS = 6_000;

/**
 * One to three shop photos in a photo-led carousel.
 *
 * A segmented autoplay meter replaces the old numeric badge: each segment is
 * both a navigation control and the current photo's progress. The active photo
 * drifts gently while it is shown. Auto-advance pauses on pointer hover,
 * touch, and keyboard focus, and stops entirely under reduced motion because
 * the CSS animation that drives it is removed.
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
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === 'undefined' || !document.hidden,
  );
  const touchStart = useRef<number | null>(null);
  const paused = hovered || focused || touching || !pageVisible;

  // A removed photo must never leave the track on a now-empty slide.
  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, count - 1)));
  }, [count]);

  // The progress fill is the clock: when its animation ends we move on. That
  // keeps the meter, the photo drift, and the pause states in sync without a
  // timer, and reduced-motion CSS removes the animation (and the advance).
  useEffect(() => {
    const updateVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', updateVisibility);
    return () =>
      document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  if (!count) return null;
  const show = (next: number) => setIndex(((next % count) + count) % count);

  function handleProgressEnd(event: AnimationEvent<HTMLSpanElement>) {
    if (event.animationName !== 'shop-carousel-progress' || paused) return;
    show(index + 1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (count < 2) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + 1);
    }
  }

  // Swipe is additive to the arrow and meter controls: a short tap still
  // reaches the button underneath, while a horizontal drag changes the slide
  // on a phone.
  function startSwipe(event: TouchEvent<HTMLDivElement>) {
    touchStart.current = event.touches[0]?.clientX ?? null;
    setTouching(true);
  }

  function endSwipe(event: TouchEvent<HTMLDivElement>) {
    const end = event.changedTouches[0]?.clientX;
    const start = touchStart.current;
    touchStart.current = null;
    setTouching(false);
    if (start == null || end == null || Math.abs(end - start) < 40) return;
    show(end < start ? index + 1 : index - 1);
  }

  function cancelSwipe() {
    touchStart.current = null;
    setTouching(false);
  }

  return (
    <section
      className={`shop-carousel${count === 1 ? ' is-single' : ''}${
        paused ? ' is-paused' : ''
      }`}
      style={{ '--shop-carousel-slide-ms': `${SLIDE_MS}ms` } as CSSProperties}
      aria-roledescription="carousel"
      aria-label={`${shopName} photos`}
      onKeyDown={handleKeyDown}
    >
      <div
        className="shop-carousel-viewport"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setHovered(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setHovered(false);
        }}
        // Only keyboard-origin focus should hold autoplay. A mouse click on an
        // arrow keeps focus on it, and pausing until the visitor clicks away
        // would make the slideshow look broken.
        onFocusCapture={(event) => {
          if ((event.target as HTMLElement).matches(':focus-visible')) {
            setFocused(true);
          }
        }}
        onBlurCapture={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setFocused(false);
          }
        }}
        onTouchStart={startSwipe}
        onTouchEnd={endSwipe}
        onTouchCancel={cancelSwipe}
      >
        <div
          className="shop-carousel-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((key, slide) => (
            <figure
              className={`shop-carousel-slide${
                slide === index ? ' is-active' : ''
              }`}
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
              onClick={() => show(index - 1)}
            >
              <ChevronLeft size={21} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="shop-carousel-arrow is-next"
              aria-label="Next photo"
              onClick={() => show(index + 1)}
            >
              <ChevronRight size={21} aria-hidden="true" />
            </button>
            <div className="shop-carousel-progress">
              {slides.map((key, slide) => (
                <button
                  type="button"
                  key={key}
                  className={`shop-carousel-progress-step${
                    slide === index ? ' is-active' : ''
                  }`}
                  aria-label={`Show photo ${slide + 1}`}
                  aria-current={slide === index ? 'true' : undefined}
                  onClick={() => show(slide)}
                >
                  <span
                    className="shop-carousel-progress-track"
                    aria-hidden="true"
                  >
                    {slide === index && (
                      <span
                        className="shop-carousel-progress-fill"
                        onAnimationEnd={handleProgressEnd}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
