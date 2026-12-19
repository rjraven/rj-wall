import Image from "next/image";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wall } from "@/components/wall";
import { PencilLine, Wash, WatercolorDefs } from "@/components/watercolor";

export default function Home() {
  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-x-hidden">
      <WatercolorDefs />

      {/* soft background washes */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <Wash color="#ffd36b" opacity={0.22} className="absolute top-40 -left-28 h-80 w-96" />
        <Wash color="#8fa6d4" opacity={0.2} shape={1} className="absolute top-[28rem] -right-32 h-96 w-[28rem]" />
      </div>

      {/* ---------- blue top bar, painted ---------- */}
      <header className="relative h-[68px]">
        <svg aria-hidden viewBox="0 0 1600 80" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <g filter="url(#wc-grain)">
            <path
              d="M-30 -30 H1630 V58 C1420 66, 1210 50, 1000 60 C 790 70, 600 52, 400 62 C 250 68, 100 54, -30 62 Z"
              fill="#3b5998"
              fillOpacity="0.93"
            />
            <path
              d="M-30 52 C 160 60, 380 46, 620 56 C 860 64, 1100 48, 1300 58 C 1450 62, 1560 54, 1630 56"
              fill="none"
              stroke="#24407a"
              strokeWidth="5"
              strokeOpacity="0.45"
            />
          </g>
        </svg>
        <div className="relative mx-auto flex h-14 max-w-[1000px] items-center px-4">
          <Link
            href="/"
            className="sketch-focus rounded-sm font-hand text-[44px] leading-none font-bold tracking-tight text-white drop-shadow-[0_1px_0_rgba(0,0,0,0.25)]"
          >
            wall
          </Link>
          <span className="ml-auto hidden font-hand text-[22px] text-white/90 sm:inline">RJ Raven Lariosa</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1000px] flex-1 px-4 pt-5 pb-10">
        <div className="flex flex-col gap-7 md:flex-row md:gap-9">
          {/* ---------- left column ---------- */}
          <aside className="flex shrink-0 gap-4 md:w-[210px] md:flex-col md:gap-4" aria-label="Profile">
            <div className="relative size-24 shrink-0 md:size-[210px]">
              <Image
                src="/rj-profile.jpg"
                alt="RJ Raven Lariosa"
                width={420}
                height={420}
                priority
                sizes="(min-width: 768px) 210px, 96px"
                className="sketch-border! relative size-full bg-white object-cover p-1 shadow-[0_2px_8px_rgba(59,89,152,0.18)]"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <div>
                <h1 className="font-hand text-[38px] leading-[0.95] font-bold text-ink">RJ Raven Lariosa</h1>
                <nav aria-label="Profile sections" className="mt-2">
                  <a
                    href="#wall-heading"
                    aria-current="page"
                    className="sketch-focus relative isolate inline-block px-3 py-0.5 text-[18px] text-fb-blue-ink"
                  >
                    <Wash color="#8fa6d4" opacity={0.45} shape={2} className="absolute inset-0 -z-10 size-full" />
                    Wall
                  </a>
                </nav>
              </div>

              <Card className="sketch-border-alt! gap-0 bg-white/45 py-3 shadow-none">
                <CardHeader className="px-4 pb-1">
                  <CardTitle className="relative isolate inline-block self-start font-hand text-[28px] font-bold">
                    <Wash color="#ffd36b" opacity={0.5} shape={2} className="absolute -inset-x-2 bottom-0 -z-10 h-[55%] w-[calc(100%+1rem)]" />
                    <h2>Information</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <dl className="space-y-2 text-[16px] leading-snug">
                    <div>
                      <dt className="text-muted-foreground">Networks:</dt>
                      <dd className="text-fb-blue-ink">CTU Tuburan Alum</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Current City:</dt>
                      <dd className="text-fb-blue-ink">Toledo City, Cebu</dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </div>
          </aside>

          {/* ---------- right column ---------- */}
          <div className="min-w-0 flex-1">
            <Wall />
          </div>
        </div>
      </main>

      <footer className="px-4 pb-8 text-center text-[16px] text-muted-foreground">
        <PencilLine className="mx-auto mb-3 w-56" />
        Built by RJ Raven Lariosa ·{" "}
        <a
          href="https://github.com/rjraven"
          target="_blank"
          rel="noopener noreferrer"
          className="sketch-focus text-ink underline decoration-fb-blue-light decoration-2 underline-offset-4 hover:decoration-fb-blue"
        >
          github.com/rjraven
        </a>
      </footer>
    </div>
  );
}
