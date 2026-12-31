/** Sam's portrait: drawn, so nobody takes it for a photo of a real person. */
export function SamAvatar({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className={`shrink-0 rounded-full ${className}`}>
      <rect width="96" height="96" fill="#c9cec0" />
      <path d="M0 60c30-8 62-6 96-18v54H0Z" fill="#b8bfac" />
      <path d="M10 100c1-18 12-26 27-29h22c15 3 26 11 27 29Z" fill="#292c2d" />
      <path d="M31 73h6l3 27h-9Zm28 0h6v27h-9Z" fill="#89917a" />
      <path d="M41 57h14v14c0 4-3 7-7 7s-7-3-7-7Z" fill="#c98f6c" />
      <path d="M41 64c4 3 10 3 14 0v4c-4 3-10 3-14 0Z" fill="#b57c5b" />
      <path d="M32 40c0-11 7-16 16-16s16 5 16 16v7c0 11-7 18-16 18s-16-7-16-18Z" fill="#e0ab88" />
      <path d="M30 42c-1-15 7-23 18-23s19 8 18 23c-2-3-3-6-3-9-9 1-21 1-30 0 0 3-1 6-3 9Z" fill="#8a4b2a" />
      <path d="M29 33c2-10 9-16 19-16s17 6 19 16c-12-3-26-3-38 0Z" fill="#4b523f" />
      <circle cx="41" cy="45" r="1.900" fill="#2a1d16" />
      <circle cx="55" cy="45" r="1.900" fill="#2a1d16" />
      <path d="M41 55.500c4 4 10 4 14 0" stroke="#8a4a36" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
