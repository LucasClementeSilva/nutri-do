/**
 * Direitos do titular (LGPD): acesso/portabilidade (exportar) e eliminação (apagar tudo).
 * Importar substitui os dados atuais numa única transação: ou grava tudo, ou nada.
 */
import { montarBackup, type ArquivoBackup } from '../domain/backup';
import { ativo } from '../domain/nutrientes';
import { validarPerfil } from '../domain/validacao';
import type { NutridoDB } from './db';

const CHAVE_PERFIL = 'perfil';

export class BackupServico {
  constructor(private readonly db: NutridoDB, private readonly agora: () => number = () => Date.now()) {}

  /** Tudo o que está ativo (itens excluídos não entram no backup). */
  async exportar(): Promise<ArquivoBackup> {
    return this.db.transaction('r', [this.db.registros, this.db.alimentosProprios, this.db.metas, this.db.config], async () => {
      const [registros, alimentosProprios, metas, perfil] = await Promise.all([
        this.db.registros.orderBy('data').toArray(),
        this.db.alimentosProprios.toArray(),
        this.db.metas.orderBy('inicio').toArray(),
        this.db.config.get(CHAVE_PERFIL),
      ]);
      const p = perfil ? validarPerfil(perfil.valor) : null;
      return montarBackup(
        {
          registros: registros.filter(ativo),
          alimentosProprios: alimentosProprios.filter(ativo),
          metas,
          perfil: p?.ok ? p.valor : null,
        },
        this.agora(),
      );
    });
  }

  /** Substitui todos os dados pelos do backup (já validado com lerBackup). Tudo ou nada. */
  async importar(arquivo: ArquivoBackup): Promise<void> {
    const { registros, alimentosProprios, metas, perfil } = arquivo.dados;
    await this.db.transaction('rw', [this.db.registros, this.db.alimentosProprios, this.db.metas, this.db.config], async () => {
      await Promise.all([this.db.registros.clear(), this.db.alimentosProprios.clear(), this.db.metas.clear()]);
      await this.db.config.delete(CHAVE_PERFIL);
      await this.db.registros.bulkAdd(registros);
      await this.db.alimentosProprios.bulkAdd(alimentosProprios);
      await this.db.metas.bulkAdd(metas);
      if (perfil) await this.db.config.put({ chave: CHAVE_PERFIL, valor: perfil });
    });
  }

  /** Apaga de vez todos os dados do usuário neste aparelho. */
  async apagarTudo(): Promise<void> {
    await this.db.transaction('rw', [this.db.registros, this.db.alimentosProprios, this.db.metas, this.db.config], async () => {
      await Promise.all([this.db.registros.clear(), this.db.alimentosProprios.clear(), this.db.metas.clear(), this.db.config.clear()]);
    });
  }

  async temDados(): Promise<boolean> {
    const [r, a, m] = await Promise.all([this.db.registros.count(), this.db.alimentosProprios.count(), this.db.metas.count()]);
    return r + a + m > 0;
  }
}
