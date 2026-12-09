// Literal classes retain the established model palette in Tailwind's production scan.
const CLUSTER_STYLES = [
  { dot: 'bg-sky-400', text: 'text-sky-300', fill: 'fill-sky-400', border: 'border-sky-400/30' },
  {
    dot: 'bg-amber-500',
    text: 'text-amber-200',
    fill: 'fill-amber-500',
    border: 'border-amber-500/30',
  },
  {
    dot: 'bg-violet-400',
    text: 'text-violet-300',
    fill: 'fill-violet-400',
    border: 'border-violet-400/30',
  },
  {
    dot: 'bg-emerald-400',
    text: 'text-emerald-200',
    fill: 'fill-emerald-400',
    border: 'border-emerald-400/30',
  },
  {
    dot: 'bg-rose-400',
    text: 'text-rose-200',
    fill: 'fill-rose-400',
    border: 'border-rose-400/30',
  },
  {
    dot: 'bg-cyan-400',
    text: 'text-cyan-200',
    fill: 'fill-cyan-400',
    border: 'border-cyan-400/30',
  },
  {
    dot: 'bg-fuchsia-400',
    text: 'text-fuchsia-200',
    fill: 'fill-fuchsia-400',
    border: 'border-fuchsia-400/30',
  },
  {
    dot: 'bg-lime-400',
    text: 'text-lime-200',
    fill: 'fill-lime-400',
    border: 'border-lime-400/30',
  },
];
export function clusterStyle(id: number) {
  return CLUSTER_STYLES[id - 1] ?? CLUSTER_STYLES[0]!;
}
export function shortRunId(id: string) {
  return id.length > 20 ? `${id.slice(0, 13)}…${id.slice(-4)}` : id;
}
export function runDate(date: string) {
  return date.slice(0, 10);
}
export function withoutSharedDisclaimer(summary: string, disclaimer: string | undefined) {
  return disclaimer && summary.endsWith(disclaimer)
    ? summary.slice(0, -disclaimer.length).trim()
    : summary;
}
