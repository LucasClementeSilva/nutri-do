import type { PropsTela } from '../app/tipos';
import { Cabecalho } from '../comum/Cabecalho';
import { Icone } from '../comum/Icone';

export default function TelaMais(_props: PropsTela) {
  const itens = [
    { href: '#/alimentos', titulo: 'Meus alimentos', descricao: 'Cadastre alimentos pelo rótulo' },
    { href: '#/perfil', titulo: 'Perfil', descricao: 'Sexo, idade, peso, altura e atividade' },
    { href: '#/micros', titulo: 'Micronutrientes', descricao: 'Vitaminas e minerais do dia' },
    { href: '#/dados', titulo: 'Meus dados', descricao: 'Backup, importar e apagar tudo' },
    { href: '#/privacidade', titulo: 'Privacidade e sobre', descricao: 'O que é guardado, onde e a fonte dos dados' },
  ];
  return (
    <>
      <Cabecalho titulo="Mais" />
      <ul className="lista cartao lista--compacta">
        {itens.map((i) => (
          <li key={i.href}>
            <a className="item-alimento item-link" href={i.href}>
              <span className="item-alimento__nome">{i.titulo}</span>
              <span className="item-alimento__detalhe">{i.descricao}</span>
              <Icone nome="proximo" />
            </a>
          </li>
        ))}
      </ul>
      <p className="suave pequeno secao">
        O Nutri.do não substitui a orientação de nutricionista ou médico.
      </p>
    </>
  );
}
