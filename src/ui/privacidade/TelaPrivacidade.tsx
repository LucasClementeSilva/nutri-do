import type { PropsTela } from '../app/tipos';
import { voltar } from '../app/rotas';
import { Cabecalho } from '../comum/Cabecalho';

export default function TelaPrivacidade({ navegar }: PropsTela) {
  return <Cabecalho titulo="Privacidade e sobre" aoVoltar={() => voltar(navegar)} />;
}
