"use client";

import { LogoMark } from "@/components/brand/logo";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import { useTheme } from "@/components/theme/theme-provider";
import { logoShapeClass } from "@/lib/theme-customization";
import { cn } from "@/lib/utils";

export function ThemeLogo({
  name,
  color,
  size = 27,
  className,
}: {
  name: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const { customization } = useTheme();
  const { logo } = customization;

  if (logo.mode === "custom" && logo.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo.image}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className={cn(
          "shrink-0 object-cover ring-1 ring-foreground/10",
          logoShapeClass(logo.shape),
          className,
        )}
        style={{ width: size, height: size }}
      />
    );
  }

  if (logo.mode === "mark") {
    return <LogoMark size={size} className={className} />;
  }

  return (
    <WorkspaceGlyph
      name={name}
      color={color}
      size={size}
      className={className}
    />
  );
}
