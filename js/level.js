// Project Anna — js/level.js
// Motor das fases de obstáculos da campanha 2.0 (Casa agora; Rua e Rua Final nos próximos marcos).
// Uma fase = uma cena Kaboom de tela cheia, descrita por um objeto em LEVELS (config.js).
// Mecânica compartilhada: movimento em grade, cronômetro GLOBAL (state.js), colisão fatal.

import {
  GAME_WIDTH,
  GRID_SIZE,
  COLS,
  ROWS,
  ANNA_SPRITE_SIZE,
  ANNA_CELL_OFFSET,
  PALETTE,
  LANE_MARGIN,
  LANE_RING,
  LEVEL_COMPLETE_BONUS,
  CLOCK_TIME_PENALTY,
} from "./config.js?v=6.4.0";
import { audio } from "./audio.js?v=6.4.0";
import {
  campaign,
  sceneAfter,
  collectCoxinha,
  isCoxinhaCollected,
  getCollectedCoxinhaCount,
  hasAllCoxinhas,
} from "./state.js?v=6.4.0";

// Posição X (canto esquerdo) do obstáculo `index` da faixa `lane` no instante `t` (segundos).
// Função pura: também é usada pelo verificador de justiça das fases.
export function obstacleX(lane, index, t) {
  const spacing = LANE_RING / lane.count;
  const raw = lane.phase + index * spacing + lane.speed * t;
  return (((raw % LANE_RING) + LANE_RING) % LANE_RING) - LANE_MARGIN;
}

// Leitura do estado da fase em andamento (usado apenas por testes automatizados).
export const levelDebug = {
  scene: null,
  levelId: null,
  time: 0,
  col: 0,
  row: 0,
  active: false,
  clocksHit: 0,
  coxinhasCollected: 0,
  allCoxinhas: false,
};

// Piso de cada ambiente. Cada fase usa os recursos do seu próprio kit visual, sem esticar texturas.
function drawFloor(k, floor) {
  // Helper: faixa de pista de asfalto contínua com divisórias tracejadas internas (Kit_pista_pixel)
  const drawRoadBand = (y, numLanes) => {
    const totalHeight = numLanes * GRID_SIZE;
    let remaining = totalHeight;
    let offsetY = 0;
    while (remaining > 0) {
      const sliceH = Math.min(320, remaining);
      k.add([
        k.sprite("rua_asfalto_base", { quad: k.quad(0, 0, 1, sliceH / 320) }),
        k.pos(0, y + offsetY),
        k.z(0),
      ]);
      remaining -= sliceH;
      offsetY += sliceH;
    }
    for (let laneIdx = 1; laneIdx < numLanes; laneIdx++) {
      const dashY = y + laneIdx * GRID_SIZE - 2;
      for (let c = 0; c < COLS; c++) {
        k.add([k.sprite("rua_tracejado"), k.pos(c * GRID_SIZE, dashY), k.z(1)]);
      }
    }
  };

  if (floor === "casa") {
    // Fase 1 — Saída da Casa:
    // - Linha 0 (y=0..80): calçada residencial final com faixa superior de grama e vegetação lateral.
    // - Linhas 1..7 (y=80..640): pista de 7 faixas de asfalto com divisórias tracejadas.
    // - Linha 8 (y=640..720): calçada residencial inicial com caminho central alinhado às colunas 7 e 8.
    k.add([k.sprite("calcada_fase1_final"), k.pos(0, 0 * GRID_SIZE), k.z(0)]);
    drawRoadBand(1 * GRID_SIZE, 7);
    k.add([k.sprite("calcada_fase1_inicial"), k.pos(0, 8 * GRID_SIZE), k.z(0)]);
  } else if (floor === "rua") {
    // Fase 2 — Rua:
    // - Calçadas urbanas com vegetação lateral nas linhas seguras 0, 4 e 8.
    // - Pistas de 3 faixas de asfalto com divisórias tracejadas nas linhas 1..3 e 5..7.
    k.add([k.sprite("calcada_urbana"), k.pos(0, 0 * GRID_SIZE), k.z(0)]);
    drawRoadBand(1 * GRID_SIZE, 3);
    k.add([k.sprite("calcada_urbana"), k.pos(0, 4 * GRID_SIZE), k.z(0)]);
    drawRoadBand(5 * GRID_SIZE, 3);
    k.add([k.sprite("calcada_urbana"), k.pos(0, 8 * GRID_SIZE), k.z(0)]);
  } else if (floor === "rua_final") {
    // Fase 3 — Rua Final:
    // - Linha 0: calçada final da faculdade (acesso central nas colunas 7 e 8 + canteiros floridos 160x64).
    // - Linha 1: faixa expressa final de asfalto (1 faixa).
    // - Linhas 2, 5 e 8: calçadas urbanas seguras com vegetação lateral.
    // - Linhas 3..4 e 6..7: pistas de 2 faixas de asfalto com divisórias tracejadas.
    k.add([k.sprite("calcada_faculdade_80"), k.pos(0, 0 * GRID_SIZE), k.z(0)]);
    drawRoadBand(1 * GRID_SIZE, 1);
    k.add([k.sprite("calcada_urbana"), k.pos(0, 2 * GRID_SIZE), k.z(0)]);
    drawRoadBand(3 * GRID_SIZE, 2);
    k.add([k.sprite("calcada_urbana"), k.pos(0, 5 * GRID_SIZE), k.z(0)]);
    drawRoadBand(6 * GRID_SIZE, 2);
    k.add([k.sprite("calcada_urbana"), k.pos(0, 8 * GRID_SIZE), k.z(0)]);
  }
}

