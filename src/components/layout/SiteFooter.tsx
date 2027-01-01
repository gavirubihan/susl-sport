import Link from "next/link";
import Brand from "./Brand";
import Icon from "../icons/Icon";

export default function SiteFooter() {
  return (
    <footer
      id="footer"
      className="border-t border-slate-200/80 bg-white pt-14 text-slate-600 transition-colors dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-300"
    >
      <div className="page-container grid grid-cols-1 gap-x-8 gap-y-9 pb-12 xs:grid-cols-2 lg:grid-cols-[2fr_repeat(3,1fr)] lg:gap-12">
        <div className="flex flex-col gap-3 xs:col-span-2 lg:col-span-1">
          <Brand />
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Department of Physical Education
            <br />
            Sabaragamuwa University of Sri Lanka
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            Portal
          </h3>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/sports">
            Browse sports
          </Link>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/#events">
            Upcoming events
          </Link>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/login">
            Student login
          </Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            University
          </h3>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/#about">
            About us
          </Link>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/sports">
            Sports directory
          </Link>
          <Link className="text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/register">
            Register as student
          </Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
            Contact
          </h3>
          <a
            href="mailto:sports@sab.ac.lk"
            className="flex items-center gap-2 text-sm transition-colors hover:text-primary-700 dark:hover:text-primary-400"
          >
            <Icon name="mail" size={16} />
            <span>sports@sab.ac.lk</span>
          </a>
          <p className="flex items-center gap-2 text-sm">
            <Icon name="location" size={16} />
            <span>Belihuloya, Sri Lanka</span>
          </p>
        </div>
      </div>

      <div className="page-container flex flex-col items-center justify-between gap-2 border-t border-slate-200 py-5 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
        <span>© {new Date().getFullYear()} Sabaragamuwa University of Sri Lanka</span>
        <span>Built for the university sporting community</span>
      </div>
    </footer>
  );
}

export { SiteFooter };
