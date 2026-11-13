# Documentação Técnica — Project Anna

## 1. Visão Geral do Projeto
**Project Anna** é um jogo 2D de aventura top-down em estilo pixel art construído com **HTML5**, **CSS3**, **JavaScript (ES Modules)** e o motor **Kaboom.js `3000.1.17`** (carregado via CDN).
O jogador controla **Anna** em sua jornada até a **UNICEPLAC** para realizar a prova antes que o tempo acabe, desviando de ônibus e nuvens de sono, gerenciando o cronômetro de campanha, interagindo com NPCs e, opcionalmente, coletando **3 coxinhas secretas** para desbloquear o final alternativo.

- **Resolução lógica do canvas:** `1280 × 720` (proporção `16:9`), grade de `16 × 9` células de `80 px`.
- **Arquitetura:** Módulos ES nativos sem bundler, servidos diretamente por HTTP estático.

---

## 2. Estrutura de Diretórios e Arquivos

```text
Project Anna/
├── index.html                  # Página principal e carregamento de js/main.js
├── css/
│   └── style.css               # Layout responsivo 16:9 (#game-wrapper, #game-canvas)
├── js/
│   ├── main.js                 # Inicialização do Kaboom, carregamento de assets, menu, quiz, gameover
│   ├── config.js               # Constantes globais, paleta, dados das fases, perguntas do quiz e cutscenes
│   ├── state.js                # Estado global da campanha, coxinhas, progresso de mortes e transições
│   ├── audio.js                # AudioManager (BGM, SFX, volume, mute e estado da Kelly no HUD)
│   ├── dialogs.js              # Dados de NPCs (Kelly, Mateus, Augusto), falas e dicas secretas
│   ├── level.js                # Motor reutilizável de fases, HUD unificado, colisões e câmeras
│   ├── fase0.js                # Cena introdutória (Casa/Quarto da Anna)
│   └── cutscenes.js            # Cutscenes narrativa normal/secreta e telas finais oficiais
├── assets/
│   ├── audio/                  # Trilhas e efeitos sonoros (bgm_jogo, sfx_*)
│   ├── fonts/                  # DejaVuSansMono.ttf + licença
│   ├── sprites/                # Sprites pixel art da Anna, NPCs, ônibus, nuvens, relógio, coxinha
│   ├── svg/                    # Fontes editáveis SVG (HUD, quiz, cenários, sprites)
│   └── ui/                     # Artes oficiais de Menu, HUD, Quiz, Game Over e Finais
└── docs/
    └── DOCUMENTACAO_TECNICA_PROJECT_ANNA.md
```

---

## 3. Fluxo da Campanha e Máquina de Cenas

```text
menu ──▶ fase0 ──▶ casa ──▶ rua ──▶ rua_final ──▶ chegada_uniceplac ──▶ quiz
                                                                         │
          ┌────────────────── Errou questão ─────────────────────────────┤
          ▼                                                              │
       gameover (Game_Over_Prova.png)                                    │
                                                                         │
          ┌──── Acertou 3/3 (< 3 coxinhas) ──────────────────────────────┤
          ▼                                                              │
   cutscene_normal ──▶ ending_normal (Vitoria.png)                       │
                                                                         │
          └──── Acertou 3/3 (3/3 coxinhas) ──────────────────────────────┘
          ▼
   cutscene_secreta ──▶ ending_secreto (Final_Alternativo_Coxinhas.png)
```

---

## 4. Módulos JavaScript

### `js/config.js`
Centraliza todas as constantes e dados estáticos:
- **Dimensões:** `GAME_WIDTH = 1280`, `GAME_HEIGHT = 720`, `GRID_SIZE = 80`, `COLS = 16`, `ROWS = 9`, `ANNA_SPRITE_SIZE = 52`.
- **Regras de tempo:** `CAMPAIGN_TIME_LIMIT = 60` s, `LEVEL_COMPLETE_BONUS = 8` s, `CLOCK_TIME_PENALTY = 7` s.
- **Paleta:** `PALETTE` (cores RGB usadas em textos, fundos e destaques).
- **`LEVELS`:** Configuração das 3 fases de ação (`casa`, `rua`, `rua_final`), incluindo pistas, velocidades, obstáculos, posição inicial da Anna, meta e posição da coxinha secreta.
- **`QUIZ_QUESTIONS`:** 3 perguntas oficiais da prova da UNICEPLAC com alternativas `A`, `B`, `C` e índice da resposta correta.
- **`CUTSCENES`:** Roteiros de diálogos de `cutscene_normal` e `cutscene_secreta`.

