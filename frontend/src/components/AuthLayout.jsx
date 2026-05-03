import { Link } from "react-router-dom";

const valuePills = ["Live error tracking", "AI-assisted fixes", "Downloadable PDF reports"];

const productHighlights = [
  {
    label: "Live diagnostics",
    text: "Spot syntax issues and failed logic quickly while users type in the editor.",
  },
  {
    label: "Smart generate button",
    text: "Use your AI flow to propose cleaner, corrected code on demand.",
  },
  {
    label: "PDF-ready reports",
    text: "Package code snapshots, detected problems, and generated improvements into one export.",
  },
];

const trustStats = [
  { value: "99.2%", label: "session stability target" },
  { value: "<120ms", label: "diagnostic feedback goal" },
  { value: "24/7", label: "AI pair-programming feel" },
];

export default function AuthLayout({
  activeRoute,
  eyebrow,
  title,
  description,
  children,
  footerPrompt,
  footerLinkLabel,
  footerLinkTo,
}) {
  return (
    <>
    <main className="relative isolate min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-10%] top-[-8%] h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute bottom-[-10%] right-[-6%] h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl sm:h-[28rem] sm:w-[28rem]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_28%),linear-gradient(135deg,rgba(8,15,31,0.98),rgba(6,18,31,0.9))]" />
        <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.06)_1px,transparent_1px)] [background-size:120px_120px]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-7xl items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/8 p-6 shadow-[0_30px_80px_rgba(8,15,31,0.45)] backdrop-blur-xl sm:p-8 lg:p-10">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/60 to-transparent" />

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="AI Code Editor Plus" className="h-12 w-12 rounded-2xl shadow-lg shadow-cyan-900/30" />
                <div>
                  <p className="font-['Space_Grotesk'] text-lg font-bold tracking-tight text-white">AI Coder Editor</p>
                  <p className="text-sm text-slate-300">Code faster with live diagnostics and guided fixes</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-100">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                Preview Mode
              </div>
            </div>

            <div className="mt-10 space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-semibold uppercase tracking-[0.32em] text-cyan-200">Modern coding workspace</p>
                <h1 className="max-w-2xl font-['Space_Grotesk'] text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
                  Build, debug, and polish code in one AI-native editor.
                </h1>
                <p className="max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                  Start with a sleek auth experience now, then we can layer in the editor, live error engine,
                  generate actions, and PDF reporting flow next.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {valuePills.map((pill) => (
                  <span
                    key={pill}
                    className="rounded-full border border-white/12 bg-white/7 px-4 py-2 text-sm font-medium text-slate-100"
                  >
                    {pill}
                  </span>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {trustStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-3xl border border-white/10 bg-slate-950/45 px-5 py-4 shadow-inner shadow-cyan-950/20"
                  >
                    <p className="font-['Space_Grotesk'] text-3xl font-bold text-white">{stat.value}</p>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 xl:grid-cols-3">
                {productHighlights.map((item) => (
                  <article
                    key={item.label}
                    className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5 transition duration-300 hover:-translate-y-1 hover:bg-white/9"
                  >
                    <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950/60 ring-1 ring-white/10">
                      <span className="h-2.5 w-2.5 rounded-full bg-cyan-300" />
                    </div>
                    <h2 className="font-['Space_Grotesk'] text-lg font-semibold text-white">{item.label}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{item.text}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/80 p-5 shadow-[0_30px_80px_rgba(2,6,23,0.5)] backdrop-blur-xl sm:p-6 lg:p-7">
            <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />

            <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-2">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  className={`rounded-2xl px-4 py-3 text-center text-sm font-semibold transition ${
                    activeRoute === "login"
                      ? "bg-white text-slate-950 shadow-lg shadow-white/15"
                      : "text-slate-300 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className={`rounded-2xl px-4 py-3 text-center text-sm font-semibold transition ${
                    activeRoute === "signup"
                      ? "bg-white text-slate-950 shadow-lg shadow-white/15"
                      : "text-slate-300 hover:bg-white/6 hover:text-white"
                  }`}
                >
                  Sign up
                </Link>
              </div>
            </div>

            <div className="mt-8 rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.86),rgba(2,6,23,0.96))] p-6 sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-cyan-200">{eyebrow}</p>
              <h2 className="mt-4 font-['Space_Grotesk'] text-3xl font-bold leading-tight text-white sm:text-[2.2rem]">
                {title}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">{description}</p>

              {children}

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-300">
                <span className="font-semibold text-white">{footerPrompt}</span>{" "}
                <Link to={footerLinkTo} className="font-semibold text-cyan-200 transition hover:text-cyan-100">
                  {footerLinkLabel}
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>

    {/* Floating AI Logo (Step 1) */}
    <div className="fixed bottom-8 right-8 z-[9999] flex h-16 w-16 items-center justify-center rounded-[2rem] bg-slate-950 p-0.5 shadow-[0_20px_50px_rgba(34,211,238,0.3)] border border-cyan-400/30 backdrop-blur-xl">
      <div className="flex h-full w-full items-center justify-center rounded-[1.95rem] overflow-hidden">
        <img src="/logo.png" alt="AI Logo" className="h-10 w-10 object-contain" />
      </div>
    </div>
    </>
  );
}
