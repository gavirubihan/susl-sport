"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "../icons/Icon";
import AppImage from "../ui/AppImage";
import { heroSlides } from "../../data/heroSlides";

export type HeroProps = {
  activeStudentsCount?: number;
  totalSportsCount?: number;
  statsSummary?: ReactNode;
};

export default function Hero({
  activeStudentsCount = 0,
  totalSportsCount = 0,
  statsSummary,
}: HeroProps = {}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  const isPaused = hoverPaused || userPaused;

  useEffect(() => {
    if (isPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroSlides.length);
    }, 6000);

    return () => window.clearInterval(interval);
  }, [isPaused]);

  const changeSlide = (direction: number) => {
    setActiveSlide((current) => (current + direction + heroSlides.length) % heroSlides.length);
  };

  return (
    <section
      className="relative isolate overflow-hidden border-b border-slate-200/80 bg-slate-950 text-white dark:border-slate-800"
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
    >
      {/* Background Slides */}
      <div className="absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        {heroSlides.map((slide, index) => (
          <AppImage
            alt=""
            key={slide.image}
            src={slide.image}
            fill
            sizes="100vw"
            priority={index === 0}
            className={`object-cover object-[center_44%] transition-opacity duration-700 ease-out ${
              index === activeSlide ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          />
        ))}
      </div>

      {/* Dual Gradient Tint Overlay */}
      <div className="absolute inset-0 -z-10 bg-slate-950/70" />
      <div className="absolute inset-0 -z-10 bg-primary-950/20 mix-blend-multiply" />

      {/* Content Grid */}
      <div className="page-container grid min-h-[min(38rem,calc(100svh-72px))] items-center gap-8 py-10 md:gap-12 md:py-16 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Copy Section */}
        <div className="flex flex-col">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.2)]" />
            Your university. Your sport.
          </span>

          <h1 className="my-4 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:my-5 sm:text-5xl md:text-6xl lg:text-7xl">
            Discover.
            <br />
            Register. <span className="text-primary-300">Play.</span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-slate-200 sm:text-lg">
            One place to explore university sports, join a team, and never miss the next big event.
          </p>

          <div className="mt-7 flex flex-wrap gap-3 sm:mt-8">
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary-700 px-5 text-sm font-semibold text-white shadow-lg shadow-primary-950/40 transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
              href="/sports"
            >
              Browse Sports
              <Icon name="arrow" size={18} />
            </Link>
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:border-white/60 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              href="#about"
            >
              Learn More
              <Icon name="chevron" size={18} className="rotate-90" />
            </Link>
          </div>

          <div className="mt-8 flex items-center gap-3 sm:mt-9">
            <div className="flex -space-x-2 overflow-hidden" aria-hidden="true">
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-xs font-bold text-white">
                SA
              </span>
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-xs font-bold text-white">
                RJ
              </span>
              <span className="inline-grid h-8 w-8 place-items-center rounded-full border-2 border-white/30 bg-primary-800 text-xs font-bold text-white">
                NK
              </span>
            </div>
            <p className="text-xs text-slate-200">
              {statsSummary !== undefined ? (
                statsSummary
              ) : activeStudentsCount > 0 ? (
                <>
                  <strong className="font-semibold text-white">
                    {activeStudentsCount.toLocaleString()} student
                    {activeStudentsCount === 1 ? "" : "s"}
                  </strong>{" "}
                  across {totalSportsCount} university sport{totalSportsCount === 1 ? "" : "s"}
                </>
              ) : (
                <>
                  Explore{" "}
                  <strong className="font-semibold text-white">
                    {totalSportsCount > 0
                      ? `${totalSportsCount} university sports`
                      : "university sports"}
                  </strong>{" "}
                  at SUSL
                </>
              )}
            </p>
          </div>
        </div>

        {/* Slideshow Card */}
        <div
          className="relative flex min-h-0 flex-col justify-between rounded-2xl border border-white/20 bg-slate-900/55 p-5 shadow-2xl backdrop-blur-md md:min-h-88 md:p-7"
          aria-live={userPaused ? "polite" : "off"}
        >
          <div className="flex items-center gap-2.5 self-end text-xs font-semibold tracking-wider text-white">
            <span>0{activeSlide + 1}</span>
            <i className="h-px w-10 bg-white/40" aria-hidden="true" />
            <span>0{heroSlides.length}</span>
          </div>

          <div className="my-4 md:my-auto md:py-6">
            <span className="text-xs font-bold uppercase tracking-wider text-primary-300">
              University sport
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl md:mt-2 md:text-4xl">
              {heroSlides[activeSlide].title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-200 md:mt-2">
              {heroSlides[activeSlide].caption}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4 text-xs text-slate-200 md:pt-5">
            <span className="truncate">Photo by {heroSlides[activeSlide].credit}</span>
            <div className="flex items-center gap-2">
              <button
                aria-label={userPaused ? "Resume slideshow" : "Pause slideshow"}
                aria-pressed={userPaused}
                className="grid size-10 cursor-pointer place-items-center rounded-lg border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 pointer-coarse:size-11"
                onClick={() => setUserPaused((prev) => !prev)}
                type="button"
              >
                <Icon name={userPaused ? "play" : "pause"} size={15} />
              </button>
              <button
                aria-label="Previous slide"
                className="grid size-10 cursor-pointer place-items-center rounded-lg border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 pointer-coarse:size-11"
                onClick={() => changeSlide(-1)}
                type="button"
              >
                <Icon name="chevron" size={18} className="rotate-180" />
              </button>
              <button
                aria-label="Next slide"
                className="grid size-10 cursor-pointer place-items-center rounded-lg border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 pointer-coarse:size-11"
                onClick={() => changeSlide(1)}
                type="button"
              >
                <Icon name="chevron" size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export { Hero };
