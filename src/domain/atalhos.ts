import type { Nutrientes, OrigemAlimento, Registro, Unidade } from './tipos';

export interface Atalho {
  alimentoId: string;
  origem: OrigemAlimento;
  nome: string;
  unidade: Unidade;
  por100: Nutrientes;
  ultimaQuantidade: number;
  vezes: number;
  ultimoEm: number;
}

const chave = (r: Pick<Registro, 'origem' | 'alimentoId'>) => `${r.origem}:${r.alimentoId}`;

/** Alimentos recentes (por último uso) e frequentes (por número de usos), sem repetição em cada lista. */
export function recentesEFrequentes(registros: readonly Registro[], limite = 8): { recentes: Atalho[]; frequentes: Atalho[] } {
  const mapa = new Map<string, Atalho>();
  for (const r of registros) {
    if (r.excluidoEm) continue;
    const k = chave(r);
    const atual = mapa.get(k);
    if (!atual) {
      mapa.set(k, {
        alimentoId: r.alimentoId, origem: r.origem, nome: r.nome, unidade: r.unidade, por100: r.por100,
        ultimaQuantidade: r.quantidade, vezes: 1, ultimoEm: r.criadoEm,
      });
    } else {
      atual.vezes++;
      if (r.criadoEm > atual.ultimoEm) {
        Object.assign(atual, { nome: r.nome, por100: r.por100, unidade: r.unidade, ultimaQuantidade: r.quantidade, ultimoEm: r.criadoEm });
      }
    }
  }
  const todos = [...mapa.values()];
  return {
    recentes: [...todos].sort((a, b) => b.ultimoEm - a.ultimoEm).slice(0, limite),
    frequentes: todos.filter((a) => a.vezes > 1).sort((a, b) => b.vezes - a.vezes || b.ultimoEm - a.ultimoEm).slice(0, limite),
  };
}