// Rótulo com fundo escuro (o piso é claro e o texto claro sumiria).
export function addLabel(k, text, x, y, size = 16, fixed = false) {
  const width = k.formatText({ text, size }).width + 24;
  const fixedComp = fixed ? [k.fixed()] : [];
  k.add([k.rect(width, size + 14, { radius: 6 }), k.pos(x, y), k.color(18, 24, 38), k.opacity(0.85), k.z(15), ...fixedComp, "hudElement"]);
  k.add([k.text(text, { size }), k.pos(x + 12, y + 7), k.color(...PALETTE.textLight), k.z(16), ...fixedComp, "hudElement", "hudLabelText"]);
}

// Mensagem temporária (3.0s) exibida quando o jogador pressiona S tentando andar para trás nas fases jogáveis.
export const BACKWARD_WARNING_TEXT = "Pra trás não. já está muito atrasada!!!!";
export const BACKWARD_WARNING_DURATION = 3.0;

export function setupBackwardWarning(k, { isAllowed = () => true, fixed = false } = {}) {
  let activeNodes = [];
  let remaining = 0;

  function clearWarning() {
    if (activeNodes.length > 0) {
      activeNodes.forEach((n) => k.destroy(n));
      activeNodes = [];
    }
    remaining = 0;
    levelDebug.backwardWarningVisible = false;
    levelDebug.backwardWarningText = null;
    levelDebug.backwardWarningRemaining = 0;
  }

  clearWarning();

  k.onKeyPress("s", () => {
    if (!isAllowed()) return;
    if (activeNodes.length > 0 || remaining > 0) return;

    const size = 18;
    const width = k.formatText({ text: BACKWARD_WARNING_TEXT, size }).width + 32;
    const height = size + 20;
    const x = Math.round((GAME_WIDTH - width) / 2);
    const y = 84;
    const fixedComp = fixed ? [k.fixed()] : [];

    const bg = k.add([
      k.rect(width, height, { radius: 8 }),
      k.pos(x, y),
      k.color(18, 24, 38),
      k.opacity(0.92),
      k.outline(2, PALETTE.annaBody),
      k.z(30),
      ...fixedComp,
      "backwardWarning",
      "backwardWarningBg",
    ]);
    const txt = k.add([
      k.text(BACKWARD_WARNING_TEXT, { size }),
      k.pos(x + 16, y + 10),
      k.color(...PALETTE.textLight),
      k.z(31),
      ...fixedComp,
      "backwardWarning",
      "backwardWarningText",
    ]);

    activeNodes = [bg, txt];
    remaining = BACKWARD_WARNING_DURATION;
    levelDebug.backwardWarningVisible = true;
    levelDebug.backwardWarningText = BACKWARD_WARNING_TEXT;
    levelDebug.backwardWarningRemaining = remaining;
    levelDebug.backwardWarningCount = (levelDebug.backwardWarningCount || 0) + 1;
  });

  k.onUpdate(() => {
    if (remaining <= 0) return;
    remaining -= k.dt();
    levelDebug.backwardWarningRemaining = Math.max(0, remaining);
    if (remaining <= 0) {
      clearWarning();
    }
  });

  k.onSceneLeave(() => {
    clearWarning();
  });

  return { clearWarning };
}

