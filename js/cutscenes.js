// Project Anna — js/cutscenes.js
// Sistema narrativo de Cutscenes e Finais Normal e Secreto.
// - Cutscene Normal -> Final Normal (`Vitoria.png`): quando Anna conclui o Quiz com menos de 3 coxinhas (< 3/3).
// - Cutscene Secreta -> Final Secreto (`Final_Alternativo_Coxinhas.png`): quando Anna conclui o Quiz tendo coletado as 3 coxinhas (3/3) na mesma tentativa.

import { GAME_WIDTH, GAME_HEIGHT, PALETTE, CUTSCENES } from "./config.js?v=6.4.0";
import { audio } from "./audio.js?v=6.4.0";
import { getCollectedCoxinhaCount, hasAllCoxinhas } from "./state.js?v=6.4.0";
import { levelDebug } from "./level.js?v=6.4.0";

// Intervalo mínimo (ms) entre avanços de fala para evitar que entradas repetidas pulem múltiplos diálogos.
export const CUTSCENE_ADVANCE_COOLDOWN_MS = 220;

// Transição discreta de entrada (fade-in) sem alterar o layout da cena.
function addSceneFadeIn(k, duration = 0.28) {
  let elapsed = 0;
  const overlay = k.add([
    k.rect(GAME_WIDTH, GAME_HEIGHT),
    k.pos(0, 0),
    k.color(0, 0, 0),
    k.opacity(0.65),
    k.z(50),
  ]);
  overlay.onUpdate(() => {
    elapsed += k.dt();
    const t = Math.min(1, elapsed / duration);
    overlay.opacity = 0.65 * (1 - t);
    if (t >= 1) k.destroy(overlay);
  });
}

