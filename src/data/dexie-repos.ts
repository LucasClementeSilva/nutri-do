/**
 * Implementações Dexie/IndexedDB das portas de armazenamento (repos.ts).
 * Toda escrita é validada antes de gravar (defesa em profundidade, além da UI).
 */
import { ehDataValida } from '../domain/datas';
import { ativo } from '../domain/nutrientes';
import type { AlimentoProprio, DataDia, Meta, Perfil, Refeicao, Registro } from '../domain/tipos';
import { REFEICOES } from '../domain/tipos';
import {
  Erros, ErroValidacao, enumeracao, exigir, objeto, quantidade, resultado, uuid,
  validarNovaMeta, validarNovoAlimentoProprio, validarNovoRegistro, validarPerfil,
} from '../domain/validacao';
import type { NutridoDB } from './db';
import type {
  AlimentosPropriosRepo, AlteracaoRegistro, ConfigRepo, MetasRepo, NovaMeta, NovoAlimentoProprio, NovoRegistro, RegistrosRepo,
} from './repos';

/** Relógio e gerador de ids injetáveis (testes determinísticos). */
export interface Ambiente {
  agora(): number;
  novoId(): string;
}

export const ambientePadrao: Ambiente = {
  agora: () => Date.now(),
  novoId: () => crypto.randomUUID(),
};

/** Itens excluídos logicamente são apagados de vez depois deste prazo (minimização de dados). */
export const RETENCAO_EXCLUIDOS_DIAS = 7;

export class ErroNaoEncontrado extends Error {
  constructor() {
    super('Item não encontrado.');
    this.name = 'ErroNaoEncontrado';
  }
}

function exigirData(data: unknown): DataDia {
  if (!ehDataValida(data)) throw new ErroValidacao(['data: deve ser uma data válida no formato AAAA-MM-DD.']);
  return data;
}

function exigirId(id: unknown): string {
  const erros = new Erros();
  return exigir(resultado(uuid(id, 'id', erros), erros));
}

const porCriacao = <T extends { criadoEm: number }>(a: T, b: T) => a.criadoEm - b.criadoEm;

export class DexieRegistrosRepo implements RegistrosRepo {
  constructor(private readonly db: NutridoDB, private readonly amb: Ambiente = ambientePadrao) {}

  async listarPorData(data: DataDia): Promise<Registro[]> {
    const lista = await this.db.registros.where('data').equals(exigirData(data)).toArray();
    return lista.filter(ativo).sort(porCriacao);
  }

  async listarIntervalo(inicio: DataDia, fim: DataDia): Promise<Registro[]> {
    const lista = await this.db.registros.where('data').between(exigirData(inicio), exigirData(fim), true, true).toArray();
    return lista.filter(ativo).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : porCriacao(a, b)));
  }

  async adicionar(novo: NovoRegistro): Promise<Registro> {
    const valido = exigir(validarNovoRegistro(novo));
    const t = this.amb.agora();
    const r: Registro = { ...valido, id: this.amb.novoId(), criadoEm: t, atualizadoEm: t };
    await this.db.registros.add(r);
    return r;
  }

  async atualizar(id: string, alteracao: AlteracaoRegistro): Promise<void> {
    const chave = exigirId(id);
    const erros = new Erros();
    const o = objeto(alteracao, '', erros, [], ['quantidade', 'refeicao']);
    const mudancas: Partial<Pick<Registro, 'quantidade' | 'refeicao'>> = {};
    if (o && Object.hasOwn(o, 'quantidade')) mudancas.quantidade = quantidade(o.quantidade, 'quantidade', erros);
    if (o && Object.hasOwn(o, 'refeicao')) mudancas.refeicao = enumeracao<Refeicao>(o.refeicao, 'refeicao', erros, REFEICOES);
    if (!erros.vazio) throw new ErroValidacao(erros.lista);

    await this.db.transaction('rw', this.db.registros, async () => {
      const atual = await this.db.registros.get(chave);
      if (!atual || !ativo(atual)) throw new ErroNaoEncontrado();
      await this.db.registros.update(chave, { ...mudancas, atualizadoEm: this.amb.agora() });
    });
  }

  async excluir(id: string): Promise<void> {
    const t = this.amb.agora();
    await this.db.registros.update(exigirId(id), { excluidoEm: t, atualizadoEm: t });
  }

  async restaurar(id: string): Promise<void> {
    const t = this.amb.agora();
    await this.db.registros.where('id').equals(exigirId(id)).modify((r) => {
      delete r.excluidoEm;
      r.atualizadoEm = t;
    });
  }

  async copiarRefeicao(de: DataDia, para: DataDia, refeicao: Refeicao): Promise<number> {
    exigirData(de);
    exigirData(para);
    const erros = new Erros();
    const ref = exigir(resultado(enumeracao<Refeicao>(refeicao, 'refeicao', erros, REFEICOES), erros));
    return this.db.transaction('rw', this.db.registros, async () => {
      const origem = (await this.db.registros.where('[data+refeicao]').equals([de, ref]).toArray()).filter(ativo).sort(porCriacao);
      const t = this.amb.agora();
      const copias: Registro[] = origem.map(({ excluidoEm: _e, ...r }) => ({ ...r, id: this.amb.novoId(), data: para, criadoEm: t, atualizadoEm: t }));
      await this.db.registros.bulkAdd(copias);
      return copias.length;
    });
  }
}

