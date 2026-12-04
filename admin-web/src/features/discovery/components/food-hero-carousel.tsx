"use client";

import {
  AnimatePresence,
  motion,
  type PanInfo,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { demoImages } from "@/lib/demo-images";

export interface FoodHeroSlide {
  category: string;
  eta: string;
  id: string;
  image: string;
  rating: string;
  restaurant: string;
  subtitle: string;
  title: string;
}

const foodHeroSlides: FoodHeroSlide[] = [
  {
    category: "Pizza",
    eta: "20–28 min",
    id: "pizza",
    image: demoImages.pizzaOven,
    rating: "4.8",
    restaurant: "Stone Oven Pizza Co.",
    subtitle: "Crisp edges, warm centres",
    title: "Wood-fired favourites",
  },
  {
    category: "Biryani",
    eta: "25–35 min",
    id: "biryani",
    image: demoImages.biryani,
    rating: "4.7",
    restaurant: "The Spice Garden",
    subtitle: "Rich, fragrant and local",
    title: "Aromatic comfort",
  },
  {
    category: "Burgers",
    eta: "19–27 min",
    id: "burgers",
    image: demoImages.burgerStack,
    rating: "4.6",
    restaurant: "Borough Burger",
    subtitle: "Stacked and satisfying",
    title: "Big comfort food",
  },
  {
    category: "Desserts",
    eta: "15–25 min",
    id: "desserts",
    image: demoImages.dessert,
    rating: "4.5",
    restaurant: "Midnight Bakes",
    subtitle: "A softer finish",
    title: "Something sweet",
  },
  {
    category: "Beverages",
    eta: "10–20 min",
    id: "beverages",
    image: demoImages.juice,
    rating: "4.6",
    restaurant: "Citrus Café",
    subtitle: "Cold, fresh and ready",
    title: "Pour something good",
  },
];

const wrapIndex = (index: number) => (index + foodHeroSlides.length) % foodHeroSlides.length;

export function FoodHeroCarousel({ className = "" }: { className?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const [[activeIndex, direction], setSlide] = useState<[number, number]>([0, 0]);
  const [isPaused, setIsPaused] = useState(false);
  const [isDocumentVisible, setIsDocumentVisible] = useState(true);
  const autoplayRef = useRef<number | null>(null);
  const dragX = useMotionValue(0);
  const dragScale = useTransform(dragX, [-200, 0, 200], [0.92, 1, 0.92]);
  const dragRotate = useTransform(dragX, [-200, 0, 200], [-4, 0, 4]);
  const dragOpacity = useTransform(dragX, [-200, 0, 200], [0.6, 1, 0.6]);
  const dragBrightness = useTransform(
    dragX,
    [-160, 0, 160],
    ["brightness(0.85)", "brightness(1)", "brightness(0.85)"],
  );

  const springDragX = useSpring(dragX, { stiffness: 400, damping: 30 });
  const springDragScale = useSpring(dragScale, { stiffness: 300, damping: 25 });
  const springDragRotate = useSpring(dragRotate, { stiffness: 300, damping: 25 });
  const springDragOpacity = useSpring(dragOpacity, { stiffness: 300, damping: 25 });

  const activeSlide = foodHeroSlides[activeIndex];

  const changeSlide = useCallback((nextIndex: number, nextDirection: number) => {
    setSlide([wrapIndex(nextIndex), nextDirection]);
  }, []);

  const resetAutoplay = useCallback(() => {
    if (autoplayRef.current) window.clearTimeout(autoplayRef.current);
    if (isPaused || !isDocumentVisible) return;
    autoplayRef.current = window.setTimeout(() => {
      changeSlide(activeIndex + 1, 1);
    }, 6000);
  }, [activeIndex, changeSlide, isDocumentVisible, isPaused]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    resetAutoplay();
    return () => {
      if (autoplayRef.current) window.clearTimeout(autoplayRef.current);
    };
  }, [prefersReducedMotion, resetAutoplay]);

  useEffect(() => {
    const handleVisibility = () => setIsDocumentVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  function handleDragEnd(_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const threshold = 110;
    if (info.offset.x < -threshold) changeSlide(activeIndex + 1, 1);
    else if (info.offset.x > threshold) changeSlide(activeIndex - 1, -1);
    dragX.set(0);
    resetAutoplay();
  }

  if (!activeSlide) return null;
  const nextSlide = foodHeroSlides[wrapIndex(activeIndex + 1)] ?? activeSlide;
  const previousSlide = foodHeroSlides[wrapIndex(activeIndex - 1)] ?? activeSlide;

  return (
    <section
      aria-label="Popular food carousel"
      className={`food-hero-carousel food-hero-carousel--enhanced ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <section className="food-hero-carousel__track" aria-label="Food carousel">
        <div className="food-hero-carousel__stack" aria-live="polite">
          <motion.div
            aria-hidden="true"
            className="food-hero-carousel__back-card food-hero-carousel__back-card--far"
            style={{
              x: prefersReducedMotion ? undefined : springDragX,
              opacity: prefersReducedMotion ? undefined : springDragOpacity,
            }}
          >
            <div className="food-hero-carousel__image">
              <RemoteImage alt="" fill loading="eager" sizes="22vw" src={previousSlide.image} />
            </div>
          </motion.div>
          <motion.div
            aria-hidden="true"
            className="food-hero-carousel__back-card food-hero-carousel__back-card--near"
            style={{
              x: prefersReducedMotion ? undefined : springDragX,
              opacity: prefersReducedMotion ? undefined : springDragOpacity,
            }}
          >
            <div className="food-hero-carousel__image">
              <RemoteImage alt="" fill loading="eager" sizes="30vw" src={nextSlide.image} />
            </div>
          </motion.div>

          <AnimatePresence custom={direction} initial={false} mode="popLayout">
            <motion.article
              animate="center"
              className="food-hero-carousel__card"
              custom={direction}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.65}
              dragMomentum={false}
              exit="exit"
              initial="enter"
              key={activeSlide.id}
              onDragEnd={handleDragEnd}
              style={{
                transform: prefersReducedMotion ? undefined : springDragX,
                scale: prefersReducedMotion ? undefined : springDragScale,
                rotate: prefersReducedMotion ? undefined : springDragRotate,
                filter: prefersReducedMotion ? undefined : dragBrightness,
              }}
              variants={{
                enter: (dir: number) => ({
                  opacity: 0,
                  rotate: dir > 0 ? 4 : -4,
                  scale: 0.92,
                  x: dir > 0 ? 200 : -200,
                }),
                center: { opacity: 1, rotate: 0, scale: 1, x: 0 },
                exit: (dir: number) => ({
                  opacity: 0,
                  rotate: dir > 0 ? -4 : 4,
                  scale: 0.92,
                  x: dir > 0 ? -200 : 200,
                }),
              }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { damping: 28, stiffness: 280, type: "spring" }
              }
            >
              <div className="food-hero-carousel__image">
                <RemoteImage
                  alt={`${activeSlide.category}: ${activeSlide.title} from ${activeSlide.restaurant}`}
                  fill
                  loading="eager"
                  priority={activeIndex === 0}
                  sizes="(max-width: 760px) 86vw, (max-width: 1100px) 48vw, 42vw"
                  src={activeSlide.image}
                />
              </div>
              <div className="food-hero-carousel__scrim" />
              <div className="food-hero-carousel__content">
                <span className="food-hero-carousel__category">{activeSlide.category}</span>
                <h2 className="food-hero-carousel__name">{activeSlide.title}</h2>
                <p className="food-hero-carousel__subtitle">{activeSlide.subtitle}</p>
                <div className="food-hero-carousel__meta">
                  <div className="food-hero-carousel__restaurant">
                    <strong>{activeSlide.restaurant}</strong>
                  </div>
                  <div className="food-hero-carousel__details">
                    <span className="food-hero-carousel__eta">{activeSlide.eta}</span>
                    <span className="food-hero-carousel__rating">
                      <StarIcon width="14" height="14" />
                      {activeSlide.rating}
                    </span>
                  </div>
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>
      </section>

      <div className="food-hero-carousel__controls">
        <button
          aria-label="Previous food slide"
          className="food-hero-carousel__nav-btn food-hero-carousel__nav-btn--prev"
          onClick={() => {
            changeSlide(activeIndex - 1, -1);
            resetAutoplay();
          }}
          type="button"
        >
          <ArrowLeftIcon width="20" height="20" />
        </button>

        <fieldset aria-label="Food carousel pagination" className="food-hero-carousel__pagination">
          {foodHeroSlides.map((slide, index) => (
            <button
              aria-label={`Show ${slide.category}`}
              aria-current={index === activeIndex ? "true" : undefined}
              className={index === activeIndex ? "is-active" : undefined}
              key={slide.id}
              onClick={() => {
                changeSlide(index, index > activeIndex ? 1 : -1);
                resetAutoplay();
              }}
              type="button"
            />
          ))}
        </fieldset>

        <button
          aria-label="Next food slide"
          className="food-hero-carousel__nav-btn food-hero-carousel__nav-btn--next"
          onClick={() => {
            changeSlide(activeIndex + 1, 1);
            resetAutoplay();
          }}
          type="button"
        >
          <ArrowRightIcon width="20" height="20" />
        </button>
      </div>
    </section>
  );
}