function registerCutsceneScene(k, def) {
  k.scene(def.id, (data = { score: 3 }) => {
    const isSecret = def.endingType === "secret";
    let stepIndex = 0;
    let lastAdvanceAt = performance.now();

    // Mantém a trilha sonora contínua sem duplicar instâncias
    audio.playMusic();
    addSceneFadeIn(k);

    // 1. Fundo e moldura temática da Cutscene
    k.add([k.rect(GAME_WIDTH, GAME_HEIGHT), k.pos(0, 0), k.color(...(isSecret ? [20, 16, 38] : PALETTE.bg))]);

    // Cabeçalho superior
    k.add([
      k.rect(GAME_WIDTH, 64),
      k.pos(0, 0),
      k.color(...(isSecret ? [72, 34, 116] : PALETTE.safeZoneGoal)),
    ]);
    k.add([
      k.text(def.title, { size: 22 }),
      k.pos(30, 21),
      k.color(...(isSecret ? [255, 224, 130] : PALETTE.textLight)),
    ]);

    const stepBadge = k.add([
      k.text("", { size: 18 }),
      k.pos(GAME_WIDTH - 210, 23),
      k.color(...PALETTE.accentSuccess),
    ]);

    // 2. Painel visual da cena (Etapa 6.3)
    const panelX = 80;
    const panelY = 90;
    const panelW = GAME_WIDTH - 160;
    const panelH = 290;

    k.add([
      k.rect(panelW, panelH, { radius: 12 }),
      k.pos(panelX, panelY),
      k.color(...(isSecret ? [34, 24, 58] : [20, 28, 46])),
      k.outline(3, isSecret ? [245, 170, 50] : PALETTE.annaBody),
    ]);

    if (isSecret) {
      // Cutscene Secreta: integra a arte oficial Final_Alternativo_Coxinhas.png em escala uniforme e centralizada
      const pad = 10;
      const maxW = panelW - pad * 2;
      const maxH = panelH - pad * 2;
      const artScale = Math.min(maxW / 1672, maxH / 941);
      const artW = 1672 * artScale;
      const artH = 941 * artScale;
      const artX = panelX + (panelW - artW) / 2;
      const artY = panelY + (panelH - artH) / 2;

      k.add([
        k.sprite("ending_secreto_coxinhas", { width: artW, height: artH }),
        k.pos(artX, artY),
        k.z(2),
        "cutsceneSecretArt",
      ]);
    } else {
      // Cutscene Normal: Pátio da Faculdade (coerente com ending_normal, sem pistas sobre coxinhas)
      k.add([
        k.sprite("bg_faculdade", { quad: k.quad(0, 0.5, 1, 0.5), width: panelW - 40, height: 84 }),
        k.pos(panelX + 20, panelY + 186),
        k.z(1),
      ]);
      const annaNormal = k.add([
        k.sprite("anna_costas", { width: 84, height: 84 }),
        k.pos(k.center().x, panelY + 148),
        k.anchor("center"),
        k.z(2),
      ]);
      let animT = 0;
      annaNormal.onUpdate(() => {
        animT += k.dt();
        annaNormal.pos.y = panelY + 148 + Math.sin(animT * 3) * 4;
      });
      k.add([
        k.sprite("relogio_hud", { width: 42, height: 42 }),
        k.pos(k.center().x - 140, panelY + 128),
        k.anchor("center"),
        k.z(2),
      ]);
    }

    // 3. Caixa de Diálogo Narrativo
    k.add([
      k.rect(GAME_WIDTH - 160, 210, { radius: 12 }),
      k.pos(80, 405),
      k.color(...PALETTE.quizBox),
      k.outline(3, isSecret ? [245, 170, 50] : PALETTE.annaBody),
    ]);

    const locationText = k.add([
      k.text("", { size: 15 }),
      k.pos(115, 428),
      k.color(...PALETTE.timerWarning),
    ]);

    const speakerText = k.add([
      k.text("", { size: 20 }),
      k.pos(115, 456),
      k.color(...(isSecret ? [255, 224, 130] : PALETTE.accentSuccess)),
    ]);

    const dialogueBody = k.add([
      k.text("", { size: 22, width: GAME_WIDTH - 230, lineSpacing: 8 }),
      k.pos(115, 492),
      k.color(255, 255, 255),
    ]);

    // Botão interativo de avanço
    const nextBtn = k.add([
      k.rect(280, 48, { radius: 8 }),
      k.pos(GAME_WIDTH - 220, 655),
      k.anchor("center"),
      k.color(...(isSecret ? [184, 112, 24] : PALETTE.annaBody)),
      k.outline(2, [224, 215, 247]),
      k.area(),
      "nextSlideBtn",
    ]);

    const nextBtnLabel = k.add([
      k.text("AVANÇAR [ENTER / ESPAÇO] ▶", { size: 16 }),
      k.pos(GAME_WIDTH - 220, 655),
      k.anchor("center"),
      k.color(...PALETTE.textLight),
    ]);

    k.add([
      k.text("Controles: [ENTER], [ESPAÇO], [SETA DIREITA] ou clique em AVANÇAR  |  [M] Áudio", { size: 15 }),
      k.pos(80, 648),
      k.color(150, 160, 190),
    ]);

    function syncDebugState() {
      Object.assign(levelDebug, {
        scene: def.id,
        levelId: def.id,
        cutsceneId: def.id,
        active: false,
        hudAugusto: null,
        hudKelly: null,
        hudMateus: null,
        hudVolumeSlider: null,
        endingType: def.endingType,
        endingPhase: "cutscene",
        cutsceneStep: stepIndex,
        slideIndex: stepIndex,
        totalSlides: def.slides.length,
        slideTotal: def.slides.length,
        coxinhasCollected: getCollectedCoxinhaCount(),
        allCoxinhas: hasAllCoxinhas(),
      });
    }

    function renderSlide() {
      const slide = def.slides[stepIndex];
      stepBadge.text = `CENA ${stepIndex + 1} DE ${def.slides.length}`;
      locationText.text = `LOCAL: ${slide.location}`;
      speakerText.text = `${slide.speaker}:`;
      dialogueBody.text = slide.text;
      if (stepIndex === def.slides.length - 1) {
        nextBtnLabel.text = "CONCLUIR [ENTER / ESPAÇO] ▶";
      } else {
        nextBtnLabel.text = "AVANÇAR [ENTER / ESPAÇO] ▶";
      }
      syncDebugState();
    }

    function advanceSlide() {
      const now = performance.now();
      if (now - lastAdvanceAt < CUTSCENE_ADVANCE_COOLDOWN_MS) {
        return false; // Bloqueia avanço múltiplo acidental por repetição rápida
      }
      lastAdvanceAt = now;

      if (stepIndex < def.slides.length - 1) {
        stepIndex += 1;
        renderSlide();
        return true;
      }

      k.go(def.endingScene, data);
      return true;
    }

    nextBtn.onClick(advanceSlide);
    k.onKeyPress("enter", advanceSlide);
    k.onKeyPress("space", advanceSlide);
    k.onKeyPress("right", advanceSlide);

    renderSlide();
  });
}

