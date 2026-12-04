import React from "react";

interface WordmarkProps {
  variant?: "dark" | "light";
  compact?: boolean;
  className?: string;
}

export const VodgeWordmark: React.FC<WordmarkProps> = ({
  variant = "dark",
  compact = false,
  className = "",
}) => {
  const isLightBg = variant === "light";
  return (
    <span
      className={`inline-flex flex-col leading-none select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <span
        className={`font-display font-extrabold tracking-[0.28em] uppercase ${
          compact ? "text-sm sm:text-base" : "text-lg sm:text-xl"
        } ${isLightBg ? "text-[#09090D]" : "chrome-text"}`}
      >
        VODGE
      </span>
      <span
        className={`font-display font-bold tracking-[0.34em] uppercase ${
          compact ? "text-[10px] sm:text-xs mt-0.5" : "text-xs sm:text-sm mt-0.5"
        } ${isLightBg ? "text-[#75629C]" : "text-[#C0C0C8]"}`}
      >
        TRINITY<sup className="ml-0.5 text-[0.6em] text-[#B9A5E8]">®</sup>
      </span>
    </span>
  );
};

interface MonogramProps {
  size?: number;
  variant?: "dark" | "light";
  className?: string;
}

export const VtMonogram: React.FC<MonogramProps> = ({
  size = 36,
  variant = "dark",
  className = "",
}) => {
  const stroke = variant === "light" ? "#09090D" : "#C0C0C8";
  const accent = variant === "light" ? "#75629C" : "#B9A5E8";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="VT Monogram"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="8"
        stroke={stroke}
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />
      <path
        d="M12 18L23.5 46L35 18H28.5L23.5 31.5L18.5 18H12Z"
        fill={stroke}
      />
      <path d="M35 18V23.5H42V46H48V23.5H54.5V18H35Z" fill={stroke} />
      <rect x="12" y="50.5" width="42.5" height="2" fill={accent} />
    </svg>
  );
};
