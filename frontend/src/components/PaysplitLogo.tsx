export function PaysplitLogo({ size = 28 }: { size?: number }) {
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
        <rect width="32" height="32" rx="8" fill="#27A6FF" />
        <path
          d="M8.5 23.5L23.5 8.5"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="11.5" cy="11.5" r="2.2" fill="white" />
        <circle cx="20.5" cy="20.5" r="2.2" fill="white" />
      </svg>
      <span className="text-[17px] font-semibold tracking-tight text-slate-900">
        Paysplit
      </span>
    </div>
  );
}
