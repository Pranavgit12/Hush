import { Link } from "react-router-dom";

export function HushLogo({ className = "", href = "/" }: { className?: string; href?: string }) {
  return (
    <Link className={`hush-logo${className ? ` ${className}` : ""}`} to={href} aria-label="HUSH home">
      <span className="logo-symbol" aria-hidden="true"><i /><i /><i /></span>
      <span>hush</span>
    </Link>
  );
}

const particles = [
  [42, 133], [75, 96], [110, 150], [146, 104], [180, 161], [216, 115], [251, 151], [288, 92],
  [322, 143], [358, 106], [393, 161], [427, 113], [462, 148], [500, 94], [535, 131], [65, 198],
  [123, 214], [194, 202], [267, 213], [339, 199], [410, 218], [484, 202], [153, 57], [370, 53],
];

const connections = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10],
  [10, 11], [11, 12], [12, 13], [13, 14], [0, 15], [2, 16], [4, 17], [6, 18],
  [8, 19], [10, 20], [12, 21], [3, 22], [10, 23], [15, 16], [16, 17], [17, 18],
  [18, 19], [19, 20], [20, 21], [22, 3], [23, 9],
];

export function ParticleAnimation({ className = "" }: { className?: string }) {
  return (
    <div className={`particle-field${className ? ` ${className}` : ""}`} aria-hidden="true">
      <svg viewBox="0 0 576 270" role="presentation" focusable="false">
        <g className="particle-lines">
          {connections.map(([from, to]) => (
            <line
              key={`${from}-${to}`}
              x1={particles[from][0]}
              y1={particles[from][1]}
              x2={particles[to][0]}
              y2={particles[to][1]}
            />
          ))}
        </g>
        <g>
          {particles.map(([cx, cy], index) => (
            <circle
              className="particle-dot"
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r={index % 5 === 0 ? 2 : 1.4}
              style={{ animationDelay: `${(index % 8) * -0.55}s` }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
