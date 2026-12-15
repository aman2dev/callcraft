/**
 * Self-contained HTML + Tailwind CDN templates used in mock mode and as clean
 * starting references for Solo Mode's live <iframe> preview.
 */

export function buildMockWelcomeHtml(projectName: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <title>${escapeHtml(projectName)}</title>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 antialiased">
  <header class="border-b border-white/10 bg-slate-950/80 backdrop-blur">
    <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
      <div class="flex items-center gap-2.5 font-semibold tracking-tight">
        <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-sm font-bold text-white">C</span>
        <span>${escapeHtml(projectName)}</span>
      </div>
      <nav class="hidden gap-6 text-sm text-slate-400 md:flex">
        <a href="#" class="hover:text-white">Features</a>
        <a href="#" class="hover:text-white">Showcase</a>
        <a href="#" class="hover:text-white">Pricing</a>
      </nav>
      <button class="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500">Get Started</button>
    </div>
  </header>

  <main class="mx-auto max-w-6xl px-6 py-16">
    <div class="mx-auto max-w-2xl text-center">
      <span class="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
        Initial Concept · Tell the AI what you want to build
      </span>
      <h1 class="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl">
        Shape ${escapeHtml(projectName)} live by voice
      </h1>
      <p class="mt-4 text-base leading-relaxed text-slate-400">
        Say something like "Build a luxury watch e-commerce store" or "Create a SaaS analytics dashboard with KPI cards and revenue chart."
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <button class="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-slate-200">Primary Action</button>
        <button class="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5">Secondary Action</button>
      </div>
    </div>

    <div class="mt-16 grid gap-4 sm:grid-cols-3">
      <div class="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p class="text-xs font-semibold uppercase tracking-wider text-violet-400">01 · Brand &amp; Tone</p>
        <h3 class="mt-2 text-base font-semibold text-white">Visual Direction</h3>
        <p class="mt-1.5 text-sm text-slate-400">Ask for dark, minimal, editorial, playful, or high-contrast enterprise styles.</p>
      </div>
      <div class="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p class="text-xs font-semibold uppercase tracking-wider text-cyan-400">02 · Layout</p>
        <h3 class="mt-2 text-base font-semibold text-white">Sections &amp; Flows</h3>
        <p class="mt-1.5 text-sm text-slate-400">Add product grids, sidebars, pricing tiers, tables, or booking forms.</p>
      </div>
      <div class="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p class="text-xs font-semibold uppercase tracking-wider text-emerald-400">03 · Instant Edits</p>
        <h3 class="mt-2 text-base font-semibold text-white">Change Anything</h3>
        <p class="mt-1.5 text-sm text-slate-400">Swap colors, rewrite headlines, or completely pivot the layout anytime.</p>
      </div>
    </div>
  </main>
</body>
</html>`;
}

export function buildMockEcommerceHtml(
  projectName: string,
  dark = true,
): string {
  const bg = dark ? "bg-zinc-950 text-zinc-100" : "bg-stone-50 text-stone-900";
  const card = dark
    ? "border-zinc-800 bg-zinc-900/70"
    : "border-stone-200 bg-white shadow-sm";
  const muted = dark ? "text-zinc-400" : "text-stone-600";
  const border = dark ? "border-zinc-800" : "border-stone-200";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <title>${escapeHtml(projectName)} — Storefront</title>
</head>
<body class="min-h-screen ${bg} antialiased">
  <div class="bg-emerald-600 px-4 py-2 text-center text-xs font-medium text-white">
    Free express shipping on orders over $150 · New Season Drop Live
  </div>

  <header class="sticky top-0 z-10 border-b ${border} backdrop-blur-md ${dark ? "bg-zinc-950/85" : "bg-stone-50/90"}">
    <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
      <div class="text-lg font-bold tracking-tight">${escapeHtml(projectName)}</div>
      <nav class="hidden gap-7 text-sm ${muted} md:flex">
        <a href="#" class="font-medium ${dark ? "text-white" : "text-stone-950"}">New Arrivals</a>
        <a href="#">Best Sellers</a>
        <a href="#">Collections</a>
        <a href="#">About</a>
      </nav>
      <div class="flex items-center gap-3">
        <button class="rounded-full border ${border} px-3.5 py-1.5 text-xs font-medium">Search</button>
        <button class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">
          Cart (2)
        </button>
      </div>
    </div>
  </header>

  <section class="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-2">
    <div>
      <span class="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-400">
        Limited Collection
      </span>
      <h1 class="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
        Crafted essentials designed for everyday motion.
      </h1>
      <p class="mt-4 max-w-lg text-base leading-relaxed ${muted}">
        Discover small-batch pieces built with durable materials, clean silhouettes, and effortless comfort.
      </p>
      <div class="mt-7 flex flex-wrap gap-3">
        <button class="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400">
          Shop Featured Drop
        </button>
        <button class="rounded-xl border ${border} px-6 py-3 text-sm font-medium hover:opacity-80">
          Explore Lookbook
        </button>
      </div>
      <div class="mt-8 flex gap-8 border-t ${border} pt-6 text-xs ${muted}">
        <div><strong class="block text-base ${dark ? "text-white" : "text-stone-900"}">4.9 ★</strong>2,400+ reviews</div>
        <div><strong class="block text-base ${dark ? "text-white" : "text-stone-900"}">30-Day</strong>Free returns</div>
        <div><strong class="block text-base ${dark ? "text-white" : "text-stone-900"}">2-Year</strong>Warranty</div>
      </div>
    </div>

    <div class="relative overflow-hidden rounded-3xl border ${card} p-6">
      <div class="aspect-[4/3] rounded-2xl bg-gradient-to-br from-emerald-500/30 via-teal-500/10 to-transparent p-6 flex flex-col justify-between">
        <div class="flex justify-between text-xs uppercase tracking-widest ${muted}">
          <span>Series 04</span>
          <span>In Stock</span>
        </div>
        <div>
          <p class="text-2xl font-bold">Aero Runner Pro</p>
          <p class="mt-1 text-sm ${muted}">Matte Obsidian · $185</p>
        </div>
      </div>
    </div>
  </section>

  <section class="mx-auto max-w-6xl px-6 pb-16">
    <div class="mb-6 flex items-center justify-between">
      <h2 class="text-xl font-bold tracking-tight">Featured Products</h2>
      <div class="flex gap-2 text-xs">
        <span class="rounded-full bg-emerald-500/15 px-3 py-1 font-medium text-emerald-400">All</span>
        <span class="rounded-full border ${border} px-3 py-1 ${muted}">Footwear</span>
        <span class="rounded-full border ${border} px-3 py-1 ${muted}">Accessories</span>
      </div>
    </div>

    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      ${[
        { name: "Aero Runner Pro", tag: "Bestseller", price: "$185", tone: "from-emerald-500/25 to-cyan-500/10" },
        { name: "Nomad Weekender", tag: "New", price: "$240", tone: "from-violet-500/25 to-fuchsia-500/10" },
        { name: "Minimal Chrono 40", tag: "Limited", price: "$310", tone: "from-amber-500/25 to-orange-500/10" },
      ]
        .map(
          (item) => `
      <article class="group rounded-2xl border ${card} p-4 transition hover:-translate-y-0.5">
        <div class="aspect-[4/3] rounded-xl bg-gradient-to-br ${item.tone} p-4 flex items-start justify-between">
          <span class="rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">${item.tag}</span>
        </div>
        <div class="mt-4 flex items-center justify-between">
          <div>
            <h3 class="font-semibold">${item.name}</h3>
            <p class="text-xs ${muted}">Ships in 24 hours</p>
          </div>
          <span class="text-sm font-bold">${item.price}</span>
        </div>
        <button class="mt-4 w-full rounded-xl border ${border} py-2 text-xs font-semibold hover:bg-emerald-500 hover:text-zinc-950 hover:border-emerald-500 transition">
          Add to Cart
        </button>
      </article>`,
        )
        .join("")}
    </div>
  </section>
</body>
</html>`;
}

