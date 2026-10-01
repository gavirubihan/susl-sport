import Link from "next/link";
import Icon from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
import Brand from "@/components/layout/Brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-900">
      <div className="mb-8">
        <Brand />
      </div>
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-850">
        <span className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
          <Icon name="search" size={32} />
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          404 - Page Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          The sports page, team, or resource you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/">
            <Button variant="primary" className="w-full sm:w-auto">
              Return Home
            </Button>
          </Link>
          <Link href="/sports">
            <Button variant="ghost" className="w-full sm:w-auto">
              Browse Sports
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
