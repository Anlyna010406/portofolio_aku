/** Dua panah bertumpuk: waktu tautannya disorot, yang di atas turun menggantikan yang terlihat. */
export function Arrow() {
  const down = (
    <svg viewBox="0 0 12 14">
      <path d="M6 1.5v10.6M1.7 7.9 6 12.2l4.3-4.3" />
    </svg>
  );
  return (
    <span className="arrow" aria-hidden="true">
      {down}
      {down}
    </span>
  );
}

export const LinkedInIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z" />
  </svg>
);

export const MailIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7" />
  </svg>
);
