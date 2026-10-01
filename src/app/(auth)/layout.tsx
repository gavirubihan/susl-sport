import AuthBrandPanel from "@/components/layout/AuthBrandPanel";
import Brand from "@/components/layout/Brand";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-white transition-colors dark:bg-slate-900">
      <AuthBrandPanel />

      <main className="flex min-h-screen w-full flex-1 flex-col items-center justify-center p-6 sm:p-10 lg:w-1/2">
        <div className="w-full max-w-lg">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
