export default function StatusBadge({ status, tone }) {
  return <span className={`badge badge--${tone || status.toLowerCase()}`}>{status}</span>;
}
