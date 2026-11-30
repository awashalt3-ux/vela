"use client";

import { useTheme } from "@/components/theme/theme-provider";
import { backdropLayer } from "@/lib/theme-customization";

export function ThemeBackdrop() {
  const { customization, resolvedIsDark } = useTheme();
  const { backdrop } = customization;
  const layer = backdropLayer(customization);

  if (!layer) return null;

  const dark = resolvedIsDark;
  const backgroundImage =
    layer.type === "gradient" ? layer.value : `url(${JSON.stringify(layer.value)})`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage,
          backgroundSize: "cover",
          backgroundPosition: backdrop.position,
          filter: `blur(${backdrop.blur}px) saturate(${backdrop.saturate}%)`,
          transform: `scale(${(1 + backdrop.blur / 160).toFixed(3)})`,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: dark
            ? `rgba(5, 6, 9, ${(backdrop.dim / 100).toFixed(3)})`
            : `rgba(248, 249, 252, ${(backdrop.dim / 100).toFixed(3)})`,
        }}
      />
    </div>
  );
}
