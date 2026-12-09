import { useId } from "react";

interface PaysplitLogoProps {
  size?: number;
  variant?: "light" | "dark";
  iconOnly?: boolean;
  color?: string;
}

export function PaysplitLogo({
  size = 28,
  variant = "light",
  iconOnly = false,
  color = "#27A6FF",
}: PaysplitLogoProps) {
  const maskId = useId();

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <defs>
          <mask id={maskId}>
            <rect width="32" height="32" fill="white" />
            <line
              x1="4"
              y1="28"
              x2="28"
              y2="4"
              stroke="black"
              strokeWidth="2.4"
            />
          </mask>
        </defs>
        <path
          d="M11.6 3.5H20.4C21.3 3.5 22.1 3.85 22.75 4.5L27.5 9.25C28.15 9.9 28.5 10.7 28.5 11.6V20.4C28.5 21.3 28.15 22.1 27.5 22.75L22.75 27.5C22.1 28.15 21.3 28.5 20.4 28.5H11.6C10.7 28.5 9.9 28.15 9.25 27.5L4.5 22.75C3.85 22.1 3.5 21.3 3.5 20.4V11.6C3.5 10.7 3.85 9.9 4.5 9.25L9.25 4.5C9.9 3.85 10.7 3.5 11.6 3.5Z"
          fill={color}
          mask={`url(#${maskId})`}
        />
        <line
          x1="3.2"
          y1="28.8"
          x2="6.35"
          y2="25.65"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          x1="25.65"
          y1="6.35"
          x2="28.8"
          y2="3.2"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      {!iconOnly && (
        <span
          className={`text-[17px] font-semibold tracking-tight ${
            variant === "dark" ? "text-white" : "text-slate-900"
          }`}
        >
          Paysplit
        </span>
      )}
    </div>
  );
}
