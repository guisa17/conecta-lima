export type Position = [number, number];
// Links join two nodes. Bits 1 and 2 allow each direction. Bit 4 marks a
// street without a mapped sidewalk.
export type WalkingNetwork = {
  nodes: Position[];
  edges: [number, number, number][];
  access: Record<string, number[]>;
};
export type Walk = {
  path: Position[];
  // One entry per step of the path: does it use a plain street?
  street: boolean[];
  metres: number;
  streetMetres: number;
  index: number;
  adjustment: number;
};
const STREET = 4;
// Reaches the pavement from most buildings without crossing a block.
export const TOLERANCE = 60;
const LIMIT = 2000;
// Prefer a mapped path unless it is clearly longer.
const STREET_COST = 1.2;

export function distance(a: Position, b: Position) {
  return Math.hypot((a[0] - b[0]) * 108800, (a[1] - b[1]) * 111200);
}

type Link = { to: number; metres: number; flags: number };
const adjacency = new WeakMap<WalkingNetwork, Link[][]>();
function linksOf(network: WalkingNetwork) {
  let links = adjacency.get(network);
  if (!links) {
    links = network.nodes.map(() => []);
    for (const [a, b, flags] of network.edges) {
      const metres = distance(network.nodes[a], network.nodes[b]);
      const swapped =
        (flags & STREET) | ((flags & 1) << 1) | ((flags & 2) >> 1);
      links[a].push({ to: b, metres, flags });
      links[b].push({ to: a, metres, flags: swapped });
    }
    adjacency.set(network, links);
  }
  return links;
}

// Only the closest mapped segment counts. Crossing a gap to a different
// street just because it has a shorter path is misleading.
function snap({ nodes, edges }: WalkingNetwork, origin: Position) {
  let adjustment = TOLERANCE;
  let found: { edge: [number, number, number]; t: number } | undefined;
  for (const edge of edges) {
    const a = nodes[edge[0]],
      b = nodes[edge[1]];
    const ax = (a[0] - origin[0]) * 108800,
      ay = (a[1] - origin[1]) * 111200;
    const dx = (b[0] - a[0]) * 108800,
      dy = (b[1] - a[1]) * 111200;
    const length2 = dx * dx + dy * dy;
    if (!length2) continue;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2));
    const away = Math.hypot(ax + t * dx, ay + t * dy);
    if (away > adjustment || (found && away === adjustment)) continue;
    adjustment = away;
    found = { edge, t };
  }
  return found && { ...found, adjustment };
}

// The plan repeats every minute with the same ends.
const known = new WeakMap<
  WalkingNetwork,
  WeakMap<Position, Partial<Record<"in" | "out", Map<string, Walk>>>>
>();
export function walksFrom(
  network: WalkingNetwork,
  origin: Position,
  exit = false,
) {
  if (!known.has(network)) known.set(network, new WeakMap());
  const points = known.get(network)!;
  if (!points.has(origin)) points.set(origin, {});
  return (points.get(origin)![exit ? "out" : "in"] ??= search(
    network,
    origin,
    exit,
  ));
}

type Step = { metres: number; from: number; street: boolean };
// The walk between a point and every station within reach. With exit, the
// walks leave the stations and end at the point.
function search(network: WalkingNetwork, origin: Position, exit: boolean) {
  const walks = new Map<string, Walk>();
  const start = snap(network, origin);
  if (!start) return walks;
  const { nodes } = network;
  const [a, b, flags] = start.edge;
  const from = nodes[a],
    to = nodes[b];
  const snapped: Position = [
    from[0] + start.t * (to[0] - from[0]),
    from[1] + start.t * (to[1] - from[1]),
  ];
  const links = linksOf(network);
  const allows = exit ? 2 : 1;
  const steps = new Map<number, Step>();
  const costs = new Map<number, number>();
  const done = new Set<number>();
  const heap: [number, number][] = [];
  function push(item: [number, number]) {
    let i = heap.push(item) - 1;
    while (i) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] <= item[0]) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = item;
  }
  function pop() {
    const top = heap[0],
      last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (let child = 1; child < heap.length; child = 2 * i + 1) {
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0])
          child++;
        if (heap[child][0] >= last[0]) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return top;
  }
  function visit(node: number, step: Step, cost: number) {
    if (step.metres > LIMIT || cost >= (costs.get(node) ?? Infinity)) return;
    costs.set(node, cost);
    steps.set(node, step);
    push([cost, node]);
  }
  const street = !!(flags & STREET);
  const backward = exit ? 1 : 2;
  for (const [node, open] of [
    [a, start.t === 0 || flags & backward],
    [b, start.t === 1 || flags & allows],
  ] as const) {
    const metres = distance(snapped, nodes[node]);
    if (open)
      visit(
        node,
        { metres, from: -1, street },
        metres * (street ? STREET_COST : 1),
      );
  }
  while (heap.length) {
    const [cost, node] = pop();
    if (done.has(node)) continue;
    done.add(node);
    const { metres } = steps.get(node)!;
    for (const link of links[node]) {
      if (!(link.flags & allows) || done.has(link.to)) continue;
      const street = !!(link.flags & STREET);
      visit(
        link.to,
        { metres: metres + link.metres, from: node, street },
        cost + link.metres * (street ? STREET_COST : 1),
      );
    }
  }
  for (const [station, access] of Object.entries(network.access)) {
    let index = -1;
    access.forEach((node, i) => {
      if (
        done.has(node) &&
        (index < 0 || costs.get(node)! < costs.get(access[index])!)
      )
        index = i;
    });
    if (index < 0) continue;
    const path: Position[] = [],
      streets: boolean[] = [];
    let streetMetres = 0;
    for (let node = access[index]; node >= 0; node = steps.get(node)!.from) {
      const step = steps.get(node)!;
      const next = step.from < 0 ? snapped : nodes[step.from];
      const metres = distance(nodes[node], next);
      if (!path.length) path.push(nodes[node]);
      if (metres < 0.001) continue;
      path.push(next);
      streets.push(step.street);
      if (step.street) streetMetres += metres;
    }
    if (!exit) {
      path.reverse();
      streets.reverse();
    }
    walks.set(station, {
      path,
      street: streets,
      metres: steps.get(access[index])!.metres,
      streetMetres,
      index,
      adjustment: start.adjustment,
    });
  }
  return walks;
}

// Consecutive steps of the same kind, to draw them apart.
export function runs({ path, street }: Walk) {
  const result: { street: boolean; path: Position[] }[] = [];
  path.slice(1).forEach((point, i) => {
    const last = result.at(-1);
    if (last?.street === street[i]) last.path.push(point);
    else result.push({ street: street[i], path: [path[i], point] });
  });
  return result;
}
