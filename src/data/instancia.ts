/**
 * Instâncias únicas dos serviços do app (banco, repositórios e fonte de alimentos).
 * A UI recebe isso pelo contexto React e nunca acessa o banco diretamente.
 */
import { BackupServico } from './backup-servico';
import { NutridoDB } from './db';
import { criarRepositorios, limparExcluidos, type Repositorios } from './dexie-repos';
import { FonteCombinada } from './fonte-combinada';
import type { FonteAlimentos } from './fonte-alimentos';
import { TacoLocalFonte } from './taco-local-fonte';

export interface Servicos {
  repos: Repositorios;
  fonte: FonteAlimentos;
  /** Fonte só da TACO (para obter dados atualizados de um registro antigo, se preciso). */
  taco: FonteAlimentos;
  backup: BackupServico;
}

export function criarServicos(): Servicos {
  const db = new NutridoDB();
  const repos = criarRepositorios(db);
  const taco = new TacoLocalFonte();
  // Manutenção silenciosa: apaga de vez itens excluídos há mais de 7 dias.
  void limparExcluidos(db, Date.now()).catch(() => undefined);
  return { repos, fonte: new FonteCombinada(repos.alimentosProprios, taco), taco, backup: new BackupServico(db) };
}
