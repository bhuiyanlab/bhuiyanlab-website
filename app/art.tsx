const sin = (n: number) => Number(Math.sin(n).toFixed(7)),
  cos = (n: number) => Number(Math.cos(n).toFixed(7));
export default function Art() {
  return (
    <svg className="art" viewBox="0 0 600 580" aria-hidden="true">
      <defs>
        <linearGradient id="line" x1="0" y1="0" x2=".92" y2="1">
          <stop stopColor="#1626ac" />
          <stop offset=".52" stopColor="#335aff" />
          <stop offset="1" stopColor="#78dafa" />
        </linearGradient>
        <radialGradient id="shadow">
          <stop stopColor="#2545ca" stopOpacity=".18" />
          <stop offset="1" stopColor="#557aff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="300" cy="530" rx="210" ry="26" fill="url(#shadow)" />
      <g transform="translate(300 275) rotate(-32)">
        {Array.from({ length: 148 }, (_, i) => {
          const t = i / 147,
            a = t * Math.PI * 2;
          return (
            <ellipse
              key={i}
              cx={138 * cos(a)}
              cy={129 * sin(a)}
              rx={95 + 26 * sin(3 * a)}
              ry={48 + 19 * cos(2 * a)}
              transform={
                "rotate(" +
                ((i * 360) / 147 + 45 * sin(3 * a)) +
                " " +
                138 * cos(a) +
                " " +
                129 * sin(a) +
                ")"
              }
              fill="#e3ebff"
              fillOpacity=".24"
              stroke="url(#line)"
              strokeWidth="2.3"
            />
          );
        })}
      </g>
    </svg>
  );
}
