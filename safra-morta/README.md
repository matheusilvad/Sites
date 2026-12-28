# Safra Morta

Jogo 3D em primeira pessoa, na horizontal, de sobrevivência com RPG: seis salas, cada uma com zumbis de nível mais alto.

Abra `index.html` no navegador (não precisa instalar nada). Funciona com teclado e mouse ou com toque.

| Arquivo | O que tem |
| --- | --- |
| `js/salas.js` | Salas, hordas, níveis dos zumbis, luz e cenário (`SALAS`) |
| `js/corpos.js` | Corpos e atributos dos zumbis (`TIPOS`) e mãos do jogador |
| `js/armas.js` | Modelos e atributos das armas (`ARMAS`) |
| `js/jogo.js` | Motor, regras de RPG (`CLASSES`, `PERKS`), controles e interface |
| `js/util.js` | Texturas geradas por código, céu e névoa |
| `js/som.js` | Sons sintetizados |
| `vendor/three.bundle.js` | three.js 0.180.0 (licença MIT) com os passes de pós-processamento |

O progresso é salvo no navegador, no começo de cada sala.
