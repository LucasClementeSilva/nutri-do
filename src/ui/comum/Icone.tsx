/** Ícones SVG próprios (sem biblioteca). Decorativos: o texto do botão carrega o significado. */
const CAMINHOS = {
  dia: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
  historico: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  metas: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  mais: 'M4 6h16M4 12h16M4 18h16',
  adicionar: 'M12 5v14M5 12h14',
  anterior: 'M15 18l-6-6 6-6',
  proximo: 'M9 18l6-6-6-6',
  editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  excluir: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  voltar: 'M19 12H5M11 18l-6-6 6-6',
  fechar: 'M6 6l12 12M18 6L6 18',
  repetir: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
} as const;

export type NomeIcone = keyof typeof CAMINHOS;

export function Icone({ nome, tamanho = 24 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg
      className="icone"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={CAMINHOS[nome]} />
    </svg>
  );
}