// Estado e sprite de Augusto no HUD (Easter egg das coxinhas: 36x36 px, oculto em 0 coletas).
export function getAugustoHudState(coxinhaCount) {
  if (coxinhaCount >= 3) {
    return { visible: true, state: "03_coroa", sprite: "hud_augusto_03_coroa" };
  }
  if (coxinhaCount === 2) {
    return { visible: true, state: "02_duas_coxinhas", sprite: "hud_augusto_02_duas_coxinhas" };
  }
  if (coxinhaCount === 1) {
    return { visible: true, state: "01_uma_coxinha", sprite: "hud_augusto_01_uma_coxinha" };
  }
  return { visible: false, state: "00_oculto", sprite: "hud_augusto_01_uma_coxinha" };
}

// Estado e sprite de Mateus no HUD (Cronômetro: 40x40 px).
// - 01_calmo: tempo restante > 30 segundos
// - 02_impaciente: tempo restante > 10 e <= 30 segundos
// - 03_alarme: tempo restante <= 10 segundos
export function getMateusHudState(timeLeft) {
  if (timeLeft <= 10) {
    return { state: "03_alarme", sprite: "hud_mateus_03_alarme" };
  }
  if (timeLeft <= 30) {
    return { state: "02_impaciente", sprite: "hud_mateus_02_impaciente" };
  }
  return { state: "01_calmo", sprite: "hud_mateus_01_calmo" };
}

