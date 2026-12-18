import { formatarDataCurta } from '../../domain/datas';
import { formatarNumero } from '../../domain/numeros';
import type { PontoSerie } from '../../domain/acompanhamento';

const ALTURA = 180;
const MARGEM_ESQ = 40;
const MARGEM_BAIXO = 22;
const LARGURA = 340;

/** Gráfico de barras (kcal do dia) com a linha da meta vigente de cada dia. SVG próprio. */
export function GraficoKcal({ serie }: { serie: PontoSerie[] }) {
  const largura = LARGURA;
  const LARGURA_SLOT = (LARGURA - MARGEM_ESQ) / Math.max(1, serie.length);
  const maior = Math.max(1, ...serie.map((p) => Math.max(p.kcal, p.metaKcal ?? 0)));
  const topo = Math.ceil((maior * 1.1) / 500) * 500;
  const altUtil = ALTURA - MARGEM_BAIXO - 8;
  const y = (v: number) => 8 + altUtil - (v / topo) * altUtil;
  const passoRotulo = serie.length <= 7 ? 1 : serie.length <= 14 ? 2 : 5;
  const larguraBarra = LARGURA_SLOT * 0.62;

  // Linha da meta em degraus: um segmento horizontal por dia com meta.
  const segmentos = serie.flatMap((p, i) => {
    if (p.metaKcal === null) return [];
    const x0 = MARGEM_ESQ + i * LARGURA_SLOT;
    return [`M${x0} ${y(p.metaKcal)}H${x0 + LARGURA_SLOT}`];
  });

  const comDados = serie.filter((p) => p.avaliacao.kcal !== 'sem-dados');
  const descricao = `Gráfico de energia por dia em ${serie.length} dias. ${comDados.length} dia(s) com registro.`;

  return (
    <svg className="grafico" viewBox={`0 0 ${largura} ${ALTURA}`} role="img" aria-label={descricao}>
      {[0, topo / 2, topo].map((v) => (
        <g key={v}>
          <line className="grafico__grade" x1={MARGEM_ESQ} x2={largura} y1={y(v)} y2={y(v)} />
          <text className="grafico__eixo" x={MARGEM_ESQ - 4} y={y(v) + 4} textAnchor="end">{formatarNumero(v, 0)}</text>
        </g>
      ))}
      {serie.map((p, i) => {
        const x = MARGEM_ESQ + i * LARGURA_SLOT + (LARGURA_SLOT - larguraBarra) / 2;
        const situacao = p.avaliacao.kcal;
        const altura = Math.max(0, y(0) - y(p.kcal));
        return (
          <g key={p.data}>
            {situacao !== 'sem-dados' && (
              <rect className={`grafico__barra grafico__barra--${situacao}`} x={x} y={y(p.kcal)} width={larguraBarra} height={altura} rx="3" />
            )}
            {situacao === 'sem-dados' && (
              <rect className="grafico__barra grafico__barra--sem-dados" x={x} y={y(0) - 3} width={larguraBarra} height="3" />
            )}
            {i % passoRotulo === 0 && (
              <text className="grafico__eixo" x={MARGEM_ESQ + i * LARGURA_SLOT + LARGURA_SLOT / 2} y={ALTURA - 6} textAnchor="middle">
                {formatarDataCurta(p.data)}
              </text>
            )}
          </g>
        );
      })}
      {segmentos.length > 0 && <path className="grafico__meta" d={segmentos.join('')} />}
    </svg>
  );
}
