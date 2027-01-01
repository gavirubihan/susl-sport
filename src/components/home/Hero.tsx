"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "../icons/Icon";
import { heroSlides } from "../../data/heroSlides";

export type HeroProps = {
  activeStudentsCount?: number;
  totalSportsCount?: number;
};

export default function Hero({ activeStudentsCount = 0, totalSportsCount = 0 }: HeroProps = {}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [slideshowPaused, setSlideshowPaused] = useState(false);

  useEffect(() => {
    if (slideshowPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroSlides.length);
    }, 6000);

    return () => window.clearInterval(interval);
  }, [slideshowPaused]);

  const changeSlide = (direction: number) => {
    setActiveSlide((current) => (current + direction + heroSlides.length) % heroSlides.length);
  };

  return (
    <section
      className="relative isolate overflow-hidden border-b border-slate-200/80 bg-[#101418] text-white dark:border-slate-800"
      onFocus={() => setSlideshowPaused(true)}
      onBlur={() => setSlideshowPaused(false)}
      onMouseEnter={() => setSlideshowPaused(true)}
      onMouseLeave={() => setSlideshowPaused(false)}
    >
      {/* Background Slides */}
      <div className="absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        {heroSlides.map((slide, index) => (
          <img
            alt=""
            key={slide.image}
            src={slide.image}
            className={`absolute inset-0 h-full w-full object-cover object-[center_44%] transition-all duration-900 ease-out ${index === activeSlide
                ? "scale-100 opacity-100"
                : "scale-105 opacity-0 pointer-events-none"
              }`}
          />
        ))}
      </div>

      {/* Dual Gradient Tint Overlay */}
      <div className="absolute inset-0 -z-10 bg-slate-950/70" />
      <div className="absolute inset-0 -z-10 bg-primary-950/20 mix-blend-multiply" />

      {/* Content Grid */}
      <div className="mx-auto grid min-h-160 w-[min(1200px,calc(100%-48px))] items-center gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Copy Section */}
        <div className="flex flex-col">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.2)]" />
            Your campus. Your sport.
          </span>

          <h1 className="my-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl leading-[1.05]">
            Discover.<br />Register. <span className="text-primary-300">Play.</span>
          </h1>

          <p className="max-w-lg text-base text-slate-200 sm:text-lg leading-relaxed">
            One place to explore university sports, join a team, and never miss the next big event
            on campus.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary-700 px-5 text-sm font-semibold text-white shadow-lg shadow-primary-950/40 transition-all hover:-translate-y-px hover:bg-primary-800"
              href="/sports"
            >
              Browse Sports
              <Icon name="arrow" size={18} />
            </Link>
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:-translate-y-px hover:border-white/60 hover:bg-white/20"
              href="#about"
            >
              Learn More
              <Icon name="chevron" size={18} className="rotate-90" />
            </Link>
          </div>

          <div className="mt-9 flex items-center gap-3">
            <div className="flex -space-x-2 overflow-hidden" aria-hidden="true">
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-[10px] font-bold text-white">
                SA
              </span>
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-[10px] font-bold text-white">
                RJ
              </span>
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-[10px] font-bold text-white">
                NK
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {activeStudentsCount > 0 ? (
                <>
                  <strong className="font-semibold text-white">
                    {activeStudentsCount.toLocaleString()} student
                    {activeStudentsCount === 1 ? "" : "s"}
                  </strong>{" "}
                  across {totalSportsCount} campus sport{totalSportsCount === 1 ? "" : "s"}
                </>
              ) : (
                <>
                  Explore{" "}
                  <strong className="font-semibold text-white">
                    {totalSportsCount > 0 ? `${totalSportsCount} campus sports` : "university sports"}
                  </strong>{" "}
                  at SUSL
                </>
              )}
            </p>
          </div>
        </div>

        {/* Slideshow Card */}
        <div
          className="relative flex min-h-95 flex-col justify-between rounded-2xl border border-white/20 bg-slate-900/50 p-7 shadow-2xl backdrop-blur-md"
          aria-live="polite"
        >
          <div className="flex items-center gap-2.5 self-end text-xs font-semibold tracking-wider text-white">
            <span>0{activeSlide + 1}</span>
            <i className="h-px w-10 bg-white/40" />
            <span>0{heroSlides.length}</span>
          </div>

          <div className="my-auto py-6">
            <span className="text-xs font-bold uppercase tracking-wider text-primary-300">
              Campus sport
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {heroSlides[activeSlide].title}
            </h2>
            <p className="mt-2 text-sm text-slate-200">
              {heroSlides[activeSlide].caption}
            </p>
          </div>

          <div className="flex items-end justify-between gap-4 border-t border-white/20 pt-5 text-[11px] text-slate-300">
            <span>Photo by {heroSlides[activeSlide].credit} on Unsplash</span>
            <div className="flex gap-2">
              <button
                aria-label="Previous slide"
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20"
                onClick={() => changeSlide(-1)}
                type="button"
              >
                <span className="rotate-180">
                  <Icon name="chevron" size={18} />
                </span>
              </button>
              <button
                aria-label="Next slide"
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20"
                onClick={() => changeSlide(1)}
                type="button"
              >
                <Icon name="chevron" size={18} />
              </button>
            </div>
          </div>

          {/* Slide Indicator Bars */}
          <div className="absolute -bottom-7 left-0 flex gap-2" aria-label="Choose a slide">
            {heroSlides.map((slide, index) => (
              <button
                aria-label={`Show ${slide.title} slide`}
                className={`h-1 cursor-pointer rounded-full transition-all duration-200 ${index === activeSlide ? "w-10 bg-white" : "w-5 bg-white/40 hover:bg-white/60"
                  }`}
                key={slide.title}
                onClick={() => setActiveSlide(index)}
                type="button"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export { Hero };
