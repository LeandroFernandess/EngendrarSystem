/**
 * Icon of an action of a 2.5D scene (pause, play, repeat), shown in place of
 * its text below 640 px.
 */
export default function ActionIcon({
  kind,
}: {
  kind: "pause" | "play" | "repeat";
}) {
  const paths = {
    pause: <path d="M7 5v14M17 5v14" />,
    play: <path d="M8 5l11 7-11 7z" />,
    repeat: (
      <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />
    ),
  };
  return (
    <svg
      className="ps-action__icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[kind]}
    </svg>
  );
}
