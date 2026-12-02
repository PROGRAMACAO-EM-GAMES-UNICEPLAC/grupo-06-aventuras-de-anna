// Project Anna — js/fase0.js
// Fase 0: Corredor da casa (etapa introdutória pacífica, sem obstáculos, inimigos ou coxinhas).
// Integra o cenário Casa_Completa_Alta_Qualidade, a HUD padrão com cronômetro pausado em 60s,
// os 3 NPCs (Augusto, Kelly e Mateus) com orientações aleatórias na Sala de Jantar e a janela de diálogo.

import { GAME_WIDTH, GAME_HEIGHT, CAMPAIGN_TIME_LIMIT } from "./config.js?v=6.4.0";
import { audio } from "./audio.js?v=6.4.0";
import { levelDebug, createStageHud, setupBackwardWarning } from "./level.js?v=6.4.0";
import { rollNpcOrientations } from "./dialogs.js?v=6.4.0";
import { campaign, consumePendingDialog, getCollectedCoxinhaCount, hasAllCoxinhas } from "./state.js?v=6.4.0";

// Dimensões nativas de Casa_Base.png (Mapa_Casa.json)
const CASA_MAP_WIDTH = 3741;
const CASA_MAP_HEIGHT = 3416;
const CASA_SCALE = GAME_WIDTH / CASA_MAP_WIDTH; // ~0.342155 (encaixa 3741px em 1280px sem distorção)
const CASA_WORLD_HEIGHT = CASA_MAP_HEIGHT * CASA_SCALE; // ~1168.8px

// Escala visual dos personagens na Fase 0 (proporção 1:1 preservada a partir do quadro 52x52px).
// Com 88x88px, a silhueta visível (~32x81px) fica proporcional às portas/móveis e 100% dentro do corredor (112px).
export const FASE0_CHAR_SIZE = 88;

// Coordenadas nativas do corredor (Mapa_Casa.json / Corredor/Design.md):
// - Paredes laterais: esquerda [1645..1708], direita [2035..2098]
// - Piso de madeira livre: x=[1708..2035], y=[80..2747] (passagem_superior=[0..80], passagem_inferior=[2747..2797])
// Com FASE0_CHAR_SIZE = 88px (equivalente a 257.2px no mapa nativo; silhueta visível = 99.1x237.3px):
// - Em CORRIDOR_CENTER_X (1871.5), o quadro 88x88 ocupa x=[1742.9..2000.1] (>34px de folga das paredes)
// - Em CORRIDOR_START_Y (2600), o quadro 88x88 ocupa y=[2471.4..2728.6] (pés em 2718.7, 100% acima da soleira inferior em 2747)
// - Em CORRIDOR_EXIT_Y (220), o quadro 88x88 ocupa y=[91.4..348.6] (topo em 91.4, 100% abaixo da passagem superior em 80)
const CORRIDOR_BOUNDS = {
  floorMinX: 1708 * CASA_SCALE,
  floorMaxX: 2035 * CASA_SCALE,
  floorMinY: 80 * CASA_SCALE,
  floorMaxY: 2747 * CASA_SCALE,
};
const CORRIDOR_CENTER_X = 1871.5 * CASA_SCALE;
const CORRIDOR_START_Y = 2600 * CASA_SCALE;
const CORRIDOR_EXIT_Y = 220 * CASA_SCALE;
const ANNA_WALK_SPEED = 270; // px/s na escala da tela

// Limites geométricos internos do piso da Sala de Jantar (Mapa_Casa.json / Sala_de_Jantar/Design.md):
// - Piso creme livre de paredes: x=[2098..3612], y=[1362..1820]
// - Parede inferior da Sala de Jantar começa em y=1820 (screenY=622.7px)
// Posições nativas dos 3 NPCs na Sala de Jantar (mapY=1665 -> screenY=569.7px):
// - O quadro completo de 88x88px ocupa mapY=[1536.4..1793.6] (screenY=[525.7..613.7])
// - Os pés terminam em mapY=1783.7 (screenY=610.3px), ficando 36.3px (12.4px na tela) ACIMA da parede inferior (y=1820)
// - Espaçados horizontalmente em mapX = 2260, 2765, 3230 (~165px na tela) sem tocar paredes, planta, mesa/cadeiras ou aquário.
const DINING_ROOM_BOUNDS = {
  floorMinX: 2098 * CASA_SCALE,
  floorMaxX: 3612 * CASA_SCALE,
  floorMinY: 1362 * CASA_SCALE,
  floorMaxY: 1820 * CASA_SCALE,
};
const NPC_SLOTS = [
  { id: "augusto", mapX: 2260, mapY: 1665 },
  { id: "kelly", mapX: 2765, mapY: 1665 },
  { id: "mateus", mapX: 3230, mapY: 1665 },
];