// HUD compartilhada entre a Fase 0 e as fases de travessia (Etapa 2.6: Augusto, Kelly + barra de volume e Mateus + cronômetro).
export function createStageHud(k, { levelName, timeLeft, coxinhaCount, fixed = false }) {
  const fixedComp = fixed ? [k.fixed()] : [];

  // 1. Título da fase (à esquerda do bloco do cronômetro, sem sobrepor elementos do HUD ou do corredor)
  const titleX = GAME_WIDTH - 592; // 688
  addLabel(k, levelName, titleX, 15, 14, fixed);

  // 2. Seção do Cronômetro + Augusto (canto superior direito: x = 920..1260, y = 12..62)
  const timerBoxX = GAME_WIDTH - 360; // 920
  const timerBoxY = 12;
  const timerBoxW = 340;
  const timerBoxH = 50;

  k.add([
    k.rect(timerBoxW, timerBoxH, { radius: 8 }),
    k.pos(timerBoxX, timerBoxY),
    k.color(18, 24, 38),
    k.outline(2, PALETTE.annaBody),
    k.z(20),
    ...fixedComp,
    "hudElement",
    "hudTimerBox",
  ]);

  const mateusX = timerBoxX + 10; // 930
  const mateusY = timerBoxY + 5;  // 17 (40x40 px centralizado verticalmente na caixa de 50px)
  const mateusInitial = getMateusHudState(timeLeft);
  const mateusIcon = k.add([
    k.sprite(mateusInitial.sprite, { width: 40, height: 40 }),
    k.pos(mateusX, mateusY),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudMateusIcon",
  ]);

  const timerText = k.add([
    k.text(`TEMPO: ${Math.ceil(timeLeft)}s`, { size: 22 }),
    k.pos(timerBoxX + 60, timerBoxY + 13), // 980, 25
    k.color(...PALETTE.timerNormal),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudTimerText",
  ]);

  let currentMateusState = null;
  function updateTimer(newTimeLeft) {
    const st = getMateusHudState(newTimeLeft);
    if (st.state !== currentMateusState) {
      currentMateusState = st.state;
      mateusIcon.use(k.sprite(st.sprite, { width: 40, height: 40 }));
      mateusIcon.pos.x = mateusX;
      mateusIcon.pos.y = mateusY;
    }

    timerText.text = `TEMPO: ${Math.ceil(newTimeLeft)}s`;
    if (newTimeLeft <= 10) timerText.color = k.rgb(...PALETTE.timerCritical);
    else if (newTimeLeft <= 30) timerText.color = k.rgb(...PALETTE.timerWarning);
    else timerText.color = k.rgb(...PALETTE.timerNormal);

    levelDebug.hudMateus = {
      state: st.state,
      sprite: st.sprite,
      timeLeft: newTimeLeft,
      displayedSeconds: Math.ceil(newTimeLeft),
      x: mateusX,
      y: mateusY,
      width: 40,
      height: 40,
    };
  }
  updateTimer(timeLeft);

  // 3. Augusto (Easter egg das coxinhas: 36x36 px nativos, posicionado no espaço livre à direita do bloco do cronômetro)
  // Fica fixo em (1212, 19) mesmo quando oculto (coxinhaCount === 0), sem contador ou texto sobre coxinhas.
  const augustoSlotX = timerBoxX + timerBoxW - 48; // 1212 (x = 1212..1248, dentro do bloco 920..1260 com 12px de margem direita)
  const augustoSlotY = timerBoxY + 7;              // 19   (36x36 px centralizado verticalmente na caixa de 50px)
  const augustoInitial = getAugustoHudState(coxinhaCount);
  const augustoIcon = k.add([
    k.sprite(augustoInitial.sprite, { width: 36, height: 36 }),
    k.pos(augustoSlotX, augustoSlotY),
    k.opacity(augustoInitial.visible ? 1 : 0),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudAugustoIcon",
  ]);

  function updateAugusto(newCount) {
    const st = getAugustoHudState(newCount);
    augustoIcon.use(k.sprite(st.sprite, { width: 36, height: 36 }));
    augustoIcon.pos.x = augustoSlotX;
    augustoIcon.pos.y = augustoSlotY;
    augustoIcon.opacity = st.visible ? 1 : 0;
    levelDebug.hudAugusto = {
      visible: st.visible,
      state: st.state,
      sprite: st.sprite,
      x: augustoSlotX,
      y: augustoSlotY,
      width: 36,
      height: 36,
    };
  }
  updateAugusto(coxinhaCount);

  // 4. Seção de Áudio: posicionada diretamente abaixo do bloco do cronômetro, mantendo alinhamento visual (x = 920..1260, y = 68..102)
  // Contém Kelly (32x32 px nativos) + "[M] Áudio" + Barra deslizante (0% a 100%) + Percentual
  const audioBoxX = timerBoxX; // 920 (alinhado à esquerda com o bloco do cronômetro)
  const audioBoxY = timerBoxY + timerBoxH + 6; // 68 (diretamente abaixo do cronômetro)
  const audioBoxW = timerBoxW; // 340 (mesma largura do bloco do cronômetro)
  const audioBoxH = 34;

  k.add([
    k.rect(audioBoxW, audioBoxH, { radius: 6 }),
    k.pos(audioBoxX, audioBoxY),
    k.color(18, 24, 38),
    k.opacity(0.92),
    k.outline(1, PALETTE.annaBody),
    k.z(20),
    ...fixedComp,
    "hudElement",
    "hudAudioBox",
  ]);

  const kellyX = audioBoxX + 8; // 928
  const kellyY = audioBoxY + 1; // 69 (32x32 px encaixado na barra de 34px)
  const readVolumePercent = () =>
    typeof audio.getVolumePercent === "function" ? audio.getVolumePercent() : audio.isMuted ? 0 : 100;
  const readKellyState = () => {
    if (typeof audio.getKellyState === "function") return audio.getKellyState();
    const pct = readVolumePercent();
    if (audio.isMuted || pct <= 0) return { state: "03_triste", sprite: "hud_kelly_03_triste" };
    if (pct < 50) return { state: "02_normal", sprite: "hud_kelly_02_normal" };
    return { state: "01_vigorosa", sprite: "hud_kelly_01_vigorosa" };
  };

  const kellyInitial = readKellyState();
  const kellyIcon = k.add([
    k.sprite(kellyInitial.sprite, { width: 32, height: 32 }),
    k.pos(kellyX, kellyY),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudKellyIcon",
  ]);

  k.add([
    k.text("[M] Áudio", { size: 12 }),
    k.pos(audioBoxX + 46, audioBoxY + 11),
    k.color(...PALETTE.textLight),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudAudioLabel",
  ]);

  // Barra deslizante de volume (0% a 100%)
  const sliderX = audioBoxX + 132; // 1052
  const sliderY = audioBoxY + 12;  // 80
  const sliderW = 128;
  const sliderH = 10;

  k.add([
    k.rect(sliderW, sliderH, { radius: 5 }),
    k.pos(sliderX, sliderY),
    k.color(38, 48, 74),
    k.outline(1, [92, 53, 138]),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudVolumeTrack",
  ]);

  const sliderFill = k.add([
    k.rect(sliderW, sliderH, { radius: 5 }),
    k.pos(sliderX, sliderY),
    k.color(...PALETTE.accentSuccess),
    k.z(22),
    ...fixedComp,
    "hudElement",
    "hudVolumeFill",
  ]);

  const sliderThumb = k.add([
    k.rect(8, 16, { radius: 3 }),
    k.pos(sliderX, sliderY - 3),
    k.color(...PALETTE.textLight),
    k.outline(1, PALETTE.annaBody),
    k.z(23),
    ...fixedComp,
    "hudElement",
    "hudVolumeThumb",
  ]);

  const volumePercentText = k.add([
    k.text("100%", { size: 12 }),
    k.pos(sliderX + sliderW + 12, audioBoxY + 11),
    k.color(...PALETTE.textLight),
    k.z(21),
    ...fixedComp,
    "hudElement",
    "hudVolumeText",
  ]);

  function syncAudioHud() {
    const pct = readVolumePercent();
    const kellyState = readKellyState();
    kellyIcon.use(k.sprite(kellyState.sprite, { width: 32, height: 32 }));
    kellyIcon.pos.x = kellyX;
    kellyIcon.pos.y = kellyY;

    const fillW = Math.round((pct / 100) * sliderW);
    sliderFill.width = Math.max(0, fillW);
    sliderFill.opacity = pct > 0 ? 1 : 0;
    sliderThumb.pos.x = Math.round(sliderX + (pct / 100) * sliderW - 4);
    volumePercentText.text = `${pct}%`;

    levelDebug.hudKelly = {
      state: kellyState.state,
      sprite: kellyState.sprite,
      volume: pct,
      isMuted: audio.isMuted,
      x: kellyX,
      y: kellyY,
      width: 32,
      height: 32,
    };
    levelDebug.hudVolumeSlider = {
      x: sliderX,
      y: sliderY,
      width: sliderW,
      height: sliderH,
      thumbX: sliderThumb.pos.x,
      value: pct,
      boxX: audioBoxX,
      boxY: audioBoxY,
      boxWidth: audioBoxW,
      boxHeight: audioBoxH,
    };
    levelDebug.hudTimerBox = {
      x: timerBoxX,
      y: timerBoxY,
      width: timerBoxW,
      height: timerBoxH,
    };
  }
  syncAudioHud();

  const unsubscribeAudio =
    typeof audio.onChange === "function"
      ? audio.onChange(() => {
          syncAudioHud();
        })
      : () => {};

  // Interação de mouse/arraste na barra de volume (acompanha automaticamente a escala do canvas via k.mousePos())
  let isDraggingSlider = false;

  function applySliderFromMouseX(mx) {
    const ratio = (mx - sliderX) / sliderW;
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    if (typeof audio.setVolumePercent === "function") {
      audio.setVolumePercent(pct);
    }
    syncAudioHud();
  }

  k.onMousePress("left", () => {
    const mp = k.mousePos();
    // Clique no ícone da Kelly alterna mute/unmute
    if (mp.x >= kellyX && mp.x <= kellyX + 32 && mp.y >= kellyY && mp.y <= kellyY + 32) {
      audio.toggleMute();
      return;
    }
    // Clique na área da barra de volume inicia o arraste e aplica o valor
    if (mp.x >= sliderX - 6 && mp.x <= sliderX + sliderW + 6 && mp.y >= audioBoxY && mp.y <= audioBoxY + audioBoxH) {
      isDraggingSlider = true;
      applySliderFromMouseX(mp.x);
    }
  });

  k.onMouseMove(() => {
    if (!isDraggingSlider) return;
    if (!k.isMouseDown("left")) {
      isDraggingSlider = false;
      return;
    }
    const mp = k.mousePos();
    applySliderFromMouseX(mp.x);
  });

  k.onMouseRelease("left", () => {
    isDraggingSlider = false;
  });

  // Atalhos adicionais de teclado para ajuste fino da barra de volume ([ , ] / [ . ] e PageDown / PageUp)
  const adjustVol = (delta) => {
    if (typeof audio.adjustVolume === "function") audio.adjustVolume(delta);
  };
  k.onKeyPress(",", () => adjustVol(-5));
  k.onKeyPress("<", () => adjustVol(-5));
  k.onKeyPress(".", () => adjustVol(5));
  k.onKeyPress(">", () => adjustVol(5));
  k.onKeyPress("pagedown", () => adjustVol(-10));
  k.onKeyPress("pageup", () => adjustVol(10));

  k.onSceneLeave(() => {
    unsubscribeAudio();
  });

  return { timerText, updateTimer, updateAugusto, syncAudioHud };
}