### `js/state.js`
Gerencia o estado persistente entre cenas durante uma campanha:
- `FIRST_CAMPAIGN_SCENE = "fase0"`, `LEVEL_ORDER = ["casa", "rua", "rua_final"]`, `UNICEPLAC_ARRIVAL_SCENE = "chegada_uniceplac"`.
- `campaign`: armazena `timeRemaining`, `coxinhas` (mapa por fase), `currentLevel`, etc.
- **Funções de coxinha:** `collectCoxinha(levelId)`, `isCoxinhaCollected(levelId)`, `getCollectedCoxinhaCount()`, `hasAllCoxinhas()` (retorna `true` somente quando todas as 3 coxinhas foram coletadas).
- **Reinício e navegação:** `resetCampaign()`, `sceneAfter(currentScene)`.
- **Progressão de mortes e dicas:** `deathProgress`, `registerDeathAndPrepareDialog(reason)`, `consumePendingDialog()`, `resetDeathProgressForTests()`.

### `js/audio.js`
Implementa a classe `AudioManager` (instância única exportada `audio`):
- Gerencia `bgm_jogo` (loop contínuo) e efeitos (`sfx_onibus`, `sfx_sono`, `sfx_relogio`, `sfx_vitoria`, `sfx_coxinha`).
- Controle de volume (`0–100%`) e mute global pela tecla `M`.
- `getKellyState()` retorna o estado emocional da Kelly no HUD (`vigorosa`, `normal`, `triste`) conforme o volume/mute.

### `js/dialogs.js`
Define os NPCs (`NPCS`: Kelly, Mateus, Augusto), `rollNpcOrientations()`, marcos de dicas (`HINT_MILESTONES`), diálogos padrão (`COMMON_DIALOGS`) e pistas secretas da prova (`SECRET_EXAM_HINTS`).

### `js/level.js`
Motor reutilizável de fases (`registerLevel`) e HUD unificado:
- Renderiza o cenário, faixas de tráfego, ônibus, nuvens de sono, relógios (penalidade de `-7s`) e coxinhas secretas.
- Controla movimentação da Anna (setas / `WASD`), colisões e transição para `gameover` com `reason` e `enemyType` específicos.
- Exibe o HUD superior com os ícones de **Kelly** (áudio), **Mateus** (tempo restante: calmo / impaciente / alarme) e **Augusto** (progresso de coxinhas).

### `js/fase0.js`
Cena introdutória `fase0`: quarto/casa da Anna antes do início da corrida cronometrada.

### `js/cutscenes.js`
Registra as cenas narrativas e finais (`registerCutscenesAndEndings`):
- `addSceneFadeIn(k, duration)`: transição suave de entrada sem alterar layout.
- `cutscene_normal` -> `ending_normal`: exibe `assets/ui/endings/Vitoria.png` em tela cheia proporcional (`1672×941` centralizado em `1280×720`), sem revelar a mecânica secreta das coxinhas.
- `cutscene_secreta` -> `ending_secreto`: integra `assets/ui/endings/Final_Alternativo_Coxinhas.png` na cutscene e na tela final secreta.
- Ambas as telas finais oferecem botão **JOGAR NOVAMENTE** funcional por mouse e teclado (`Enter` / `Espaço`) e respeitam a tecla `M` de mute.

### `js/main.js`
Ponto de entrada principal:
- Carrega todos os sprites, fontes (`DejaVuSansMono`) e áudios no Kaboom.js `3000.1.17`.
- Registra as cenas `menu`, `chegada_uniceplac`, `quiz` e `gameover`.
- **Menu:** arte oficial, botão **INICIAR**, controle de volume/mute.
- **Quiz:** interface oficial da prova da UNICEPLAC (`fundo_prova.png`), seleção por mouse e teclado (`A`/`B`/`C`, setas, `Enter`). Acertar as 3 questões leva à cutscene correspondente (`hasAllCoxinhas()` decide entre secreta e normal); errar qualquer questão leva imediatamente a `gameover` com `reason: "quiz_failed"` (`Game_Over_Prova.png`).
- **Game Over:** exibe a arte correspondente ao motivo da derrota (`Game_Over_Onibus.png`, `Game_Over_Sono.png`, `Game_Over_Tempo.png`, `Game_Over_Prova.png`) com botão **TENTAR NOVAMENTE** funcional por mouse e teclado.

---

## 5. Como Executar Localmente
Por usar ES Modules (`type="module"`), o projeto deve ser servido via servidor HTTP local (não `file://`):

```bash
python -m http.server 5501 --bind 127.0.0.1
```

Acesse `http://127.0.0.1:5501/index.html` no navegador.
