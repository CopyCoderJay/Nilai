type P = [number, number];
const C = 40, H = 20, GAP = 3, BEND = 11, Q = Math.SQRT1_2;
const DIRS: P[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ring = ([x, y]: P) => Math.abs(x) + Math.abs(y);
const turn = ([x, y]: P) => (Math.atan2(x, y) + Math.PI * 2) % (Math.PI * 2);

/** Each dot is one task. Finished neighbours join through a crossing, others close with an arc. */
export function Kolam({ radius = 1, done, size, speaking = false, label }: { radius?: number; done: number; size?: number; speaking?: boolean; label: string }) {
  const cells: P[] = [];
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) if (ring([x, y]) <= radius) cells.push([x, y]);
  cells.sort((a, b) => ring(a) - ring(b) || turn(b) - turn(a));
  const drawn = new Set(cells.slice(0, done).map(String)), s = radius * C + H + 2;
  return (
    <svg className="kolam" role="img" aria-label={label} data-speaking={speaking} viewBox={`${-s} ${-s} ${s * 2} ${s * 2}`} style={size ? { maxWidth: size, margin: '0 auto' } : undefined}>
      {cells.map(([x, y], n) => (
        <g key={`${x},${y}`}>
          {n < done && DIRS.map((a, k) => {
            const b = DIRS[(k + 1) % 4], open = (d: P) => drawn.has(String([x + d[0], y + d[1]])), oa = open(a), ob = open(b);
            const edge = (d: P, o: boolean): P => [x * C + d[0] * (o ? H : H - GAP), y * C + d[1] * (o ? H : H - GAP)];
            const cross: P = [(b[0] - a[0]) * Q, (b[1] - a[1]) * Q], ta = oa ? cross : b, tb: P = ob ? cross : [-a[0], -a[1]], A = edge(a, oa), B = edge(b, ob);
            return <path key={k} className={n === done - 1 ? 'new' : undefined} pathLength={1} d={`M${A} C${A[0] + ta[0] * BEND},${A[1] + ta[1] * BEND} ${B[0] - tb[0] * BEND},${B[1] - tb[1] * BEND} ${B}`} />;
          })}
          <circle cx={x * C} cy={y * C} r={3.2} className={n < done ? undefined : 'open'} />
        </g>
      ))}
    </svg>
  );
}
