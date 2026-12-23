// Ícones desenhados à mão (porte do legado): traço 2 px, cantos arredondados, viewBox 24.
import type { SVGProps } from "react";

const PATHS = {
  home: <path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z" />,
  dumb: <path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11" />,
  chart: <path d="M5 20v-8M12 20V5M19 20v-5" />,
  food: (
    <>
      <path d="M12 7.5C10 5.5 5.5 6 5.5 10.5S9 21 12 21s6.5-6 6.5-10.5S14 5.5 12 7.5z" />
      <path d="M12 7.5c0-2 1.2-3.6 3.2-4.3" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M2.8 19.5c.5-3.4 3-5.2 6.2-5.2s5.7 1.8 6.2 5.2M16 4.9a3.2 3.2 0 0 1 0 6.2M17.8 14.5c2 .8 3.2 2.5 3.5 5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3.2" />
      <path d="M6.3 18.2c1.4-2.2 3.4-3.2 5.7-3.2s4.3 1 5.7 3.2" />
    </>
  ),
  menu: <path d="M4 7h16M7 12h10M10 17h4" />,
  clap: (
    <path d="M8.5 11V5.8a1.5 1.5 0 0 1 3 0V10V4.3a1.5 1.5 0 0 1 3 0V10.5V6.3a1.5 1.5 0 0 1 3 0V14.5a6.5 6.5 0 0 1-6.5 6.5c-2.5 0-4-1-5.3-3.2L3.6 14a1.5 1.5 0 0 1 2.5-1.6L8.5 14.5z" />
  ),
  chat: <path d="M4 5.5h16v11H11l-4.5 3.5v-3.5H4z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  left: <path d="M15 18l-6-6 6-6" />,
  right: <path d="M9 6l6 6-6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  back: <path d="M20 12H5M11 5.5 4.5 12l6.5 6.5" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="19" cy="12" r="1.3" fill="currentColor" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4l2.5 2M9.5 2.5h5" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: <path d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" fill="currentColor" stroke="none" />,
  share: (
    <>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  stats: (
    <>
      <rect x="4" y="11" width="4" height="9" rx="1.5" fill="currentColor" stroke="none" />
      <rect x="10" y="4" width="4" height="16" rx="1.5" fill="currentColor" stroke="none" />
      <rect x="16" y="8" width="4" height="12" rx="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  cam: (
    <>
      <path d="M4 8.5h3l1.8-2.5h6.4L17 8.5h3V19H4z" />
      <circle cx="12" cy="13.3" r="3.2" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4.5L19.5 9 15 4.5 4 15.5z" />
      <path d="M13 6.5 17.5 11" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  drop: <path d="M12 3.5s6 6.4 6 10.8a6 6 0 0 1-12 0c0-4.4 6-10.8 6-10.8z" />,
  scale: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M9 10a4 4 0 0 1 6 0l-2 2.5" />
    </>
  ),
  trophy: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" />
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bolt: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />,
  // exercícios
  barbell: <path d="M2.5 12h19M5.5 8.5v7M8.5 6.5v11M15.5 6.5v11M18.5 8.5v7" />,
  dumbbell: <path d="M7.5 9v6M4.5 10.2v3.6M16.5 9v6M19.5 10.2v3.6M7.5 12h9" />,
  cable: (
    <>
      <path d="M6 3v18M6 4h7.5l4 4v5.5" />
      <circle cx="17.5" cy="16" r="2.2" />
    </>
  ),
  machine: (
    <>
      <rect x="4" y="3.5" width="6" height="17" rx="1.5" />
      <path d="M10 9h8v5h-8M14 14v6.5" />
    </>
  ),
  body: (
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7.5v6.5M7.5 10.5h9M9 21l3-7 3 7" />
    </>
  ),
  cardio: <path d="M3 12.5h4l2-4.5 3.5 9 2-4.5H21" />,
  // comida
  egg: (
    <>
      <path d="M12 3.5c3.3 0 6 5 6 9a6 6 0 0 1-12 0c0-4 2.7-9 6-9z" />
      <circle cx="12" cy="14" r="2.3" />
    </>
  ),
  bowl: (
    <>
      <path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z" />
      <path d="M8.5 8c0-1.6 1.6-1.6 1.6-3.5M13.5 8c0-1.6 1.6-1.6 1.6-3.5" />
    </>
  ),
  plate: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
    </>
  ),
  fish: (
    <>
      <path d="M3 12c3-4 8.5-5 12.5-2.5L20.5 6v12l-5-3.5C11.5 17 6 16 3 12z" />
      <circle cx="7.5" cy="11.5" r=".9" fill="currentColor" />
    </>
  ),
  sand: <path d="M3 10.5 12 5l9 5.5zM3.5 13.5h17M4.5 16.5h15v2h-15z" />,
  shake: <path d="M7.5 7.5h9L15.3 20H8.7zM6.5 7.5h11M12 7.5V3.5h3" />,
  repeat: (
    <path d="M4 12V9.5A3.5 3.5 0 0 1 7.5 6H20M17 3l3 3-3 3M20 12v2.5a3.5 3.5 0 0 1-3.5 3.5H4M7 21l-3-3 3-3" />
  ),
  steps: (
    <path d="M8.5 3.5c1.6 0 2.5 1.7 2.5 3.8s-.9 3.7-2.5 3.7S6 9.4 6 7.3s.9-3.8 2.5-3.8zM6.3 13.5h4.4v2.3a2.2 2.2 0 0 1-4.4 0zM15.5 7c1.6 0 2.5 1.7 2.5 3.8s-.9 3.7-2.5 3.7S13 12.9 13 10.8 13.9 7 15.5 7zM13.3 17h4.4v2.3a2.2 2.2 0 0 1-4.4 0z" />
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 24,
  className,
  ...rest
}: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none ${className ?? ""}`}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/** Chama da ofensiva, em degradê (o mesmo desenho do app antigo). */
export function FlameIcon({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="flame-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF8A4C" />
          <stop offset="1" stopColor="#FF5722" />
        </linearGradient>
      </defs>
      <path
        fill="url(#flame-g)"
        d="M12.6 2.2c.4 3 2.3 4.6 3.8 6.3 1.5 1.7 2.6 3.6 2.6 6A7 7 0 0 1 5 14.7c0-2.3 1-4.2 2.6-5.6.2 1.6.9 2.8 2.1 3.4-.4-3.9.8-7.6 2.9-10.3z"
      />
      <path
        fill="#FFD2BF"
        opacity=".9"
        d="M12 21.5a3.3 3.3 0 0 1-3.3-3.3c0-1.6 1.3-2.9 2.1-4 .3 1 .9 1.6 1.7 1.8.1-1 .5-2 1.2-2.8.9 1.2 1.6 2.5 1.6 4a3.3 3.3 0 0 1-3.3 4.3z"
      />
    </svg>
  );
}
