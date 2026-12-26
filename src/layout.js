/**
 * A tiny deterministic layout for the bay graph.
 * Residents start on a jittered double ring, then relax under gentle collision
 * and trust-edge forces. Coordinates are normalized to the unit square and
 * shared by the web UI, the standalone HTML report and tests.
 */

export function hashString(input) {
  let h = 2166136261 >>> 0;
  const text = String(input);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function round(value, digits = 3) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function computeLayout(agents, ties, seed = 1, { minWeight = 0.45 } = {}) {
  const ids = agents.map((agent) => agent.id);
  const pairMap = new Map();
  for (const [listener, source, weight] of ties) {
    if (!ids.includes(listener) || !ids.includes(source)) continue;
    const key = [listener, source].sort().join('|');
    pairMap.set(key, Math.max(pairMap.get(key) || 0, weight));
  }
  const edges = [...pairMap.entries()]
    .map(([key, weight]) => {
      const [source, target] = key.split('|');
      return { source, target, weight };
    })
    .filter((edge) => edge.weight >= minWeight)
    .sort((a, b) => b.weight - a.weight || a.source.localeCompare(b.source));

  const rng = mulberry32((seed ^ 0x9E3779B9) >>> 0);
  const count = agents.length;
  const nodes = agents.map((agent, index) => {
    const angle = -Math.PI / 2 + (index / count) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const radius = index % 2 === 0 ? 0.36 : 0.285;
    return {
      id: agent.id,
      x: 0.5 + Math.cos(angle) * radius * 1.05 + (rng() - 0.5) * 0.035,
      y: 0.5 + Math.sin(angle) * radius * 0.93 + (rng() - 0.5) * 0.035
    };
  });
  const indexOf = new Map(ids.map((id, index) => [id, index]));
  const indexEdges = edges.map((edge) => ({
    a: indexOf.get(edge.source),
    b: indexOf.get(edge.target),
    weight: edge.weight
  }));

  // Gentle relaxation: just enough to remove accidental overlaps and let
  // strongly connected residents drift together, without crushing the ring.
  for (let step = 0; step < 110; step += 1) {
    const cooling = 1 - step / 150;
    const fx = new Array(nodes.length).fill(0);
    const fy = new Array(nodes.length).fill(0);

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        let dx = nodes[i].x - nodes[j].x;
        let dy = nodes[i].y - nodes[j].y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.0001) {
          dx = (rng() - 0.5) * 0.01;
          dy = (rng() - 0.5) * 0.01;
          distance = Math.hypot(dx, dy) || 0.0001;
        }
        if (distance < 0.215) {
          const push = (0.215 - distance) * 0.06;
          const ux = dx / distance;
          const uy = dy / distance;
          fx[i] += ux * push;
          fy[i] += uy * push;
          fx[j] -= ux * push;
          fy[j] -= uy * push;
        }
      }
    }

    for (const edge of indexEdges) {
      if (edge.weight < 0.52) continue;
      const a = nodes[edge.a];
      const b = nodes[edge.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 0.0001;
      const rest = 0.265 - (edge.weight - 0.52) * 0.06;
      const pull = (distance - rest) * 0.009 * edge.weight;
      const ux = dx / distance;
      const uy = dy / distance;
      fx[edge.a] += ux * pull;
      fy[edge.a] += uy * pull;
      fx[edge.b] -= ux * pull;
      fy[edge.b] -= uy * pull;
    }

    for (let i = 0; i < nodes.length; i += 1) {
      fx[i] += (0.5 - nodes[i].x) * 0.005;
      fy[i] += (0.5 - nodes[i].y) * 0.005;
      const stepX = clamp(fx[i] * cooling, -0.016, 0.016);
      const stepY = clamp(fy[i] * cooling, -0.016, 0.016);
      nodes[i].x = clamp(nodes[i].x + stepX, 0.105, 0.895);
      nodes[i].y = clamp(nodes[i].y + stepY, 0.11, 0.89);
    }
  }

  return {
    nodes: nodes.map((node) => ({ id: node.id, x: round(node.x, 4), y: round(node.y, 4) })),
    edges
  };
}
