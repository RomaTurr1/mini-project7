/**
 * SVG visualization of the player's path and the optimal shortest path
 * projected from country [lat, lng] coordinates.
 */
export function RouteMapSvg({ userPath = [], optimalPath = [], byCode }) {
  const allCodes = Array.from(new Set([...userPath, ...optimalPath]));
  const coords = allCodes
    .map((code) => {
      const c = byCode.get(code);
      if (!c || !Array.isArray(c.latlng) || c.latlng.length < 2) return null;
      return { code, lat: c.latlng[0], lng: c.latlng[1] };
    })
    .filter(Boolean);

  if (coords.length < 2) return null;

  const lats = coords.map((p) => p.lat);
  const lngs = coords.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const width = 560;
  const height = 240;
  const pad = 34;

  const spanLng = Math.max(1, maxLng - minLng);
  const spanLat = Math.max(1, maxLat - minLat);

  const project = (code) => {
    const c = byCode.get(code);
    if (!c || !Array.isArray(c.latlng)) return null;
    const [lat, lng] = c.latlng;
    const x = pad + ((lng - minLng) / spanLng) * (width - pad * 2);
    const y = height - pad - ((lat - minLat) / spanLat) * (height - pad * 2);
    return { x, y, code };
  };

  const userPts = userPath.map(project).filter(Boolean);
  const optPts = optimalPath.map(project).filter(Boolean);

  const toPointsAttr = (pts) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="svg-map-wrap">
      <div className="svg-legend">
        <span className="legend-item">
          <span className="legend-line user" /> Ваш путь ({Math.max(0, userPath.length - 1)} гр.)
        </span>
        <span className="legend-item">
          <span className="legend-line optimal" /> Кратчайший ({Math.max(0, optimalPath.length - 1)} гр.)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="route-svg"
        role="img"
        aria-label="Схема маршрута по координатам стран"
      >
        <rect x="0" y="0" width={width} height={height} rx="10" fill="#f8fafc" />
        {optPts.length >= 2 && (
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="3"
            strokeDasharray="6 4"
            points={toPointsAttr(optPts)}
          />
        )}
        {userPts.length >= 2 && (
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={toPointsAttr(userPts)}
          />
        )}
        {optPts.map((p) => (
          <g key={`opt-${p.code}`}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#64748b" />
          </g>
        ))}
        {userPts.map((p, idx) => {
          const isStart = idx === 0;
          const isEnd = idx === userPts.length - 1;
          const fill = isStart ? '#16a34a' : isEnd ? '#dc2626' : '#2563eb';
          return (
            <g key={`usr-${p.code}-${idx}`}>
              <circle cx={p.x} cy={p.y} r="6" fill={fill} stroke="#ffffff" strokeWidth="2" />
              <text
                x={p.x}
                y={p.y - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#0f172a"
              >
                {p.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