export function registerCutscenesAndEndings(k, { startCampaign }) {
  registerCutsceneScene(k, CUTSCENES.normal);
  registerCutsceneScene(k, CUTSCENES.secreta);

  // -------------------------------------------------------------
  // FINAL NORMAL ("ending_normal" — Etapa 6.1: arte oficial Vitoria.png, 1672x941 px)
  // -------------------------------------------------------------
  // Botão "JOGAR NOVAMENTE" medido por varredura de pixels da moldura na arte original:
  // linhas horizontais em y = 864..868 e 921..925; colunas verticais em x = 581..585 e 1086..1090.
  const VITORIA_REF = {
    nativeWidth: 1672,
    nativeHeight: 941,
    button: { x: 581, y: 864, width: 510, height: 62 },
  };

  k.scene("ending_normal", () => {
    let restarting = false;
    let restartCount = 0;
    let isHovering = false;
    const restartReadyAt = performance.now() + CUTSCENE_ADVANCE_COOLDOWN_MS;
    audio.playMusic();
    addSceneFadeIn(k);

    const scale = Math.min(GAME_WIDTH / VITORIA_REF.nativeWidth, GAME_HEIGHT / VITORIA_REF.nativeHeight);
    const drawW = VITORIA_REF.nativeWidth * scale;
    const drawH = VITORIA_REF.nativeHeight * scale;
    const ox = (GAME_WIDTH - drawW) / 2;
    const oy = (GAME_HEIGHT - drawH) / 2;

    k.add([k.rect(GAME_WIDTH, GAME_HEIGHT), k.pos(0, 0), k.color(0, 0, 0), k.z(0)]);
    k.add([k.sprite("ending_vitoria", { width: drawW, height: drawH }), k.pos(ox, oy), k.z(1), "endingArt"]);

    const btnX = ox + VITORIA_REF.button.x * scale;
    const btnY = oy + VITORIA_REF.button.y * scale;
    const btnW = VITORIA_REF.button.width * scale;
    const btnH = VITORIA_REF.button.height * scale;

    const replayBtn = k.add([
      k.rect(btnW, btnH, { radius: 6 }),
      k.pos(btnX, btnY),
      k.color(244, 162, 97),
      k.opacity(0),
      k.area(),
      k.z(2),
      "replayNormalBtn",
    ]);

    function syncDebug() {
      Object.assign(levelDebug, {
        scene: "ending_normal",
        levelId: "ending_normal",
        active: false,
        hudAugusto: null,
        hudKelly: null,
        hudMateus: null,
        hudVolumeSlider: null,
        endingType: "normal",
        endingPhase: "final",
        coxinhasCollected: getCollectedCoxinhaCount(),
        allCoxinhas: hasAllCoxinhas(),
        endingState: {
          sprite: "ending_vitoria",
          assetFile: "Vitoria.png",
          scale,
          imageBox: { x: ox, y: oy, width: drawW, height: drawH },
          buttonBox: {
            x: Math.round(btnX),
            y: Math.round(btnY),
            width: Math.round(btnW),
            height: Math.round(btnH),
            centerX: Math.round(btnX + btnW / 2),
            centerY: Math.round(btnY + btnH / 2),
            hover: isHovering,
            overlayOpacity: replayBtn.opacity,
          },
          showsCoxinhaInfo: false,
          restarting,
          restartCount,
        },
      });
    }

    replayBtn.onHoverUpdate(() => {
      if (isHovering) return;
      isHovering = true;
      replayBtn.opacity = 0.16;
      syncDebug();
    });
    replayBtn.onHoverEnd(() => {
      isHovering = false;
      replayBtn.opacity = 0;
      syncDebug();
    });

    function triggerReplay() {
      if (restarting || performance.now() < restartReadyAt) return;
      restarting = true;
      restartCount += 1;
      syncDebug();
      startCampaign();
    }

    replayBtn.onClick(triggerReplay);
    k.onKeyPress("space", triggerReplay);
    k.onKeyPress("enter", triggerReplay);

    syncDebug();
  });

  // -------------------------------------------------------------
  // FINAL SECRETO ("ending_secreto" — Etapa 6.2: arte oficial Final_Alternativo_Coxinhas.png, 1672x941 px)
  // -------------------------------------------------------------
  // Botão "JOGAR NOVAMENTE" medido por varredura de pixels da moldura na arte original:
  // linhas horizontais em y = 864..868 e 921..925; colunas verticais em x = 581..585 e 1086..1090.
  const SECRETO_REF = {
    nativeWidth: 1672,
    nativeHeight: 941,
    button: { x: 581, y: 864, width: 510, height: 62 },
  };

  k.scene("ending_secreto", () => {
    let restarting = false;
    let restartCount = 0;
    let isHovering = false;
    const restartReadyAt = performance.now() + CUTSCENE_ADVANCE_COOLDOWN_MS;
    audio.playMusic();
    addSceneFadeIn(k);

    const scale = Math.min(GAME_WIDTH / SECRETO_REF.nativeWidth, GAME_HEIGHT / SECRETO_REF.nativeHeight);
    const drawW = SECRETO_REF.nativeWidth * scale;
    const drawH = SECRETO_REF.nativeHeight * scale;
    const ox = (GAME_WIDTH - drawW) / 2;
    const oy = (GAME_HEIGHT - drawH) / 2;

    k.add([k.rect(GAME_WIDTH, GAME_HEIGHT), k.pos(0, 0), k.color(0, 0, 0), k.z(0)]);
    k.add([k.sprite("ending_secreto_coxinhas", { width: drawW, height: drawH }), k.pos(ox, oy), k.z(1), "endingSecretArt"]);

    const btnX = ox + SECRETO_REF.button.x * scale;
    const btnY = oy + SECRETO_REF.button.y * scale;
    const btnW = SECRETO_REF.button.width * scale;
    const btnH = SECRETO_REF.button.height * scale;

    const replaySecretBtn = k.add([
      k.rect(btnW, btnH, { radius: 6 }),
      k.pos(btnX, btnY),
      k.color(244, 162, 97),
      k.opacity(0),
      k.area(),
      k.z(2),
      "replaySecretBtn",
    ]);

    function syncSecretDebug() {
      Object.assign(levelDebug, {
        scene: "ending_secreto",
        levelId: "ending_secreto",
        active: false,
        hudAugusto: null,
        hudKelly: null,
        hudMateus: null,
        hudVolumeSlider: null,
        endingType: "secreto",
        endingPhase: "final",
        coxinhasCollected: getCollectedCoxinhaCount(),
        allCoxinhas: hasAllCoxinhas(),
        endingState: {
          sprite: "ending_secreto_coxinhas",
          assetFile: "Final_Alternativo_Coxinhas.png",
          scale,
          imageBox: { x: ox, y: oy, width: drawW, height: drawH },
          buttonBox: {
            x: Math.round(btnX),
            y: Math.round(btnY),
            width: Math.round(btnW),
            height: Math.round(btnH),
            centerX: Math.round(btnX + btnW / 2),
            centerY: Math.round(btnY + btnH / 2),
            hover: isHovering,
            overlayOpacity: replaySecretBtn.opacity,
          },
          restarting,
          restartCount,
        },
      });
    }

    replaySecretBtn.onHoverUpdate(() => {
      if (isHovering) return;
      isHovering = true;
      replaySecretBtn.opacity = 0.16;
      syncSecretDebug();
    });
    replaySecretBtn.onHoverEnd(() => {
      isHovering = false;
      replaySecretBtn.opacity = 0;
      syncSecretDebug();
    });

    function triggerSecretReplay() {
      if (restarting || performance.now() < restartReadyAt) return;
      restarting = true;
      restartCount += 1;
      syncSecretDebug();
      startCampaign();
    }

    replaySecretBtn.onClick(triggerSecretReplay);
    k.onKeyPress("space", triggerSecretReplay);
    k.onKeyPress("enter", triggerSecretReplay);

    syncSecretDebug();
  });
}
