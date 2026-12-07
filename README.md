# 💰 Organizador de Contas a Pagar & Assinaturas

Aplicação web leve (single-file HTML + Tailwind CSS + JavaScript) para controle financeiro mensal de contas fixas, variáveis, cartões de crédito e assinaturas de streaming, com suporte a fechamento de ciclo mensal, exportação multiformato e sincronização opcional com o **Google Sheets**.

## ✨ Funcionalidades

- **Gestão Completa de Contas (CRUD):** Adicione, edite valores inline ou em modal, marque como pago e exclua contas a qualquer momento.
- **Regras Inteligentes:**
  - *Composto no Aluguel:* Exibe itens discriminados (como Condomínio e IPTU) sem duplicar o valor na soma geral.
  - *Rateio 50%:* Informa o valor total do boleto e calcula automaticamente a sua cota de 50%.
  - *Eventual:* Contas sem frequência fixa mensal (ex.: gás de cozinha).
- **Painel Separado de Streaming (no Cartão):** Acompanha o investimento mensal e a projeção anual (12x) em serviços de streaming sem somar em duplicidade com as faturas dos cartões.
- **Ciclo Mensal (`Fechar Mês` e `Novo Mês`):** Congela o histórico de meses encerrados e cria a planilha do mês seguinte herdando as contas recorrentes.
- **Exportação Instantânea:** Baixe o relatório do mês (ou histórico completo) em **Excel (`.xlsx`)**, **PDF (`.pdf`)** ou **Texto estruturado (`.txt`)**.
- **Integração Segura com Google Sheets:** Sincroniza cada mês em uma aba própria da sua planilha via Google Apps Script.

## 🔒 Privacidade e Segurança

- Todos os valores e configurações ficam salvos localmente no navegador (`localStorage`) e na sua planilha pessoal do Google Sheets.
- Nenhuma credencial ou URL privada fica chumbada no código-fonte público.

## 🚀 Como Usar e Conectar ao Google Sheets

1. Abra o aplicativo no navegador (ou publique via **GitHub Pages** / **Netlify**).
2. Clique em **Config. Sheets** no menu superior.
3. Na sua planilha do Google Sheets, acesse **Extensões > Apps Script**, cole o script conector exibido no aplicativo e implante como **App da Web** (*Executar como: Eu* / *Quem pode acessar: Qualquer pessoa*).
4. Cole a URL `/exec` gerada dentro de **Config. Sheets** no aplicativo e clique em **Sincronizar**.

## 🛠️ Tecnologias Utilizadas

- HTML5 & Vanilla JavaScript (ES6+)
- [Tailwind CSS](https://tailwindcss.com/) (via CDN)
- [Font Awesome](https://fontawesome.com/)
- [SheetJS (xlsx)](https://sheetjs.com/) para geração de planilhas Excel
- [jsPDF + AutoTable](https://github.com/parallax/jsPDF) para geração de relatórios em PDF
