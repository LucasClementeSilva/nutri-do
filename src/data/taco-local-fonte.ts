import { CHAVES_NUTRIENTES, type Nutrientes } from '../domain/tipos';
import { buscar, indexar, type Indexado } from '../domain/busca';
import type { AlimentoFonte, FonteAlimentos } from './fonte-alimentos';

interface ItemTaco {
  id: number;
  nome: string;
  categoria: string;
  [chave: string]: number | string | null;
}

interface Base {
  porId: Map<string, AlimentoFonte>;
  indice: Indexado<AlimentoFonte>[];
}

function paraAlimento(item: ItemTaco): AlimentoFonte {
  const por100 = {} as Nutrientes;
  for (const chave of CHAVES_NUTRIENTES) {
    const v = item[chave];
    por100[chave] = typeof v === 'number' ? v : null;
  }
  return { id: String(item.id), origem: 'taco', nome: item.nome, categoria: item.categoria, unidade: 'g', por100 };
}

/**
 * TACO embarcada no app. O JSON é carregado sob demanda (import dinâmico), fica no
 * precache do service worker e nunca sai do aparelho.
 */
export class TacoLocalFonte implements FonteAlimentos {
  private base: Promise<Base> | undefined;

  private carregar(): Promise<Base> {
    this.base ??= import('./taco.json').then(({ default: dados }) => {
      const alimentos = (dados as ItemTaco[]).map(paraAlimento);
      return {
        porId: new Map(alimentos.map((a) => [a.id, a])),
        indice: indexar(alimentos, (a) => a.nome),
      };
    });
    return this.base;
  }

  async buscar(termo: string): Promise<AlimentoFonte[]> {
    return buscar((await this.carregar()).indice, termo);
  }

  async obter(id: string): Promise<AlimentoFonte | undefined> {
    return (await this.carregar()).porId.get(id);
  }
}
