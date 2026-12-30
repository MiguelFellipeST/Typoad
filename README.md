# Typoad - Um sapo de estimação para o VS Code

> 🇺🇸 **English summary**
>
> **Typoad** is a virtual pet that lives in the VS Code sidebar. Every letter you type falls into the toad's mouth, and it grows from egg to tadpole and adult toad as it eats. It also reacts to your code: it gets sad when errors show up, celebrates when you fix them and falls asleep when you stop.
>
> **Tech:** JavaScript · VS Code Extension API · Canvas 2D · HTML / CSS
>
> **[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=MiguelFSTeixeira.typoad)**

## Descrição do Projeto
O **Typoad** (*type* + *toad*) é uma extensão para o Visual Studio Code, idealizada por Miguel Fellipe de Souza Teixeira, que coloca um sapo de estimação em pixel art na barra lateral do editor.

As letras digitadas caem na boca do sapo, que mastiga, engole e cresce conforme o usuário programa. 

## Demonstração
<div align="center">
  <img src="docs/demo.gif" alt="Sapo comendo as letras digitadas" width="280">
</div>

### Cores
<div align="center">
  <img src="docs/cores.png" alt="As dez cores do Typoad, do ovo ao sapo" width="100%">
</div>

## Funcionalidades Principais
A extensão inclui as seguintes mecânicas e recursos implementados:

* **Alimentação por Digitação:** Cada letra digitada cai do topo do painel. O sapo abre a boca, mastiga e engole.
* **Evolução:** O sapo passa por três fases conforme a quantidade de letras digitadas. O embrião se forma dentro do ovo em oito etapas, até o ovo rachar.
* **Reação ao Código:** Fica triste quando aparecem erros, comemora quando eles são corrigidos e pula quando um arquivo é salvo.
* **Interação:** Receber carinho, ser arrastado e solto, buscar a bolinha e, depois de nascer, pegar moscas com a língua.
* **Cores:** São dez cores para escolher, e elas valem do ovo ao sapo.
* **Rotina:** Dorme após 5 minutos sem atividade e sugere uma pausa após 50 minutos seguidos de programação.
* **Blocos de Texto (opcional):** Com a opção ligada, o sapo come os textos colados com `Ctrl+V` a mordidas, e cada colagem vale até 500 letras.
* **Proteção contra Trapaça:** Com os blocos desligados, colar um texto vale no máximo 5 letras, e segurar uma tecla para de contar depois de 6 repetições.
* **Privacidade:** O texto digitado não é salvo nem enviado para a internet. Somente a contagem de letras fica guardada.

| Fase | Letras digitadas |
| --- | --- |
| Ovo | 0 |
| Girino | 500 |
| Sapo | 1.000 |

## Arquitetura do Sistema

### Componentes Principais
* **src/extension.js:** Ponto de entrada. Escuta os eventos do editor, salva o progresso e envia as informações para o painel.
* **src/state.js:** Regras do jogo: fases, comida, humor, energia e moscas. Não depende do VS Code, o que permite testar separadamente.
* **src/artes.js:** Lista de todas as artes e leitura dos arquivos PNG.
* **media/pet.js:** Desenho e animação do sapo, física, letras caindo e controle do mouse.
* **media/pet.css:** Visual do painel, com as cores do tema do VS Code.
* **media/sprites/:** Pasta das artes finais e do `ajustes.json`, que define a posição da boca em cada fase.
* **media/fontes/:** Fonte Minecraft e o complemento com as letras acentuadas.
* **tools/:** Script que gera as cores do sapo.

## Design
**Toda a arte do bicho e do cenário foi desenvolvida por Miguel Teixeira.**

São apenas **16 imagens** no jogo base: 12 sprites do bicho, 2 da mosca e 2 de cenário. Cada cor extra usa mais 12 sprites. Respiração, pulo, piscada, mastigação e outros movimentos são feitos por código, deslocando e esticando os pixels.

A fonte **Minecraft** é de Craftron Gaming ([DaFont](https://www.dafont.com/minecraft.font)). Este projeto não tem ligação com a Mojang ou a Microsoft.

## Tecnologias Utilizadas
* **Linguagem de Programação:** JavaScript (Node.js)
* **Plataforma:** VS Code Extension API
* **Front-end:** HTML5 / CSS3 / Canvas 2D

## Instalação e Execução

### 1. Instalar pela loja
1. No VS Code, abra **Extensões** (`Ctrl+Shift+X`) e procure por **Typoad**.
2. Clique em **Instalar**.
3. Abra o **Explorer** (`Ctrl+Shift+E`) e procure a seção **Typoad**.

Também dá para instalar pela [página na loja](https://marketplace.visualstudio.com/items?itemName=MiguelFSTeixeira.typoad). As atualizações chegam sozinhas por lá.

### 2. Rodar o código
Não há dependências para instalar. Baixe o repositório, abra a pasta no VS Code e aperte **F5**. Para rodar os testes, execute:

```bash
npm test
```

### 3. Configurações
A cor, o tamanho e o nome são trocados pelos ícones no topo do painel. Nas configurações do VS Code, também dá para ligar os blocos de texto, desligar as falas e mudar o aviso de pausa.

## Autor
* Miguel Fellipe de Souza Teixeira

---
*Projeto pessoal, 2026.*
