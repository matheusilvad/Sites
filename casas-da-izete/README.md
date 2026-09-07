# Casas da Izete — protótipo de apresentação

Site estático (HTML/CSS/JS puro, sem build) para apresentar à proprietária como referência
visual e de estrutura de conteúdo. Baseado no roteiro de páginas do site
[pousadadocapao.com.br](https://www.pousadadocapao.com.br/), adaptado para a Casas da Izete,
em Lençóis, Bahia.

## Como visualizar

Abra `index.html` diretamente no navegador, ou sirva a pasta com qualquer servidor estático:

```bash
cd casas-da-izete
python3 -m http.server 8080
# depois acesse http://localhost:8080
```

## Estrutura

```
casas-da-izete/
├── index.html              Home
├── acomodacoes.html         4 tipos de quarto
├── a-casa-e-a-izete.html    História da Izete e da casa
├── antes-de-chegar.html     Regras, cancelamento, idiomas, FAQ completo
├── passeios-e-regiao.html   Trilhas/cachoeiras + mapa
├── contato.html             WhatsApp, mapa, dados de contato
└── assets/
    ├── css/style.css
    ├── js/main.js
    └── img/                 (vazio — ver "Fotos" abaixo)
```

## O que é placeholder e precisa ser substituído

Este é um protótipo de apresentação — **nada abaixo é dado real da pousada**. Antes de publicar
de verdade, revisar e substituir:

- **Fotos** — todas as imagens estão como blocos `.photo-slot` com legenda (`data-caption`)
  no lugar de `<img>`. Assim que as fotos reais chegarem, é só trocar o `<div class="photo-slot" ...>`
  por `<img src="assets/img/arquivo.jpg" alt="...">` no mesmo lugar.
- **Número de WhatsApp** — está fixo em `assets/js/main.js` (`WHATSAPP_NUMBER`), atualmente um
  número de exemplo (`5575999999999`).
- **Preços** — valores "a partir de" em `index.html` e `acomodacoes.html` são fictícios.
- **Depoimentos** — os 3 depoimentos da Home são ilustrativos, sem nomes reais. Trocar por
  avaliações reais do Google, com autorização dos hóspedes.
- **E-mail, endereço e CNPJ** — em `contato.html` e nos rodapés, marcados como exemplo/"a definir".
- **Link do Google Business Profile** — placeholder (`#`) em todas as páginas.
- **Mapa** — embed genérico centralizado em "Lençóis, BA"; trocar pelo endereço exato da pousada.
- **Política de cancelamento** e **regras da casa** (`antes-de-chegar.html`) — redigidas como
  proposta plausível; precisam ser validadas e ajustadas pela proprietária.
- **Nomes e descrições dos quartos** — Sempre-Vivas, Garimpo, Cachoeira e Quintal são sugestões
  de nomenclatura; ajustar conforme a configuração real dos quartos da pousada.

Um selo "Protótipo de apresentação" fica fixo no canto superior esquerdo de cada página como
lembrete visual — remover antes de publicar a versão final.
