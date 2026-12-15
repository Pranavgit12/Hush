import { Link } from "react-router-dom";

export function Brand({ to = "/app" }: { to?: string }) {
  return (
    <Link className="brand" to={to} aria-label="Hush home">
      <span>hush</span>
    </Link>
  );
}
