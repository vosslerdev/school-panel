"use client";

// Правая половина страницы входа: печать университета на тёмно-синем фоне.
// Состав: кольцо, надписи по дугам, контурная книга и перо из её корешка.
// Элементы не накладываются: надписи лежат в кольце, книга — в центре,
// перо идёт от корешка вверх и не задевает надписи.
// Появление последовательное: кольцо → надписи → книга → перо.
// При prefers-reduced-motion показывается готовый результат без анимаций.

export function LoginBrand() {
  return (
    <aside className="relative isolate hidden overflow-hidden bg-[#0b1c33] lg:flex lg:items-center lg:justify-center">
      <style>{`
        @keyframes seal-line { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        @keyframes tone-a { 0%, 100% { stop-color: #5f93c4; } 50% { stop-color: #84aed6; } }
        @keyframes tone-b { 0%, 100% { stop-color: #8db1d3; } 50% { stop-color: #b2cde6; } }
        @keyframes tone-c { 0%, 100% { stop-color: #2c6a9f; } 50% { stop-color: #4a86bd; } }
        @keyframes ink { from { transform: translateX(-420px); } to { transform: translateX(0); } }
        @keyframes sheen { 0% { stop-offset: 12%; opacity: 0.55; } 50% { stop-offset: 88%; opacity: 1; } 100% { stop-offset: 12%; opacity: 0.55; } }
        @keyframes seal-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes seal-quill { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(-4% 0 0 0); } }

        .seal-draw { stroke-dasharray: 1; animation: seal-line 0.8s ease-in-out both; }
        .seal-fade { opacity: 0; animation: seal-fade 0.6s ease-out both; }
        .seal-quill { animation: seal-quill 0.75s ease-out both; }
        .tone-a { animation: tone-a 10s ease-in-out infinite; }
        .tone-b { animation: tone-b 10s ease-in-out infinite; }
        .tone-c { animation: tone-c 10s ease-in-out infinite; }
        .sheen { animation: sheen 6s ease-in-out infinite; }
        .sheen-2 { animation: sheen-2 6s ease-in-out infinite; }
        .ink-top { animation: ink 2s cubic-bezier(0.4,0,0.2,1) 0.8s both; }
        .ink-bottom { animation: ink 1.5s cubic-bezier(0.4,0,0.2,1) 1.5s both; }

        @media (prefers-reduced-motion: reduce) {
          .seal-draw, .seal-fade, .seal-quill, .sheen, .sheen-2, .tone-a, .tone-b, .tone-c, .ink-top, .ink-bottom {
            animation: none; opacity: 1; stroke-dashoffset: 0; clip-path: none;
          }
        }
      `}</style>

      <div className="pointer-events-none absolute size-[30rem] rounded-full bg-[#1f7ed4]/20 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
          backgroundSize: "26px 26px",
        }}
      />

      <svg
        viewBox="0 0 400 400"
        className="relative w-full max-w-[26rem]"
        role="img"
        aria-label="Печать университета: перо и книга в круге"
      >
        <defs>
          <path id="arcTop" d="M 48 200 A 152 152 0 0 1 352 200" fill="none" />
          <path id="arcBottom" d="M 48 200 A 152 152 0 0 0 352 200" fill="none" />
          {/* Один градиент на кольцо и перо: переливается синхронно */}
          <linearGradient id="inkFade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="82%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#000000" />
          </linearGradient>
          <mask id="inkTop" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
            <rect className="ink-top" x="0" y="0" width="420" height="400" fill="url(#inkFade)" />
          </mask>
          <mask id="inkBottom" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
            <rect className="ink-bottom" x="0" y="0" width="420" height="400" fill="url(#inkFade)" />
          </mask>
          {/* Градиент только на кольце: переливается сильнее, чем раньше */}
          <linearGradient id="ringTone" x1="0.05" y1="0.95" x2="0.95" y2="0.05">
            <stop offset="0%" stopColor="#0d3554" className="tone-c" />
            <stop offset="22%" stopColor="#2f74ab" className="tone-a" />
            <stop offset="44%" stopColor="#ffffff" className="sheen" />
            <stop offset="60%" stopColor="#d7e8f8" className="sheen-2" />
            <stop offset="80%" stopColor="#6ea2cf" className="tone-b" />
            <stop offset="100%" stopColor="#0d3554" className="tone-c" />
          </linearGradient>
        </defs>

        <circle
          cx="200"
          cy="200"
          r="192"
          pathLength={1}
          fill="none"
          stroke="url(#ringTone)"
          strokeWidth="7"
          className="seal-draw"
        />

        <text
          fill="#e8eef6"
          mask="url(#inkTop)"
          fontSize="25"
          fontFamily="Georgia, 'Times New Roman', serif"
          letterSpacing="0.5"
          className="seal-fade"
          style={{ animationDelay: "0.85s" }}
        >
          <textPath href="#arcTop" startOffset="50%" textAnchor="middle">
            DOCENDO DISCIMUS
          </textPath>
        </text>
        <text
          fill="#e8eef6"
          mask="url(#inkBottom)"
          fontSize="27"
          fontFamily="Georgia, 'Times New Roman', serif"
          letterSpacing="3"
          className="seal-fade"
          style={{ animationDelay: "1s" }}
        >
          <textPath href="#arcBottom" startOffset="50%" textAnchor="middle">
            MCMX
          </textPath>
        </text>

        <path
          d="M120,170 C150,166 180,180 196,200 L196,272 C176,256 148,248 120,252 Z"
          pathLength={1}
          fill="none"
          stroke="#e8eef6"
          strokeWidth="6"
          strokeLinejoin="round"
          className="seal-draw"
          style={{ animationDelay: "1.35s" }}
        />
        <path
          d="M280,170 C250,166 220,180 204,200 L204,272 C224,256 252,248 280,252 Z"
          pathLength={1}
          fill="none"
          stroke="#e8eef6"
          strokeWidth="6"
          strokeLinejoin="round"
          className="seal-draw"
          style={{ animationDelay: "1.5s" }}
        />
        <path
          d="M132,232 C154,230 174,238 190,252"
          pathLength={1}
          fill="none"
          stroke="#e8eef6"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="seal-draw"
          style={{ animationDelay: "1.68s" }}
        />
        <path
          d="M268,232 C246,230 226,238 210,252"
          pathLength={1}
          fill="none"
          stroke="#e8eef6"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="seal-draw"
          style={{ animationDelay: "1.8s" }}
        />

        <g className="seal-quill" style={{ animationDelay: "2s" }}>
          <path
            d="M200,268 C194,242 190,208 192,180 C194,162 202,154 216,150 C226,158 228,180 226,206 C224,232 214,258 200,268 Z"
            fill="#3f83c9"
          />
        </g>
      </svg>
    </aside>
  );
}