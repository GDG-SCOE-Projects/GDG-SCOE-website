/** Answer options are lettered and coloured in Google colours, the same on every screen. */
export const OPTION_STYLES = [
  { letter: "A", bg: "bg-blue", text: "text-white" },
  { letter: "B", bg: "bg-red", text: "text-white" },
  { letter: "C", bg: "bg-yellow", text: "text-black" },
  { letter: "D", bg: "bg-green", text: "text-white" },
  { letter: "E", bg: "bg-white", text: "text-black" },
  { letter: "F", bg: "bg-ash", text: "text-white" },
] as const;

export const optionStyle = (i: number) => OPTION_STYLES[i % OPTION_STYLES.length]!;
