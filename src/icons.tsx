const strokes = {
  projects:
    "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 20c.5-4 3.2-6 8-6s7.5 2 8 6",
  exit: "M10 4H5v16h5m4-12 4 4-4 4m-6-4h10",
  historias: "M7 4h12v14H7zM4 8v13h11M10 8h6m-6 4h4",
  catalogos: "M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z",
  disenos: "M3 5h18v14H3zM3 9h18M9 9v10",
  equipo:
    "M14 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM3 19c.5-3 3-5 7.5-5s7 2 7.5 5M17 5.5a3.3 3.3 0 0 1 0 6.3M19 14.5c1.6.9 2.5 2.4 2.8 4.5",
  historial: "M3 5v5h5M3.7 10a8.5 8.5 0 1 1 1.2 7M12 7v5l3 2",
  proyecto: "M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h6",
  search: "M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.7 4.3 5 5",
  filters: "M4 8h5m4 0h7M4 16h9m4 0h3M9 5v6m8 2v6",
  plus: "M12 5v14M5 12h14",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  check: "M5 12.5 9.5 17 19 7.5",
  tag: "M4 4h7.5L21 13.5 13.5 21 4 11.5zM8 8h.01",
} as const;

export type IconName = keyof typeof strokes;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={strokes[name]} />
    </svg>
  );
}