export function buildMockDashboardHtml(
  projectName: string,
  dark = true,
): string {
  const bg = dark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900";
  const panel = dark
    ? "border-slate-800 bg-slate-900/70"
    : "border-slate-200 bg-white shadow-sm";
  const muted = dark ? "text-slate-400" : "text-slate-500";
  const border = dark ? "border-slate-800" : "border-slate-200";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <title>${escapeHtml(projectName)} — Dashboard</title>
</head>
<body class="min-h-screen ${bg} antialiased">
  <div class="flex min-h-screen">
    <aside class="hidden w-60 shrink-0 flex-col border-r ${border} p-5 md:flex">
      <div class="flex items-center gap-2.5 text-base font-bold">
        <span class="h-7 w-7 rounded-lg bg-indigo-500 flex items-center justify-center text-xs text-white">C</span>
        <span class="truncate">${escapeHtml(projectName)}</span>
      </div>
      <nav class="mt-8 space-y-1 text-sm">
        <a href="#" class="block rounded-xl bg-indigo-500/15 px-3 py-2 font-medium text-indigo-400">Overview</a>
        <a href="#" class="block rounded-xl px-3 py-2 ${muted} hover:bg-white/5">Revenue</a>
        <a href="#" class="block rounded-xl px-3 py-2 ${muted} hover:bg-white/5">Customers</a>
        <a href="#" class="block rounded-xl px-3 py-2 ${muted} hover:bg-white/5">Orders</a>
        <a href="#" class="block rounded-xl px-3 py-2 ${muted} hover:bg-white/5">Settings</a>
      </nav>
      <div class="mt-auto rounded-2xl border ${panel} p-3.5 text-xs">
        <p class="font-semibold">Live Workspace</p>
        <p class="mt-1 ${muted}">Synced 2s ago · Pro Plan</p>
      </div>
    </aside>

    <div class="flex-1 p-6 lg:p-8">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Analytics Overview</h1>
          <p class="text-sm ${muted}">Real-time metrics for ${escapeHtml(projectName)}</p>
        </div>
        <div class="flex items-center gap-2.5">
          <span class="rounded-xl border ${border} px-3 py-1.5 text-xs ${muted}">Last 30 days</span>
          <button class="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400">
            Export Report
          </button>
        </div>
      </header>

      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        ${[
          { label: "Monthly Revenue", value: "$84,290", delta: "+18.4%", good: true },
          { label: "Active Users", value: "12,480", delta: "+9.2%", good: true },
          { label: "Conversion Rate", value: "4.62%", delta: "+0.8%", good: true },
          { label: "Churn Rate", value: "1.14%", delta: "-0.3%", good: true },
        ]
          .map(
            (kpi) => `
        <div class="rounded-2xl border ${panel} p-5">
          <p class="text-xs font-medium ${muted}">${kpi.label}</p>
          <div class="mt-2 flex items-baseline justify-between">
            <span class="text-2xl font-bold">${kpi.value}</span>
            <span class="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">${kpi.delta}</span>
          </div>
        </div>`,
          )
          .join("")}
      </div>

      <div class="mt-6 grid gap-5 lg:grid-cols-3">
        <div class="rounded-2xl border ${panel} p-5 lg:col-span-2">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold">Weekly Revenue Trajectory</h2>
            <span class="text-xs ${muted}">USD</span>
          </div>
          <div class="mt-6 flex h-44 items-end gap-3">
            ${[42, 58, 51, 72, 66, 84, 95]
              .map(
                (h, idx) => `
            <div class="flex flex-1 flex-col items-center gap-2">
              <div class="w-full rounded-t-lg bg-gradient-to-t from-indigo-600 to-cyan-400" style="height: ${h}%"></div>
              <span class="text-[11px] ${muted}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][idx]}</span>
            </div>`,
              )
              .join("")}
          </div>
        </div>

        <div class="rounded-2xl border ${panel} p-5">
          <h2 class="text-sm font-semibold">Recent Activity</h2>
          <div class="mt-4 space-y-3 text-xs">
            <div class="flex items-center justify-between border-b ${border} pb-2.5">
              <div><p class="font-medium">Acme Corp upgraded</p><p class="${muted}">2m ago</p></div>
              <span class="font-semibold text-emerald-400">+$490</span>
            </div>
            <div class="flex items-center justify-between border-b ${border} pb-2.5">
              <div><p class="font-medium">New enterprise trial</p><p class="${muted}">14m ago</p></div>
              <span class="font-semibold text-indigo-400">Team</span>
            </div>
            <div class="flex items-center justify-between">
              <div><p class="font-medium">Northstar payout</p><p class="${muted}">1h ago</p></div>
              <span class="font-semibold text-emerald-400">+$1,240</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