// Efeitos zzz dos 4 bichinhos (Mapa_Casa.json / Animacao.json)
const ZZZ_SPOTS = [
  { globalX: 445.3, globalY: 2835.74, offsetMs: 0 },     // Frajola (quintal)
  { globalX: 842.68, globalY: 2252, offsetMs: 800 },     // Afonso (quarto de casal)
  { globalX: 3171.44, globalY: 3140.86, offsetMs: 1600 }, // Jorge (quintal)
  { globalX: 2598.53, globalY: 626, offsetMs: 2400 },    // Theodoro (sala de estar)
];

export function registerFase0(k, { onCompleteScene = "casa" } = {}) {
  k.scene("fase0", () => {
    let active = true;
    const pendingDialog = consumePendingDialog();
    let dialogOpen = Boolean(pendingDialog);
    const dialogReadyAt = performance.now() + 180;

    // Garante que o cronômetro global esteja cravado em 60s e pausado durante toda a Fase 0
    campaign.timeLeft = CAMPAIGN_TIME_LIMIT;
    campaign.levelId = "fase0";

    // Sorteia independentemente a orientação (costas, esquerda, direita) de cada NPC nesta entrada
    const npcOrientations = rollNpcOrientations();

    audio.playMusic();

    Object.assign(levelDebug, {
      scene: "fase0",
      levelId: "fase0",
      active: true,
      time: 0,
      hasObstacles: false,
      hasTimer: true,
      timerPaused: true,
      hasCoxinhas: false,
      coxinhasCollected: getCollectedCoxinhaCount(),
      allCoxinhas: hasAllCoxinhas(),
      charSize: FASE0_CHAR_SIZE,
      corridorBounds: CORRIDOR_BOUNDS,
      diningRoomBounds: DINING_ROOM_BOUNDS,
      npcsPresent: NPC_SLOTS.map((n) => n.id),
      npcOrientations,
      annaX: Math.round(CORRIDOR_CENTER_X),
      annaY: Math.round(CORRIDOR_START_Y),
      dialogOpen,
      activeDialog: pendingDialog ? { ...pendingDialog } : null,
    });

    // 1. Cenário completo da Casa (sem distorção, largura = 1280px, altura proporcional)
    k.add([
      k.sprite("casa_completa_base", {
        width: GAME_WIDTH,
        height: CASA_WORLD_HEIGHT,
      }),
      k.pos(0, 0),
      k.z(0),
      "casa_bg",
    ]);

    // 2. Animação zzz dos 4 bichinhos dormindo
    ZZZ_SPOTS.forEach((spot) => {
      const zzz = k.add([
        k.sprite("sono_zzz", {
          width: 40 * CASA_SCALE * 1.4,
          height: 60 * CASA_SCALE * 1.4,
        }),
        k.pos(spot.globalX * CASA_SCALE, spot.globalY * CASA_SCALE),
        k.z(3),
      ]);
      zzz.onUpdate(() => {
        const ms = k.time() * 1000 + spot.offsetMs;
        zzz.frame = Math.floor((ms % 3200) / 100);
      });
    });

    // 3. Os 3 NPCs juntos na Sala de Jantar (permanecem visíveis e com orientação estável em toda a Fase 0)
    NPC_SLOTS.forEach((slot) => {
      const chosen = npcOrientations[slot.id];
      k.add([
        k.sprite(chosen.sprite, { width: FASE0_CHAR_SIZE, height: FASE0_CHAR_SIZE }),
        k.pos(slot.mapX * CASA_SCALE, slot.mapY * CASA_SCALE),
        k.anchor("center"),
        k.z(5),
        "npc",
        `npc_${slot.id}`,
        { npcId: slot.id, orientation: chosen.orientation, spriteName: chosen.sprite },
      ]);
    });

    // 4. Anna no corredor (inicia embaixo, anda exclusivamente para cima, escala 88x88px)
    const anna = k.add([
      k.sprite("anna_costas", { width: FASE0_CHAR_SIZE, height: FASE0_CHAR_SIZE }),
      k.pos(CORRIDOR_CENTER_X, CORRIDOR_START_Y),
      k.anchor("center"),
      k.z(6),
      "player_fase0",
    ]);

    // Câmera vertical proporcional acompanhando Anna ao longo do corredor
    const MIN_CAM_Y = GAME_HEIGHT / 2;
    const MAX_CAM_Y = Math.max(MIN_CAM_Y, CASA_WORLD_HEIGHT - GAME_HEIGHT / 2);

    function syncCamera() {
      const targetY = Math.max(MIN_CAM_Y, Math.min(MAX_CAM_Y, anna.pos.y));
      k.camPos(GAME_WIDTH / 2, targetY);
    }
    syncCamera();

    // 5. HUD reutilizada de js/level.js (fixa no topo da tela, cronômetro pausado em 60s e Augusto oculto com 0 coxinhas)
    createStageHud(k, {
      levelName: "FASE 0 — CORREDOR",
      timeLeft: campaign.timeLeft,
      coxinhaCount: 0,
      fixed: true,
    });

    // 5b. Feedback temporário de 3s ao pressionar [S] tentando andar para trás
    setupBackwardWarning(k, { isAllowed: () => active && !dialogOpen, fixed: true });

    // 6. Janela de diálogo (exibida apenas ao retornar após morte)
    const dialogNodes = [];
    function closeDialog() {
      if (!dialogOpen) return;
      if (performance.now() < dialogReadyAt) return;
      dialogOpen = false;
      levelDebug.dialogOpen = false;
      dialogNodes.forEach((n) => k.destroy(n));
      dialogNodes.length = 0;
    }

    if (pendingDialog) {
      const balloonW = 840;
      const balloonH = 260;
      const balloonX = GAME_WIDTH / 2;
      const balloonY = GAME_HEIGHT - 145;

      const backdrop = k.add([
        k.rect(GAME_WIDTH, GAME_HEIGHT),
        k.pos(0, 0),
        k.color(8, 10, 20),
        k.opacity(0.28),
        k.fixed(),
        k.z(48),
      ]);
      const balloon = k.add([
        k.sprite(pendingDialog.balloonSprite, { width: balloonW, height: balloonH }),
        k.pos(balloonX, balloonY),
        k.anchor("center"),
        k.area(),
        k.fixed(),
        k.z(50),
        "dialogBalloon",
      ]);
      const speechText = k.add([
        k.text(pendingDialog.text, {
          size: 19,
          width: 495,
          lineSpacing: 6,
        }),
        k.pos(balloonX - balloonW / 2 + 78, balloonY - balloonH / 2 + 52),
        k.color(32, 27, 47),
        k.fixed(),
        k.z(51),
        "dialogText",
      ]);
      const skipHint = k.add([
        k.text("[ESPAÇO / ENTER / CLIQUE PARA CONTINUAR]", { size: 12 }),
        k.pos(balloonX - balloonW / 2 + 78, balloonY + balloonH / 2 - 48),
        k.color(102, 82, 130),
        k.fixed(),
        k.z(51),
      ]);

      dialogNodes.push(backdrop, balloon, speechText, skipHint);
      balloon.onClick(closeDialog);
    }

    k.onKeyPress("space", closeDialog);
    k.onKeyPress("enter", closeDialog);

    // 7. Atualização: movimentação exclusiva para cima pelo corredor (cronômetro permanece estático em 60s)
    k.onUpdate(() => {
      if (!active) return;

      if (!dialogOpen && (k.isKeyDown("up") || k.isKeyDown("w"))) {
        anna.pos.y -= ANNA_WALK_SPEED * k.dt();
        anna.pos.x = CORRIDOR_CENTER_X;
      }

      levelDebug.annaX = Math.round(anna.pos.x);
      levelDebug.annaY = Math.round(anna.pos.y);
      syncCamera();

      if (anna.pos.y <= CORRIDOR_EXIT_Y) {
        active = false;
        levelDebug.active = false;
        campaign.timeLeft = CAMPAIGN_TIME_LIMIT; // Fase 1 inicia com 60s completos
        k.go(onCompleteScene);
      }
    });
  });
}