export function registerLevel(k, def) {
  k.scene(def.id, () => {
    let active = true;
    let levelTime = 0;
    let col = def.startCol;
    let row = def.startRow;
    const safeRows = new Set(def.safeRows || [def.startRow, def.goalRow]);
    const coxPos = campaign.coxinhaPositions[def.id];
    Object.assign(levelDebug, {
      scene: def.id,
      levelId: def.id,
      time: 0,
      col,
      row,
      playerGridX: col,
      playerGridY: row,
      active: true,
      clocksHit: 0,
      coxinhasCollected: getCollectedCoxinhaCount(),
      allCoxinhas: hasAllCoxinhas(),
      coxinha: coxPos ? { col: coxPos.col, row: coxPos.row, collected: isCoxinhaCollected(def.id) } : null,
    });

    campaign.levelId = def.id;
    audio.playMusic();

    // 1. Cenário (limpo, sem rótulos de localização das calçadas)
    drawFloor(k, def.floor);

    // 1b. Feedback temporário de 3s ao pressionar [S] tentando andar para trás
    setupBackwardWarning(k, { isAllowed: () => active, fixed: false });

    // 2. HUD: cronômetro global (Mateus) + nome da fase + Augusto (easter egg) + Kelly (áudio + barra de volume)
    const { updateTimer, updateAugusto } = createStageHud(k, {
      levelName: def.name,
      timeLeft: campaign.timeLeft,
      coxinhaCount: getCollectedCoxinhaCount(),
      fixed: false,
    });

    // 2b. Coxinha colecionável da fase (1 por fase, posição aleatória válida e alcançável).
    // Ignorada completamente pelos inimigos; apenas Anna interage com ela.
    let coxinhaObj = null;
    if (coxPos && !isCoxinhaCollected(def.id)) {
      coxinhaObj = k.add([
        k.sprite("coxinha", { width: 36, height: 36 }),
        k.pos(coxPos.col * GRID_SIZE + 22, coxPos.row * GRID_SIZE + 22),
        k.area({ scale: 0.85 }),
        k.z(4),
        "coxinha",
        { levelId: def.id, col: coxPos.col, row: coxPos.row, collected: false },
      ]);
    }

    function handleCollectCoxinha(cox) {
      if (
        !active ||
        !cox ||
        cox.collected ||
        (typeof cox.exists === "function" && !cox.exists()) ||
        isCoxinhaCollected(def.id)
      ) {
        if (cox && typeof cox.exists === "function" && !cox.exists() && coxinhaObj === cox) {
          coxinhaObj = null;
        }
        return;
      }
      cox.collected = true;
      collectCoxinha(def.id);
      k.destroy(cox);
      coxinhaObj = null;

      if (typeof audio.playCollect === "function") {
        audio.playCollect();
      }

      const count = getCollectedCoxinhaCount();
      levelDebug.coxinhasCollected = count;
      levelDebug.allCoxinhas = hasAllCoxinhas();
      if (levelDebug.coxinha) levelDebug.coxinha.collected = true;
      updateAugusto(count);
    }

    // 3. Anna
    const player = k.add([
      k.sprite("anna_costas", { width: ANNA_SPRITE_SIZE, height: ANNA_SPRITE_SIZE }),
      k.pos(col * GRID_SIZE + ANNA_CELL_OFFSET, row * GRID_SIZE + ANNA_CELL_OFFSET),
      k.area({ scale: 0.75 }),
      k.z(10),
      "player",
    ]);

    function updatePlayerVisual(direction) {
      const sprite = { up: "anna_costas", left: "anna_esquerda", right: "anna_direita" }[direction];
      player.use(k.sprite(sprite, { width: ANNA_SPRITE_SIZE, height: ANNA_SPRITE_SIZE }));
      player.pos.x = col * GRID_SIZE + ANNA_CELL_OFFSET;
      player.pos.y = row * GRID_SIZE + ANNA_CELL_OFFSET;
    }

    // 4. Movimento em grade: esquerda, direita e frente (sem recuo)
    function movePlayer(dx, dy, dir) {
      if (!active) return;
      if (dy > 0) return;
      const newCol = col + dx;
      const newRow = row + dy;
      if (newCol < 0 || newCol >= COLS) return;
      if (newRow < 0 || newRow >= ROWS) return;

      col = newCol;
      row = newRow;
      levelDebug.col = col;
      levelDebug.row = row;
      levelDebug.playerGridX = col;
      levelDebug.playerGridY = row;
      updatePlayerVisual(dir);

      if (coxinhaObj && !coxinhaObj.collected && col === coxinhaObj.col && row === coxinhaObj.row) {
        handleCollectCoxinha(coxinhaObj);
      }

      if (row === def.goalRow) {
        active = false;
        levelDebug.active = false;
        campaign.timeLeft += LEVEL_COMPLETE_BONUS; // bônus de +8s aplicado exatamente uma vez
        const nextScene = sceneAfter(def.id);
        if (nextScene === "quiz" || nextScene === "chegada_uniceplac") {
          k.go(nextScene, { remainingTime: Math.ceil(campaign.timeLeft) });
        } else {
          k.go(nextScene);
        }
      }
    }
    k.onKeyPress("left", () => movePlayer(-1, 0, "left"));
    k.onKeyPress("a", () => movePlayer(-1, 0, "left"));
    k.onKeyPress("right", () => movePlayer(1, 0, "right"));
    k.onKeyPress("d", () => movePlayer(1, 0, "right"));
    k.onKeyPress("up", () => movePlayer(0, -1, "up"));
    k.onKeyPress("w", () => movePlayer(0, -1, "up"));

    // 5. Obstáculos e relógios inimigos (posição calculada a partir do tempo da fase).
    // Nunca são gerados em linhas seguras (safeRows) e nunca interagem entre si.
    const obstacles = [];
    def.lanes.forEach((lane) => {
      if (safeRows.has(lane.row)) return;
      for (let i = 0; i < lane.count; i++) {
        const isClock = lane.type === "relogio";
        const obs = k.add([
          k.sprite(lane.sprite, { width: lane.width, height: lane.height }),
          k.pos(obstacleX(lane, i, 0), lane.row * GRID_SIZE + (GRID_SIZE - lane.height) / 2),
          k.area({ scale: 0.85 }),
          k.z(isClock ? 6 : 5),
          "obstacle",
          { lane, index: i, enemyType: lane.type, collected: false },
        ]);
        obstacles.push(obs);
      }
    });

    function updateTimerHud() {
      updateTimer(campaign.timeLeft);
    }

    // 6. Atualização: cronômetro global e obstáculos
    k.onUpdate(() => {
      if (!active) return;
      const dt = k.dt();
      levelTime += dt;
      campaign.timeLeft -= dt;

      if (campaign.timeLeft <= 0) {
        campaign.timeLeft = 0;
        active = false;
        levelDebug.active = false;
        k.go("gameover", { reason: "timeout" });
        return;
      }

      updateTimerHud();

      obstacles.forEach((o) => {
        if (!o.collected) {
          o.pos.x = obstacleX(o.lane, o.index, levelTime);
        }
      });

      Object.assign(levelDebug, {
        scene: def.id,
        levelId: def.id,
        time: levelTime,
        col,
        row,
        playerGridX: col,
        playerGridY: row,
        active,
        coxinhasCollected: getCollectedCoxinhaCount(),
        allCoxinhas: hasAllCoxinhas(),
      });
    });

    // 7a. Coleta da coxinha por contato com Anna (sem alterar cronômetro ou inimigos)
    player.onCollide("coxinha", (cox) => {
      handleCollectCoxinha(cox);
    });

    // 7. Colisão com Anna:
    // - Zonas seguras (safeRows) garantem imunidade total.
    // - Relógio ("relogio"): não é letal; toca sfx_relogio, subtrai CLOCK_TIME_PENALTY,
    //   destrói apenas aquele relógio e só causa derrota se zerar o cronômetro global.
    // - Obstáculo letal ("onibus" ou "sono"): toca o som específico e vai para Game Over.
    player.onCollide("obstacle", (obs) => {
      if (!active) return;
      if (safeRows.has(row)) return;

      if (obs.enemyType === "relogio") {
        if (obs.collected) return;
        obs.collected = true;
        const idx = obstacles.indexOf(obs);
        if (idx !== -1) obstacles.splice(idx, 1);
        k.destroy(obs);

        audio.playHit("relogio");
        levelDebug.clocksHit = (levelDebug.clocksHit || 0) + 1;
        campaign.timeLeft = Math.max(0, campaign.timeLeft - CLOCK_TIME_PENALTY);
        updateTimerHud();

        if (campaign.timeLeft <= 0) {
          active = false;
          levelDebug.active = false;
          k.go("gameover", { reason: "timeout" });
        }
        return;
      }

      active = false;
      levelDebug.active = false;
      const enemyType = obs.enemyType === "sono" ? "sono" : "onibus";
      audio.playHit(enemyType);
      k.go("gameover", { reason: "collision", enemyType });
    });
  });
}
