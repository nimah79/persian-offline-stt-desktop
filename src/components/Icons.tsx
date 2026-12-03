import type { ReactNode, SVGProps } from "react";
import { useId } from "react";

type IconProps = {
  size?: number;
  className?: string;
  strokeWidth?: number;
} & Omit<SVGProps<SVGSVGElement>, "children">;

function S({ size = 20, className, strokeWidth = 1.8, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`lg-${id}`} x1="8" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffd489" />
          <stop offset="0.5" stopColor="#f6ae4a" />
          <stop offset="1" stopColor="#4ee0c8" />
        </linearGradient>
        <linearGradient id={`lg2-${id}`} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#202737" />
          <stop offset="1" stopColor="#0b0e15" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="18" fill={`url(#lg2-${id})`} stroke={`url(#lg-${id})`} strokeOpacity="0.45" />
      <rect x="20" y="30" width="4" height="10" rx="2" fill={`url(#lg-${id})`} />
      <rect x="27" y="24" width="4" height="20" rx="2" fill={`url(#lg-${id})`} />
      <rect x="34" y="18" width="4" height="28" rx="2" fill={`url(#lg-${id})`} />
      <rect x="41" y="25" width="4" height="18" rx="2" fill={`url(#lg-${id})`} />
    </svg>
  );
}

export const IconNew = (p: IconProps) => (
  <S {...p}>
    <path d="M12 3v18M3 12h18" />
  </S>
);

export const IconMic = (p: IconProps) => (
  <S {...p}>
    <rect x="9" y="2.5" width="6" height="12" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7" />
  </S>
);

export const IconLibrary = (p: IconProps) => (
  <S {...p}>
    <path d="M4 19.5V5a2 2 0 0 1 2-2h3.5v18H6a2 2 0 0 1-2-1.5Z" />
    <path d="M9.5 3H14v18H9.5zM14 6l3.4-.9a2 2 0 0 1 2.4 1.4l2.4 11.2a2 2 0 0 1-1.5 2.3L17 21" />
  </S>
);

export const IconCpu = (p: IconProps) => (
  <S {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
    <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
  </S>
);

export const IconSettings = (p: IconProps) => (
  <S {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.7 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.54a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15.1 4.7a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.46 9v.09A1.7 1.7 0 0 0 21 10.12H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
  </S>
);

export const IconSearch = (p: IconProps) => (
  <S {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </S>
);

export const IconUpload = (p: IconProps) => (
  <S {...p}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15" />
  </S>
);

export const IconPlay = (p: IconProps) => (
  <S {...p} strokeWidth={0}>
    <path d="M8 5.5a1 1 0 0 1 1.52-.85l9.2 5.65a1 1 0 0 1 0 1.7l-9.2 5.65A1 1 0 0 1 8 16.8Z" fill="currentColor" />
  </S>
);

export const IconPause = (p: IconProps) => (
  <S {...p} strokeWidth={0}>
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
  </S>
);

export const IconBack = (p: IconProps) => (
  <S {...p}>
    <path d="M10 5l7 7-7 7" />
  </S>
);

export const IconForward = (p: IconProps) => (
  <S {...p}>
    <path d="M14 5l-7 7 7 7" />
  </S>
);

export const IconCopy = (p: IconProps) => (
  <S {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
  </S>
);

export const IconCheck = (p: IconProps) => (
  <S {...p}>
    <path d="m4.5 12.5 5 5 10-11" />
  </S>
);

export const IconDownload = (p: IconProps) => (
  <S {...p}>
    <path d="M12 3v13M7 11l5 5 5-5" />
    <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </S>
);

export const IconChevronDown = (p: IconProps) => (
  <S {...p}>
    <path d="m6 9 6 6 6-6" />
  </S>
);

export const IconTrash = (p: IconProps) => (
  <S {...p}>
    <path d="M4 7h16M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12" />
    <path d="M10 11v5.5M14 11v5.5" />
  </S>
);

export const IconEdit = (p: IconProps) => (
  <S {...p}>
    <path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </S>
);

export const IconX = (p: IconProps) => (
  <S {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </S>
);

export const IconClock = (p: IconProps) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5.4l3.4 2" />
  </S>
);

export const IconFileAudio = (p: IconProps) => (
  <S {...p}>
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4" />
    <path d="M10 11v6M10 17c0 1 3 1 3-2v-3" />
  </S>
);

export const IconFilm = (p: IconProps) => (
  <S {...p}>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <path d="M8 4.5v15M16 4.5v15M3 9h5M3 15h5M16 9h5M16 15h5" />
  </S>
);

export const IconFolder = (p: IconProps) => (
  <S {...p}>
    <path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2a2 2 0 0 1 1.6.8l.9 1.2H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5Z" />
  </S>
);

export const IconGlobe = (p: IconProps) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9Z" />
  </S>
);

export const IconSun = (p: IconProps) => (
  <S {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </S>
);

export const IconMoon = (p: IconProps) => (
  <S {...p}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
  </S>
);

export const IconList = (p: IconProps) => (
  <S {...p}>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </S>
);

export const IconInfo = (p: IconProps) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </S>
);

export const IconAlert = (p: IconProps) => (
  <S {...p}>
    <path d="M10.3 4.3 2.8 17.2A1.8 1.8 0 0 0 4.3 20h15.4a1.8 1.8 0 0 0 1.5-2.8L13.7 4.3a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 16.5h.01" />
  </S>
);

export const IconLoader = (p: IconProps) => (
  <S {...p} className={`spin ${p.className ?? ""}`}>
    <path d="M12 3a9 9 0 1 0 9 9" />
  </S>
);

export const IconWaveform = (p: IconProps) => (
  <S {...p}>
    <path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2M21 12h0" />
  </S>
);

export const IconPlus = (p: IconProps) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
);

export const IconShield = (p: IconProps) => (
  <S {...p}>
    <path d="M12 3 5 6v5c0 4.5 3 8.2 7 9.5 4-1.3 7-5 7-9.5V6Z" />
    <path d="m9.5 12 1.8 1.8 3.4-3.6" />
  </S>
);

export const IconExternal = (p: IconProps) => (
  <S {...p}>
    <path d="M14 4h6v6M20 4l-8.5 8.5" />
    <path d="M18 14v4.5A2.5 2.5 0 0 1 15.5 21h-9A2.5 2.5 0 0 1 4 18.5v-9A2.5 2.5 0 0 1 6.5 7H11" />
  </S>
);

export const IconSpeed = (p: IconProps) => (
  <S {...p}>
    <path d="M4 18a9 9 0 1 1 16 0" />
    <path d="m12 13 4-4" />
    <path d="M6.5 18h11" />
  </S>
);

export const IconType = (p: IconProps) => (
  <S {...p}>
    <path d="M4 6h16M9 6v14M15 6v14" />
  </S>
);

export const IconDatabase = (p: IconProps) => (
  <S {...p}>
    <ellipse cx="12" cy="5.5" rx="7.5" ry="3" />
    <path d="M4.5 5.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6M4.5 11.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6" />
  </S>
);

export const IconRewind = (p: IconProps) => (
  <S {...p}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7M4 3v4h4" />
  </S>
);

export const IconForward10 = (p: IconProps) => (
  <S {...p}>
    <path d="M20 12a8 8 0 1 1-2.4-5.7M20 3v4h-4" />
  </S>
);
