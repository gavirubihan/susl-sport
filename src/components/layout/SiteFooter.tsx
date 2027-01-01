import Link from "next/link";
import Brand from "./Brand";
import Icon from "../icons/Icon";

export default function SiteFooter() {
  return (
    <footer
      id="footer"
      className="border-t border-slate-200/80 bg-white pt-7 text-slate-600 transition-colors sm:pt-10 lg:pt-14 dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-300"
    >
      <div className="page-container grid grid-cols-2 gap-x-6 gap-y-6 pb-6 sm:gap-x-8 sm:gap-y-8 sm:pb-10 lg:grid-cols-[2fr_repeat(3,1fr)] lg:gap-12 lg:pb-12">
        <div className="col-span-2 flex flex-col gap-1.5 lg:col-span-1 lg:gap-3">
          <Brand />
          <p className="text-xs leading-relaxed text-slate-600 lg:text-sm dark:text-slate-400">
            Department of Physical Education
            <br />
            Sabaragamuwa University of Sri Lanka
          </p>
        </div>

        <div className="flex flex-col gap-1.5 lg:gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            Portal
          </h3>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/sports">
            Browse sports
          </Link>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/#events">
            Upcoming events
          </Link>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/login">
            Student login
          </Link>
        </div>

        <div className="flex flex-col gap-1.5 lg:gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            University
          </h3>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/#about">
            About us
          </Link>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/sports">
            Sports directory
          </Link>
          <Link className="py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400" href="/register">
            Register as student
          </Link>
        </div>

        <div className="col-span-2 flex flex-col gap-2 lg:col-span-1 lg:gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            Contact
          </h3>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 lg:flex-col lg:items-start lg:gap-2.5">
            <a
              href="mailto:sports@sab.ac.lk"
              className="flex items-center gap-2 py-0.5 text-xs transition-colors hover:text-primary-700 lg:py-0 lg:text-sm dark:hover:text-primary-400"
            >
              <Icon name="mail" size={16} />
              <span>sports@sab.ac.lk</span>
            </a>
            <p className="flex items-center gap-2 py-0.5 text-xs lg:py-0 lg:text-sm">
              <Icon name="location" size={16} />
              <span>Belihuloya, Sri Lanka</span>
            </p>
          </div>
        </div>
      </div>

      <div className="page-container flex flex-col items-center justify-between gap-1 border-t border-slate-200 py-3.5 text-center text-[11px] text-slate-500 sm:flex-row lg:gap-2 lg:py-5 lg:text-xs dark:border-slate-800 dark:text-slate-400">
        <span>© {new Date().getFullYear()} Sabaragamuwa University of Sri Lanka</span>
        <span className="hidden sm:inline">Built for the university sporting community</span>
      </div>
    </footer>
  );
}

export { SiteFooter };
