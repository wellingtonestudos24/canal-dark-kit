// Câmera isométrica: sx = cx + (x − y)·0,866·s ; sy = cy + (x + y)·0,5·s − z·s

export type Ponto = [number, number];
export type Camera = {cx: number; cy: number; s: number};

export const projetar = (cam: Camera, x: number, y: number, z: number): Ponto => [
  cam.cx + (x - y) * 0.866 * cam.s,
  cam.cy + (x + y) * 0.5 * cam.s - z * cam.s,
];

export type Iso = Camera & {P: (x: number, y: number, z: number) => Ponto};

export const criarIso = (cam: Camera): Iso => ({
  ...cam,
  P: (x, y, z) => projetar(cam, x, y, z),
});

export type Volume = {x: number; y: number; w: number; d: number; h: number};

/**
 * Enquadra volumes do mundo dentro de um retângulo da tela.
 * Devolve a câmera (cx, cy, s) que centraliza tudo com a maior escala possível.
 */
export const enquadrar = (
  volumes: Volume[],
  area: {x0: number; y0: number; x1: number; y1: number},
  sMax = 80,
): Camera => {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  const unit: Camera = {cx: 0, cy: 0, s: 1};
  for (const v of volumes) {
    for (const [x, y] of [
      [v.x, v.y],
      [v.x + v.w, v.y],
      [v.x, v.y + v.d],
      [v.x + v.w, v.y + v.d],
    ]) {
      for (const z of [0, v.h]) {
        const [sx, sy] = projetar(unit, x, y, z);
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }
    }
  }
  if (!Number.isFinite(minX)) return {cx: (area.x0 + area.x1) / 2, cy: (area.y0 + area.y1) / 2, s: 50};
  const s = Math.min(sMax, (area.x1 - area.x0) / (maxX - minX), (area.y1 - area.y0) / (maxY - minY));
  return {
    s,
    cx: (area.x0 + area.x1) / 2 - ((minX + maxX) / 2) * s,
    cy: (area.y0 + area.y1) / 2 - ((minY + maxY) / 2) * s,
  };
};
