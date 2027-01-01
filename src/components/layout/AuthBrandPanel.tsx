import Brand from "./Brand";

export default function AuthBrandPanel() {
  return (
    <aside className="sticky top-0 hidden h-screen flex-col justify-between overflow-hidden bg-primary-700 p-12 text-white lg:flex lg:w-1/2">
      <div className="pointer-events-none absolute inset-0 opacity-15" aria-hidden="true">
        {Array.from({ length: 12 }).map((_, index) => (
          <i
            key={index}
            className="absolute h-36 w-36 rotate-45 border border-white"
            style={{
              top: `${(index % 4) * 28 - 10}%`,
              left: `${Math.floor(index / 4) * 35 - 5}%`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 self-start">
        <Brand light />
      </div>

      <div className="relative z-10 my-auto flex flex-col gap-3 py-12">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary-200">
          University Sports Portal
        </span>
        <p className="text-4xl font-extrabold tracking-tight leading-tight text-white xl:text-5xl">
          Where the university<br />comes to play.
        </p>
        <p className="max-w-md text-sm text-primary-100/90 leading-relaxed">
          Discover your sport, join a team, and represent Sabaragamuwa with pride.
        </p>
      </div>

      <span className="relative z-10 text-xs text-primary-200/80">
        Department of Physical Education · SUSL
      </span>
    </aside>
  );
}

export { AuthBrandPanel };
