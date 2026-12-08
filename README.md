# Organizador de Contas a Pagar & Assinaturas

Aplicação web leve, modular e responsiva (HTML5 + CSS3 + **Bootstrap 5.3** + JavaScript) para controle financeiro mensal de contas fixas, variáveis, cartões de crédito e assinaturas de streaming, com suporte a **regras de desconto**, ajuste automático para **próximo dia útil em fins de semana e feriados**, visão analítica de **Dashboards**, fechamento de ciclo mensal e exportação multiformato.

**Acesso Web:** `https://andersontribal.github.io/organizador-contas/`

---

## Estrutura do Projeto

- **`index.html`:** Estrutura semântica da aplicação, menu lateral esquerdo retrátil (`#222`), cabeçalho compacto em turquesa escuro, cards de indicadores, tabela/cards responsivos, painel de Dashboards e janelas modais em Bootstrap 5.3.
- **`styles.css`:** Folha de estilos customizada com paleta em turquesa escuro, menu lateral escuro retrátil, alertas visuais em vermelho e laranja para pendências/atrasos e alças de arrastar e soltar.
- **`app.js`:** Lógica completa de cálculos financeiros, regras de desconto, calendário de feriados nacionais e locais (Salvador/BA), gráficos com Chart.js, ordenação, reordenação manual (drag and drop), parcelamento de assinaturas e exportação.

---

## Funcionalidades

- **Interface Responsiva com Menu Lateral Retrátil:** Navegação principal posicionada à esquerda com opção de expandir ou recolher aos ícones no desktop e gaveta deslizante no celular, além de barra superior compacta com seletor de mês/ano e status do período.
- **Dashboards de Gastos Mensais & Contas de Consumo:** Tela analítica dedicada com gráficos de evolução mensal, distribuição por categoria e tabela comparativa calculando o percentual de aumento ou redução entre meses para contas classificadas como consumo.
- **Alternância entre Tabela e Cards:** Alterne livremente entre a visão completa em tabela ou cartões individuais por conta (`Cards` / `Tabela`), com edição rápida de valores e status.
- **Filtros Numéricos nos Lançamentos:** Campos monetários e de dias/parcelas aceitam exclusivamente entradas numéricas válidas, evitando erros de digitação ou formatação.
- **Ordenação e Reordenação Manual:** Ordene lançamentos clicando nos cabeçalhos das colunas (`Venc.`, `Conta`, `Categoria`, `Valor Cheio`, `A Pagar`, `Valor Pago`, `Status`) ou reordene manualmente arrastando pelo ícone de três pontos.
- **Status Inteligentes e Alertas Visuais:** Contas pendentes e atrasadas recebem destaque imediato em laranja e vermelho; lançamentos sem dia de vencimento definido exibem automaticamente o status `Sem status`.
- **Ajuste Automático para Próximo Dia Útil:** Vencimentos que caem em sábados, domingos ou feriados (nacionais fixos, móveis como Carnaval/Páscoa/Corpus Christi e feriados da Bahia/Salvador) são ajustados automaticamente ao salvar para o próximo dia útil.
- **Sistema Flexível de Descontos:**
  - Informe o **Valor Cheio / Integral (R$)** e configure descontos em **Percentual (%)** ou **Valor Fixo (R$)**.
  - Escolha entre **Desconto sem requisito (sempre aplicado)** ou **Apenas se pagar até o vencimento** (validado pela data efetiva de pagamento).
- **Regras de Recorrência e Rateio:**
  - *Composto no Aluguel:* Exibe itens discriminados (como Condomínio e IPTU) sem duplicar o valor na soma geral.
  - *Rateio 50%:* Informa o valor total do boleto e calcula automaticamente a sua cota de 50% (combinável com descontos).
  - *Eventual:* Contas sem frequência fixa mensal (como gás de cozinha).
- **Painel Separado de Streaming & Assinaturas (no Cartão):** Acompanha assinaturas recorrentes ou parceladas por número de meses (`parcela atual / total de meses`), investimento mensal, projeção anual (12x) e representatividade percentual nas faturas dos cartões, sem somar em duplicidade.
- **Ciclo Mensal (`Fechar Mês` e `Novo Mês`):** Congela o histórico de meses encerrados e cria a planilha do mês seguinte herdando valores, ordem, regras de desconto e avançando automaticamente as parcelas de streaming.
- **Exportação Instantânea:** Baixe o relatório do mês (ou o histórico completo) em **Excel (`.xlsx`)**, **PDF (`.pdf`)** ou **Texto estruturado (`.txt`)**.

---

## Privacidade e Armazenamento

- Todos os lançamentos, valores, classificações de consumo e preferências ficam salvos exclusivamente no navegador do próprio dispositivo (`localStorage`).
- Nenhuma credencial, URL privada ou configuração externa é exibida na interface pública.

---

## Como Usar

1. Mantenha os arquivos `index.html`, `styles.css` e `app.js` na mesma pasta raiz do repositório e acesse pelo GitHub Pages (ou abra `index.html` diretamente no navegador).
2. Utilize **Nova Conta** para cadastrar despesas mensais, rateios ou contas de consumo (marcando a opção de conta de consumo quando desejar acompanhar a variação percentual).
3. Acesse **Dashboards** no menu lateral ou na barra superior para comparar a evolução dos gastos mensais e o percentual de aumento nas contas de consumo.
4. Ao encerrar o ciclo do mês, clique em **Fechar Mês** no menu lateral e utilize **Novo Mês** para gerar o período seguinte.

---

## Instalar como App no Celular ou Computador

- **Android (Chrome):** Abra o link do GitHub Pages, toque no menu de três pontos e selecione **Adicionar à tela inicial** ou **Instalar aplicativo**.
- **iPhone / iPad (Safari):** Abra o link no Safari, toque em **Compartilhar** e selecione **Adicionar à Tela de Início**.
- **Computador (Chrome / Edge):** Clique no ícone de instalação na barra de endereços ou em **Menu > Instalar aplicativo**.

---

## Tecnologias Utilizadas

- HTML5, CSS3 e Vanilla JavaScript (ES6+)
- [Bootstrap 5.3](https://getbootstrap.com/), [Bootstrap Icons](https://icons.getbootstrap.com/) e [Font Awesome Free](https://fontawesome.com/)
- [Chart.js](https://www.chartjs.org/) para gráficos interativos no Dashboard
- [SheetJS (xlsx)](https://sheetjs.com/) para geração de planilhas Excel
- [jsPDF + AutoTable](https://github.com/parallax/jsPDF) para geração de relatórios em PDF