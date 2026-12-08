# Organizador de Contas a Pagar & Assinaturas

Aplicação web leve, modular e responsiva (HTML5 + CSS3 + **Bootstrap 5.3** + JavaScript) para controle financeiro mensal de contas fixas, variáveis, cartões de crédito e assinaturas de streaming, com suporte a **regras de desconto**, prorrogação automática para **próximo dia útil em fins de semana e feriados**, fechamento de ciclo mensal, exportação multiformato e sincronização opcional com o **Google Sheets**.

**Acesso Web:** `https://andersontribal.github.io/organizador-contas/`

---

## Estrutura do Projeto

- **`index.html`:** Estrutura semântica da aplicação, menu lateral esquerdo retrátil, cards de indicadores, tabela/cards responsivos e janelas modais em Bootstrap 5.3.
- **`styles.css`:** Folha de estilos customizada com paleta em turquesa escuro, alertas visuais em vermelho e laranja para pendências/atrasos, suporte ao menu lateral recolhível e alças de arrastar e soltar.
- **`app.js`:** Lógica completa de cálculos financeiros, regras de desconto, calendário de feriados nacionais e locais (Salvador/BA), ordenação, reordenação manual (drag and drop), parcelamento de assinaturas, exportação e integração com Google Sheets.

---

## Funcionalidades

- **Interface Responsiva com Menu Lateral Retrátil:** Navegação principal posicionada à esquerda com opção de expandir ou recolher aos ícones no desktop e gaveta deslizante no celular, além de barra superior compacta apenas com ícones em telas estreitas.
- **Alternância entre Tabela e Cards:** Alterne livremente entre a visão completa em tabela ou cartões individuais por conta (`Cards` / `Tabela`), com edição rápida de valores e status.
- **Ordenação e Reordenação Manual:** Ordene lançamentos clicando nos cabeçalhos das colunas (`Venc.`, `Conta`, `Categoria`, `Valor Cheio`, `A Pagar`, `Valor Pago`, `Status`) ou reordene manualmente arrastando pelo ícone de três pontos.
- **Alertas Visuais de Pendência e Atraso:** Contas pendentes e atrasadas recebem destaque imediato em laranja e vermelho tanto nos indicadores superiores (KPIs) quanto nas linhas e cartões.
- **Prorrogação Automática para Próximo Dia Útil:** Vencimentos que caem em sábados, domingos ou feriados (nacionais fixos, móveis como Carnaval/Páscoa/Corpus Christi, feriados da Bahia/Salvador e feriados personalizados) são prorrogados automaticamente para o próximo dia útil.
- **Sistema Flexível de Descontos:**
  - Informe o **Valor Cheio / Integral (R$)** e configure descontos em **Percentual (%)** ou **Valor Fixo (R$)**.
  - Escolha entre **Desconto sem requisito (sempre aplicado)** ou **Apenas se pagar até o vencimento** (validado pela data efetiva de pagamento considerando a prorrogação de dia útil).
- **Regras de Recorrência e Rateio:**
  - *Composto no Aluguel:* Exibe itens discriminados (como Condomínio e IPTU) sem duplicar o valor na soma geral.
  - *Rateio 50%:* Informa o valor total do boleto e calcula automaticamente a sua cota de 50% (combinável com descontos).
  - *Eventual:* Contas sem frequência fixa mensal (como gás de cozinha).
- **Painel Separado de Streaming & Assinaturas (no Cartão):** Acompanha assinaturas recorrentes ou parceladas por número de meses (`parcela atual / total de meses`), investimento mensal, projeção anual (12x) e representatividade percentual nas faturas dos cartões, sem somar em duplicidade.
- **Ciclo Mensal (`Fechar Mês` e `Novo Mês`):** Congela o histórico de meses encerrados e cria a planilha do mês seguinte herdando valores, ordem, regras de desconto e avançando automaticamente as parcelas de streaming.
- **Exportação Instantânea:** Baixe o relatório do mês (ou o histórico completo) em **Excel (`.xlsx`)**, **PDF (`.pdf`)** ou **Texto estruturado (`.txt`)**.
- **Integração Segura com Google Sheets:** Sincroniza cada mês em uma aba própria da sua planilha via Google Apps Script.

---

## Privacidade e Segurança

- Todos os lançamentos, valores, feriados personalizados e configurações ficam salvos exclusivamente no navegador do seu dispositivo (`localStorage`) e na sua planilha privada do Google Sheets.
- Nenhuma credencial, token ou URL privada do Google Apps Script fica exposta no código-fonte público do repositório.

---

## Como Usar e Conectar ao Google Sheets

1. Mantenha os arquivos `index.html`, `styles.css` e `app.js` na mesma pasta raiz do repositório e acesse pelo GitHub Pages (ou abra `index.html` no navegador).
2. Clique em **Config. Sheets** no menu lateral esquerdo (ou em **Sheets** na barra superior).
3. Na sua planilha do Google Sheets, acesse **Extensões > Apps Script**, cole o script conector exibido no modal de configuração e implante como **App da Web** (*Executar como: Eu* / *Quem pode acessar: Qualquer pessoa*).
4. Cole a URL `/exec` gerada dentro de **Config. Sheets** no aplicativo (ela ficará salva localmente no seu aparelho) e clique em **Sincronizar**.

---

## Instalar como App no Celular ou Computador

- **Android (Chrome):** Abra o link do GitHub Pages, toque no menu de três pontos e selecione **Adicionar à tela inicial** ou **Instalar aplicativo**.
- **iPhone / iPad (Safari):** Abra o link no Safari, toque em **Compartilhar** e selecione **Adicionar à Tela de Início**.
- **Computador (Chrome / Edge):** Clique no ícone de instalação na barra de endereços ou em **Menu > Instalar aplicativo**.

---

## Tecnologias Utilizadas

- HTML5, CSS3 e Vanilla JavaScript (ES6+)
- [Bootstrap 5.3](https://getbootstrap.com/) e [Bootstrap Icons](https://icons.getbootstrap.com/)
- [SheetJS (xlsx)](https://sheetjs.com/) para geração de planilhas Excel
- [jsPDF + AutoTable](https://github.com/parallax/jsPDF) para geração de relatórios em PDF
- [Google Apps Script](https://developers.google.com/apps-script) para integração com Google Sheets