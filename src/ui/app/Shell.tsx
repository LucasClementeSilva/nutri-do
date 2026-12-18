import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useHoje } from '../comum/useHoje';
import { Icone, type NomeIcone } from '../comum/Icone';
import { AvisoAtualizacao } from './AvisoAtualizacao';
import { useRota, type Rota } from './rotas';
import type { PropsTela } from './tipos';
import { TelaDia } from '../dia/TelaDia';
import { TelaRegistrar } from '../registrar/TelaRegistrar';

// Telas secundárias carregadas sob demanda (JS inicial menor). Todas ficam no precache.
const TelaHistorico = lazy(() => import('../historico/TelaHistorico'));
const TelaMetas = lazy(() => import('../metas/TelaMetas'));
const TelaPerfil = lazy(() => import('../metas/TelaPerfil'));
const TelaMicros = lazy(() => import('../micros/TelaMicros'));
const TelaAlimentos = lazy(() => import('../alimentos/TelaAlimentos'));
const TelaMais = lazy(() => import('../mais/TelaMais'));
const TelaMeusDados = lazy(() => import('../dados/TelaMeusDados'));
const TelaPrivacidade = lazy(() => import('../privacidade/TelaPrivacidade'));

const ABAS: { rota: Rota; rotulo: string; icone: NomeIcone; ativaEm: readonly Rota[] }[] = [
  { rota: 'dia', rotulo: 'Dia', icone: 'dia', ativaEm: ['dia', 'registrar', 'micros'] },
  { rota: 'historico', rotulo: 'Histórico', icone: 'historico', ativaEm: ['historico'] },
  { rota: 'metas', rotulo: 'Metas', icone: 'metas', ativaEm: ['metas', 'perfil'] },
  { rota: 'mais', rotulo: 'Mais', icone: 'mais', ativaEm: ['mais', 'alimentos', 'dados', 'privacidade'] },
];

const TITULOS: Record<Rota, string> = {
  dia: 'Dia', registrar: 'Registrar', historico: 'Histórico', metas: 'Metas', perfil: 'Perfil',
  micros: 'Micronutrientes', alimentos: 'Meus alimentos', mais: 'Mais', dados: 'Meus dados', privacidade: 'Privacidade e sobre',
};

function Tela({ rota, props }: { rota: Rota; props: PropsTela }) {
  switch (rota) {
    case 'dia': return <TelaDia {...props} />;
    case 'registrar': return <TelaRegistrar {...props} />;
    case 'historico': return <TelaHistorico {...props} />;
    case 'metas': return <TelaMetas {...props} />;
    case 'perfil': return <TelaPerfil {...props} />;
    case 'micros': return <TelaMicros {...props} />;
    case 'alimentos': return <TelaAlimentos {...props} />;
    case 'mais': return <TelaMais {...props} />;
    case 'dados': return <TelaMeusDados {...props} />;
    case 'privacidade': return <TelaPrivacidade {...props} />;
  }
}

export function Shell() {
  const [rota, navegar] = useRota();
  const hoje = useHoje();
  const [data, setData] = useState(hoje);
  const hojeAnterior = useRef(hoje);
  const primeiraRenderizacao = useRef(true);

  // Ao virar o dia, quem estava vendo "hoje" passa a ver o novo hoje.
  useEffect(() => {
    if (data === hojeAnterior.current) setData(hoje);
    hojeAnterior.current = hoje;
  }, [hoje, data]);

  // Título fixo (sem dados de saúde) e foco no título ao trocar de tela.
  useEffect(() => {
    document.title = `${TITULOS[rota]} · Nutri.do`;
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('titulo-tela')?.focus();
  }, [rota]);

  const props: PropsTela = { navegar, hoje, data, setData };

  return (
    <div className="shell">
      <a className="pular-conteudo" href="#conteudo">Pular para o conteúdo</a>
      <main className="shell__conteudo" id="conteudo">
        <AvisoAtualizacao />
        <Suspense fallback={<p className="carregando" role="status">Carregando…</p>}>
          <Tela rota={rota} props={props} />
        </Suspense>
        <footer className="shell__rodape">
          <small>
            Dados nutricionais: Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed., NEPA/Unicamp, 2011.
          </small>
        </footer>
      </main>
      <nav className="abas" aria-label="Principal">
        {ABAS.map((aba) => {
          const ativa = aba.ativaEm.includes(rota);
          return (
            <a
              key={aba.rota}
              href={`#/${aba.rota}`}
              className={`abas__item${ativa ? ' abas__item--ativa' : ''}`}
              aria-current={ativa ? 'page' : undefined}
            >
              <Icone nome={aba.icone} />
              <span>{aba.rotulo}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
