import Link from "next/link";
import Brand from "./Brand";
import Icon from "../icons/Icon";

export default function SiteFooter() {
  return (
    <footer id="footer" className="border-t border-slate-200/80 bg-white pt-14 text-slate-600 transition-colors dark:border-slate-800/80 dark:bg-slate-900/60 dark:text-slate-400">
      <div className="mx-auto grid w-[min(1200px,calc(100%-48px))] grid-cols-[2fr_repeat(3,1fr)] gap-12 pb-12 max-[960px]:grid-cols-[2fr_1fr_1fr] max-[720px]:w-[min(100%-32px,1200px)] max-[720px]:grid-cols-2 max-[720px]:gap-x-6 max-[720px]:gap-y-9 max-[520px]:grid-cols-1">
        <div className="flex flex-col gap-3">
          <Brand />
          <p className="text-xs text-slate-500 leading-relaxed dark:text-slate-400">
            Department of Physical Education<br />
            Sabaragamuwa University of Sri Lanka
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">Portal</h3>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/sports">
            Browse sports
          </Link>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/#events">
            Upcoming events
          </Link>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/login">
            Student login
          </Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">University</h3>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/#about">
            About us
          </Link>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/sports">
            Sports directory
          </Link>
          <Link className="text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/register">
            Register as student
          </Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">Contact</h3>
          <a
            href="mailto:sports@sab.ac.lk"
            className="flex items-center gap-2 text-xs transition-colors hover:text-primary-700 dark:hover:text-primary-400"
          >
            <Icon name="mail" size={16} />
            <span>sports@sab.ac.lk</span>
          </a>
          <p className="flex items-center gap-2 text-xs">
            <Icon name="location" size={16} />
            <span>Belihuloya, Sri Lanka</span>
          </p>
        </div>
      </div>

      <div className="mx-auto flex w-[min(1200px,calc(100%-48px))] items-center justify-between border-t border-slate-200 py-5 text-[11px] text-slate-400 dark:border-slate-800 max-[720px]:w-[min(100%-32px,1200px)] max-[520px]:flex-col max-[520px]:gap-2">
        <span>© {new Date().getFullYear()} Sabaragamuwa University of Sri Lanka</span>
        <span>Built for the university sporting community</span>
      </div>
    </footer>
  );
}

export { SiteFooter };
