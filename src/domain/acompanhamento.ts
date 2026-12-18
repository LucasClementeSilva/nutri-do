import { avaliarDia, metaVigente, type AvaliacaoDia, type DiaPeriodo } from './metas';
import { ativo, totaisDe } from './nutrientes';
import type { DataDia, Meta, Registro } from './tipos';

export interface PontoSerie extends DiaPeriodo {
  /** Meta de kcal vigente no dia (pode mudar no meio do período). */
  metaKcal: number | null;
  /** Total de kcal subestimado (algum alimento sem energia na tabela). */
  incompleto: boolean;
}

/** Uma entrada por dia pedido, com kcal, meta vigente daquele dia e avaliação. */
export function montarSerie(registros: readonly Registro[], metas: readonly Meta[], dias: readonly DataDia[]): PontoSerie[] {
  const porDia = new Map<DataDia, Registro[]>();
  for (const r of registros) {
    if (!ativo(r)) continue;
    const lista = porDia.get(r.data);
    if (lista) lista.push(r);
    else porDia.set(r.data, [r]);
  }
  return dias.map((data) => {
    const doDia = porDia.get(data) ?? [];
    const totais = totaisDe(doDia);
    const meta = metaVigente(metas, data);
    return {
      data,
      kcal: totais.valores.kcal,
      metaKcal: meta?.kcal ?? null,
      incompleto: totais.incompletos.kcal,
      avaliacao: avaliarDia(totais, meta, doDia.length > 0),
    };
  });
}

export function mapaAvaliacoes(serie: readonly PontoSerie[]): Map<DataDia, AvaliacaoDia> {
  return new Map(serie.map((p) => [p.data, p.avaliacao]));
}
