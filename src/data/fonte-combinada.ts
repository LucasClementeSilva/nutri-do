import { buscar, indexar } from '../domain/busca';
import type { AlimentoProprio } from '../domain/tipos';
import type { AlimentoFonte, FonteAlimentos } from './fonte-alimentos';
import type { AlimentosPropriosRepo } from './repos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function proprioParaFonte(a: AlimentoProprio): AlimentoFonte {
  return { id: a.id, origem: 'proprio', nome: a.nome, categoria: 'Meus alimentos', unidade: a.unidade, por100: a.por100 };
}

/** Alimentos próprios primeiro, depois a TACO. */
export class FonteCombinada implements FonteAlimentos {
  constructor(private readonly proprios: AlimentosPropriosRepo, private readonly taco: FonteAlimentos) {}

  async buscar(termo: string): Promise<AlimentoFonte[]> {
    const [lista, daTaco] = await Promise.all([this.proprios.listar(), this.taco.buscar(termo)]);
    const meus = buscar(indexar(lista.map(proprioParaFonte), (a) => a.nome), termo, 20);
    return [...meus, ...daTaco];
  }

  async obter(id: string): Promise<AlimentoFonte | undefined> {
    if (UUID.test(id)) {
      const a = await this.proprios.obter(id);
      return a && proprioParaFonte(a);
    }
    return this.taco.obter(id);
  }
}
