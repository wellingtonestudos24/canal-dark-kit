// Curvas de animação. Tudo é função do tempo t em segundos.

export const clamp = (v: number, a = 0, b = 1) => (Number.isNaN(v) ? a : Math.max(a, Math.min(b, v)));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Progresso 0→1 de t entre a e b. */
export const fase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));

/** Entrada e saída suaves (cúbica). */
export const ease = (k: number) => {
  k = clamp(k);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};

/** Desacelera no fim. */
export const easeOut = (k: number) => {
  k = clamp(k);
  return 1 - Math.pow(1 - k, 3);
};

/** Passa um pouco do ponto e volta (efeito "pop"). */
export const back = (k: number) => {
  k = clamp(k);
  const c = 1.6;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};
