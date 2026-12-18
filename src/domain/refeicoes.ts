import type { Refeicao } from './tipos';

/**
 * Refeição sugerida pelo horário local:
 * 05h–10h29 café da manhã · 10h30–14h59 almoço · 15h–18h29 lanche · 18h30–21h59 jantar · demais horários ceia.
 */
export function sugerirRefeicao(agora: Date): Refeicao {
  const minutos = agora.getHours() * 60 + agora.getMinutes();
  if (minutos >= 5 * 60 && minutos < 10 * 60 + 30) return 'Café da manhã';
  if (minutos >= 10 * 60 + 30 && minutos < 15 * 60) return 'Almoço';
  if (minutos >= 15 * 60 && minutos < 18 * 60 + 30) return 'Lanche';
  if (minutos >= 18 * 60 + 30 && minutos < 22 * 60) return 'Jantar';
  return 'Ceia';
}
