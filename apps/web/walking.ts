export type Position = [number, number];
export type WalkingGraph = {
  tree: [number, number, number][];
  edges: [number, number][];
};
export type Walk = {
  path: Position[];
  metres: number;
  index: number;
  adjustment: number;
};

export function distance(a: Position, b: Position) {
  return Math.hypot((a[0] - b[0]) * 108800, (a[1] - b[1]) * 111200);
}

// Only compare directions on the closest mapped segment. Crossing a gap
// to a different street just because it has a shorter path is misleading.
export function walkFrom(
  graph: WalkingGraph,
  origin: Position,
  tolerance = 12,
): Walk | null {
  const positions = graph.tree.map(([x, y]): Position => [x, y]);
  let nearest = tolerance;
  let result: Walk | null = null;
  for (const [from, to] of graph.edges) {
    const a = positions[from],
      b = positions[to];
    const dx = (b[0] - a[0]) * 108800,
      dy = (b[1] - a[1]) * 111200;
    const length2 = dx * dx + dy * dy;
    if (!length2) continue;
    const t = Math.max(
      0,
      Math.min(
        1,
        ((origin[0] - a[0]) * 108800 * dx + (origin[1] - a[1]) * 111200 * dy) /
          length2,
      ),
    );
    const snapped: Position = [
      a[0] + t * (b[0] - a[0]),
      a[1] + t * (b[1] - a[1]),
    ];
    const adjustment = distance(origin, snapped);
    if (adjustment > tolerance || adjustment > nearest + 0.001) continue;
    if (adjustment < nearest - 0.001) result = null;
    nearest = Math.min(nearest, adjustment);
    const path = [snapped];
    let metres = 0;
    let node = t === 0 ? from : to;
    while (node >= 0) {
      const point = positions[node];
      const step = distance(path[path.length - 1], point);
      if (step > 0.001) path.push(point);
      metres += step;
      const parent = graph.tree[node][2];
      if (parent >= node) throw Error("Invalid walking tree");
      node = parent;
    }
    if (metres <= 2000 && (!result || metres < result.metres))
      result = { index: -node - 1, metres, path, adjustment };
  }
  return result;
}
