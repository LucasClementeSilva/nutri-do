import Dexie, { type EntityTable } from 'dexie';
import type { AlimentoProprio, Meta, Registro } from '../domain/tipos';

/** Entrada da tabela chave-valor de configuração (perfil, último backup etc.). */
export interface ItemConfig {
  chave: string;
  valor: unknown;
}

export const NOME_BANCO = 'nutrido';

/**
 * Esquema versionado. Para mudar: crie db.version(n + 1) com .upgrade().
 * Nunca altere uma versão já publicada.
 * Acesso ao banco só pela camada src/data (repositórios), nunca direto da UI.
 */
export class NutridoDB extends Dexie {
  registros!: EntityTable<Registro, 'id'>;
  alimentosProprios!: EntityTable<AlimentoProprio, 'id'>;
  metas!: EntityTable<Meta, 'id'>;
  config!: EntityTable<ItemConfig, 'chave'>;

  constructor(nome: string = NOME_BANCO) {
    super(nome);
    this.version(1).stores({
      registros: 'id, data, [data+refeicao], atualizadoEm',
      alimentosProprios: 'id, nome, atualizadoEm',
      metas: 'id, &inicio',
      config: 'chave',
    });
  }
}
