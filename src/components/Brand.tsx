import { Link } from "react-router-dom";

export function Brand({ to = "/app" }: { to?: string }) {
  return (
    <Link className="brand" to={to} aria-label="Hush home">
      <span className="brand-mark" aria-hidden="true">h</span>
      <span>hush</span>
    </Link>
  );
}
