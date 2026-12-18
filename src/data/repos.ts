/**
 * Portas (interfaces) de armazenamento. A UI e o domínio dependem só delas;
 * a implementação atual usa Dexie/IndexedDB e uma futura pode sincronizar com a nuvem.
 */
import type { AlimentoProprio, DataDia, Meta, Perfil, Refeicao, Registro } from '../domain/tipos';

export type NovoRegistro = Omit<Registro, 'id' | 'criadoEm' | 'atualizadoEm' | 'excluidoEm'>;
export type AlteracaoRegistro = Partial<Pick<Registro, 'quantidade' | 'refeicao'>>;

export interface RegistrosRepo {
  listarPorData(data: DataDia): Promise<Registro[]>;
  listarIntervalo(inicio: DataDia, fim: DataDia): Promise<Registro[]>;
  adicionar(novo: NovoRegistro): Promise<Registro>;
  atualizar(id: string, alteracao: AlteracaoRegistro): Promise<void>;
  excluir(id: string): Promise<void>;
  restaurar(id: string): Promise<void>;
  copiarRefeicao(de: DataDia, para: DataDia, refeicao: Refeicao): Promise<number>;
}

export type NovaMeta = Omit<Meta, 'id' | 'criadoEm' | 'atualizadoEm'>;

export interface MetasRepo {
  listar(): Promise<Meta[]>;
  /** Grava a meta; se já existir uma com o mesmo início, ela é substituída. */
  salvar(meta: NovaMeta): Promise<Meta>;
}

export type NovoAlimentoProprio = Omit<AlimentoProprio, 'id' | 'criadoEm' | 'atualizadoEm' | 'excluidoEm'>;

export interface AlimentosPropriosRepo {
  listar(): Promise<AlimentoProprio[]>;
  obter(id: string): Promise<AlimentoProprio | undefined>;
  adicionar(novo: NovoAlimentoProprio): Promise<AlimentoProprio>;
  atualizar(id: string, dados: NovoAlimentoProprio): Promise<void>;
  excluir(id: string): Promise<void>;
  restaurar(id: string): Promise<void>;
}

export interface ConfigRepo {
  obterPerfil(): Promise<Perfil | undefined>;
  salvarPerfil(perfil: Perfil): Promise<void>;
  obterUltimoBackupEm(): Promise<number | undefined>;
  registrarBackup(quando: number): Promise<void>;
}
