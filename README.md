# Organizador de Contas a Pagar & Assinaturas

Aplicação web leve e responsiva (single-file HTML + **Bootstrap 5.3** + JavaScript) para controle financeiro mensal de contas fixas, variáveis, cartões de crédito e assinaturas de streaming, com suporte a **regras de desconto**, fechamento de ciclo mensal, exportação multiformato e sincronização opcional com o **Google Sheets**.

**Acesso Web:** `https://andersontribal.github.io/organizador-contas/`

---

## Funcionalidades

- **Interface Responsiva em Bootstrap 5.3:** Cards de indicadores (KPIs), tabela interativa com edição direta na linha, etiquetas de status e janelas modais organizadas.
- **Gestão Completa de Contas (CRUD):** Adicione, edite valores diretamente na tabela ou no formulário completo, marque como pago e exclua contas a qualquer momento.
- **Sistema Flexível de Descontos:**
  - Informe o **Valor Cheio / Integral (R$)** e configure descontos em **Percentual (%)** ou **Valor Fixo (R$)**.
  - Escolha entre **Desconto sem requisito (sempre aplicado)** ou **Apenas se pagar até o vencimento** (como desconto de pontualidade na mensalidade escolar ou condomínio).
  - Validação automática pela **Data Efetiva do Pagamento** comparada ao dia de vencimento do mês.
- **Regras de Recorrência e Rateio:**
  - *Composto no Aluguel:* Exibe itens discriminados (como Condomínio e IPTU) sem duplicar o valor na soma geral.
  - *Rateio 50%:* Informa o valor total do boleto e calcula automaticamente a sua cota de 50% (combinável com descontos).
  - *Eventual:* Contas sem frequência fixa mensal (como gás de cozinha).
- **Painel Separado de Streaming (no Cartão):** Acompanha o investimento mensal, a projeção anual (12x) e a representatividade percentual dentro das faturas dos cartões, sem somar em duplicidade.
- **Ciclo Mensal (`Fechar Mês` e `Novo Mês`):** Congela o histórico de meses encerrados e cria a planilha do mês seguinte herdando valores e regras de desconto.
- **Exportação Instantânea:** Baixe o relatório do mês (ou o histórico completo) em **Excel (`.xlsx`)**, **PDF (`.pdf`)** ou **Texto estruturado (`.txt`)**.
- **Integração Segura com Google Sheets:** Sincroniza cada mês em uma aba própria da sua planilha via Google Apps Script (`Valor Cheio`, `Desconto`, `Valor Final`, `Data de Pagamento` e `Streamings`).

---

## Privacidade e Segurança

- Todos os lançamentos, valores e configurações ficam salvos exclusivamente no navegador do seu dispositivo (`localStorage`) e na sua planilha privada do Google Sheets.
- Nenhuma credencial, token ou URL privada do Google Apps Script fica exposta no código-fonte público do repositório.

---

## Como Usar e Conectar ao Google Sheets

1. Acesse o aplicativo publicado no GitHub Pages (ou abra `index.html` no navegador).
2. Clique em **Config. Sheets** na barra superior.
3. Na sua planilha do Google Sheets, acesse **Extensões > Apps Script**, cole o script conector exibido no modal de configuração e implante como **App da Web** (*Executar como: Eu* / *Quem pode acessar: Qualquer pessoa*).
4. Cole a URL `/exec` gerada dentro de **Config. Sheets** no aplicativo (ela ficará salva localmente no seu aparelho) e clique em **Sincronizar**.

---

## Instalar como App no Celular ou Computador

- **Android (Chrome):** Abra o link do GitHub Pages, toque no menu `⋮` e selecione **Adicionar à tela inicial** ou **Instalar aplicativo**.
- **iPhone / iPad (Safari):** Abra o link no Safari, toque em **Compartilhar** e selecione **Adicionar à Tela de Início**.
- **Computador (Chrome / Edge):** Clique no ícone de instalação na barra de endereços ou em **Menu > Instalar aplicativo**.

---

## Tecnologias Utilizadas

- HTML5 e Vanilla JavaScript (ES6+)
- [Bootstrap 5.3](https://getbootstrap.com/) e [Bootstrap Icons](https://icons.getbootstrap.com/)
- [SheetJS (xlsx)](https://sheetjs.com/) para geração de planilhas Excel
- [jsPDF + AutoTable](https://github.com/parallax/jsPDF) para geração de relatórios em PDF
- [Google Apps Script](https://developers.google.com/apps-script) para integração com Google Sheets