export class DexieMetasRepo implements MetasRepo {
  constructor(private readonly db: NutridoDB, private readonly amb: Ambiente = ambientePadrao) {}

  async listar(): Promise<Meta[]> {
    return this.db.metas.orderBy('inicio').toArray();
  }

  async salvar(nova: NovaMeta): Promise<Meta> {
    const valida = exigir(validarNovaMeta(nova));
    return this.db.transaction('rw', this.db.metas, async () => {
      const existente = await this.db.metas.where('inicio').equals(valida.inicio).first();
      const t = this.amb.agora();
      const meta: Meta = { ...valida, id: existente?.id ?? this.amb.novoId(), criadoEm: existente?.criadoEm ?? t, atualizadoEm: t };
      await this.db.metas.put(meta);
      return meta;
    });
  }
}

const comparadorNomes = new Intl.Collator('pt-BR', { sensitivity: 'base' });

export class DexieAlimentosPropriosRepo implements AlimentosPropriosRepo {
  constructor(private readonly db: NutridoDB, private readonly amb: Ambiente = ambientePadrao) {}

  async listar(): Promise<AlimentoProprio[]> {
    const lista = await this.db.alimentosProprios.toArray();
    return lista.filter(ativo).sort((a, b) => comparadorNomes.compare(a.nome, b.nome));
  }

  async obter(id: string): Promise<AlimentoProprio | undefined> {
    const a = await this.db.alimentosProprios.get(exigirId(id));
    return a && ativo(a) ? a : undefined;
  }

  async adicionar(novo: NovoAlimentoProprio): Promise<AlimentoProprio> {
    const valido = exigir(validarNovoAlimentoProprio(novo));
    const t = this.amb.agora();
    const a: AlimentoProprio = { ...valido, id: this.amb.novoId(), criadoEm: t, atualizadoEm: t };
    await this.db.alimentosProprios.add(a);
    return a;
  }

  async atualizar(id: string, dados: NovoAlimentoProprio): Promise<void> {
    const chave = exigirId(id);
    const valido = exigir(validarNovoAlimentoProprio(dados));
    await this.db.transaction('rw', this.db.alimentosProprios, async () => {
      const atual = await this.db.alimentosProprios.get(chave);
      if (!atual || !ativo(atual)) throw new ErroNaoEncontrado();
      await this.db.alimentosProprios.put({ ...valido, id: chave, criadoEm: atual.criadoEm, atualizadoEm: this.amb.agora() });
    });
  }

  async excluir(id: string): Promise<void> {
    const t = this.amb.agora();
    await this.db.alimentosProprios.update(exigirId(id), { excluidoEm: t, atualizadoEm: t });
  }

  async restaurar(id: string): Promise<void> {
    const t = this.amb.agora();
    await this.db.alimentosProprios.where('id').equals(exigirId(id)).modify((a) => {
      delete a.excluidoEm;
      a.atualizadoEm = t;
    });
  }
}

const CHAVE_PERFIL = 'perfil';
const CHAVE_ULTIMO_BACKUP = 'ultimoBackupEm';

export class DexieConfigRepo implements ConfigRepo {
  constructor(private readonly db: NutridoDB) {}

  async obterPerfil(): Promise<Perfil | undefined> {
    const item = await this.db.config.get(CHAVE_PERFIL);
    if (!item) return undefined;
    // Defensivo: um valor corrompido no banco não chega à UI.
    const r = validarPerfil(item.valor);
    return r.ok ? r.valor : undefined;
  }

  async salvarPerfil(perfil: Perfil): Promise<void> {
    await this.db.config.put({ chave: CHAVE_PERFIL, valor: exigir(validarPerfil(perfil)) });
  }

  async obterUltimoBackupEm(): Promise<number | undefined> {
    const valor = (await this.db.config.get(CHAVE_ULTIMO_BACKUP))?.valor;
    return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 ? valor : undefined;
  }

  async registrarBackup(quando: number): Promise<void> {
    if (!Number.isInteger(quando) || quando < 0) throw new ErroValidacao(['ultimoBackupEm: inválido.']);
    await this.db.config.put({ chave: CHAVE_ULTIMO_BACKUP, valor: quando });
  }
}

/** Apaga de vez itens excluídos logicamente há mais de RETENCAO_EXCLUIDOS_DIAS. Retorna quantos. */
export async function limparExcluidos(db: NutridoDB, agora: number): Promise<number> {
  const limite = agora - RETENCAO_EXCLUIDOS_DIAS * 86_400_000;
  const velho = (item: { excluidoEm?: number | null }) => typeof item.excluidoEm === 'number' && item.excluidoEm < limite;
  return db.transaction('rw', db.registros, db.alimentosProprios, async () => {
    const r = await db.registros.filter(velho).delete();
    const a = await db.alimentosProprios.filter(velho).delete();
    return r + a;
  });
}

export interface Repositorios {
  registros: RegistrosRepo;
  metas: MetasRepo;
  alimentosProprios: AlimentosPropriosRepo;
  config: ConfigRepo;
}

export function criarRepositorios(db: NutridoDB, amb: Ambiente = ambientePadrao): Repositorios {
  return {
    registros: new DexieRegistrosRepo(db, amb),
    metas: new DexieMetasRepo(db, amb),
    alimentosProprios: new DexieAlimentosPropriosRepo(db, amb),
    config: new DexieConfigRepo(db),
  };
}
