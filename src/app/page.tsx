import Link from "next/link";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import Hero from "@/components/home/Hero";
import SectionHeading from "@/components/home/SectionHeading";
import Icon, { type IconName } from "@/components/icons/Icon";
import { sports } from "@/data/sports";
import { events } from "@/data/events";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Hero />

        {/* Featured Sports */}
        <section className="py-20 lg:py-24" id="sports">
          <div className="mx-auto w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="Find your sport"
                title="Featured sports"
                copy="Find your game, meet your team, and become part of our sporting community."
              />
              <Link
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 transition-colors hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300"
                href="/sports"
              >
                <span>View all sports</span>
                <Icon name="arrow" size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {sports.map((sport, index) => (
                <article
                  className="group relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  key={sport.name}
                >
                  <div className="absolute right-5 top-5 text-xs font-medium text-slate-300 dark:text-slate-600">
                    0{index + 1}
                  </div>
                  <div>
                    <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-100 dark:bg-primary-950/60 dark:text-primary-300">
                      <Icon name={sport.icon} size={28} />
                    </span>
                    <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">
                      {sport.name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Icon name="people" size={15} />
                      <span>{sport.members}</span>
                    </p>
                  </div>
                  <Link
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 transition-colors group-hover:text-primary-800 dark:text-primary-400"
                    href={`/sports/${sport.name.toLowerCase()}`}
                  >
                    <span>View sport</span>
                    <Icon name="arrow" size={15} />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Upcoming Events */}
        <section
          className="border-t border-slate-200/80 bg-slate-50/50 py-20 lg:py-24 dark:border-slate-800/80 dark:bg-slate-900/30"
          id="events"
        >
          <div className="mx-auto w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="On the calendar"
                title="Upcoming events"
                copy="Mark your calendar and show up for the moments that bring our campus together."
              />
              <Link
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-700 transition-colors hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300"
                href="#events"
              >
                <span>Full calendar</span>
                <Icon name="calendar" size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <article
                  className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900"
                  key={event.title}
                >
                  <div className="flex min-w-14 flex-col items-center justify-center rounded-lg border border-slate-200/70 bg-slate-50 py-2 text-center dark:border-slate-700 dark:bg-slate-800">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                      {event.month}
                    </span>
                    <strong className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                      {event.day}
                    </strong>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      {event.sport}
                    </span>
                    <h3 className="text-sm font-medium leading-snug text-slate-900 dark:text-slate-100">
                      {event.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Icon name="location" size={15} />
                      <span>{event.location}</span>
                    </p>
                  </div>

                  <button
                    aria-label={`View ${event.title}`}
                    className="ml-auto grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300"
                    type="button"
                  >
                    <Icon name="arrow" size={17} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Stats Band */}
        <section
          className="border-y border-rose-100/90 bg-[#fdf8f8] py-12 dark:border-slate-800 dark:bg-slate-900/60"
          id="about"
        >
          <div className="mx-auto grid w-[min(1200px,calc(100%-48px))] grid-cols-2 divide-y divide-rose-100/80 sm:divide-y-0 lg:grid-cols-4 lg:divide-x lg:divide-rose-200/70 max-[720px]:w-[min(100%-32px,1200px)] max-[520px]:grid-cols-1 dark:divide-slate-800">
            {[
              ["16", "Total sports", "trophy"],
              ["1,280+", "Active students", "people"],
              ["24", "Upcoming events", "calendar"],
              ["42", "University teams", "shield"],
            ].map(([value, label, icon], index) => (
              <div
                className={`flex items-center gap-4 py-3 lg:py-0 ${
                  index === 0 ? "lg:pr-6" : index === 3 ? "lg:pl-8" : "lg:px-8"
                }`}
                key={label}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100/60 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300">
                  <Icon name={icon as IconName} size={22} />
                </span>
                <div>
                  <strong className="block text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    {value}
                  </strong>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <section className="bg-primary-800 py-16 text-white lg:py-20 dark:bg-primary-950">
          <div className="mx-auto flex w-[min(1200px,calc(100%-48px))] items-center justify-between gap-8 max-[720px]:w-[min(100%-32px,1200px)] max-[720px]:flex-col max-[720px]:items-start">
            <div className="max-w-xl">
              <span className="text-xs font-medium uppercase tracking-widest text-primary-200">
                Ready to get moving?
              </span>
              <h2 className="mt-2 text-3xl font-normal tracking-tight sm:text-4xl">
                Your next team is waiting.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-primary-100/90">
                Create your student profile and register for a sport in just a few minutes.
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-medium text-primary-900 shadow-sm transition-transform hover:-translate-y-px hover:bg-slate-100"
              href="/sports"
            >
              <span>Join the community</span>
              <Icon name="arrow" size={18} />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}