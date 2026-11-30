"use client";

import { useTheme } from "@/components/theme/theme-provider";
import { logoShapeClass } from "@/lib/theme-customization";
import { cn } from "@/lib/utils";

export function LogoMark({
  size = 26,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vela-logo-gradient" x1="3" y1="1" x2="25" y2="27">
          <stop stopColor="#6d6de4" />
          <stop offset="0.55" stopColor="#5b5bd6" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="vela-logo-shine" x1="6" y1="2" x2="20" y2="14">
          <stop stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="28" height="28" rx="8.5" fill="url(#vela-logo-gradient)" />
      <rect
        x="0.6"
        y="0.6"
        width="26.8"
        height="26.8"
        rx="8"
        stroke="url(#vela-logo-shine)"
        strokeWidth="1.2"
      />
      <path
        d="M7.4 8.9 13.9 19.4 20.6 8.9"
        stroke="white"
        strokeWidth="2.3"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M14.6 15.4 20.6 8.9"
        stroke="white"
        strokeOpacity="0.42"
        strokeWidth="1.1"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function Wordmark({
  className,
  markSize = 25,
  showName = true,
}: {
  className?: string;
  markSize?: number;
  showName?: boolean;
}) {
  const { customization } = useTheme();
  const { logo } = customization;
  const customImage = logo.mode === "custom" && logo.image;
  const brandName = logo.name.trim() || "vela";

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {customImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logo.image ?? ""}
          alt=""
          aria-hidden="true"
          className={cn(
            "shrink-0 object-cover ring-1 ring-foreground/10",
            logoShapeClass(logo.shape),
          )}
          style={{ width: markSize, height: markSize }}
        />
      ) : (
        <LogoMark size={markSize} />
      )}
      {showName ? (
        <span className="text-[17px] font-semibold tracking-[-0.045em] text-foreground">
          {brandName}
        </span>
      ) : null}
    </span>
  );
}
