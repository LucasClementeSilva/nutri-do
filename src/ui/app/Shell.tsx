export function Shell() {
  return (
    <div className="shell">
      <header className="shell__topo">
        <h1 className="shell__marca">Nutri.do</h1>
      </header>
      <main className="shell__conteudo" id="conteudo">
        <p>Base do app pronta. As telas chegam na etapa 5.</p>
      </main>
      <footer className="shell__rodape">
        <small>
          Dados nutricionais: Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed.,
          NEPA/Unicamp, 2011.
        </small>
      </footer>
    </div>
  );
}
