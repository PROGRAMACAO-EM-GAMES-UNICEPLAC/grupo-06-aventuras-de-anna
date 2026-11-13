// Project Anna — js/state.js
// Estado da campanha (Project Anna 2.0). Módulo puro: não depende do Kaboom.js.
// Guarda o que precisa sobreviver à troca de cenas: fase atual, cronômetro GLOBAL e coxinhas coletadas.

import { CAMPAIGN_TIME_LIMIT } from "./config.js?v=6.4.0";
import { NPCS, NPC_IDS, HINT_MILESTONES, COMMON_DIALOGS, SECRET_EXAM_HINTS } from "./dialogs.js?v=6.4.0";

// Cena inicial da campanha ao iniciar/reiniciar (Fase 0: Corredor da casa).
export const FIRST_CAMPAIGN_SCENE = "fase0";

// Ordem das fases de obstáculos da campanha (Casa -> Rua -> Rua Final).
export const LEVEL_ORDER = ["casa", "rua", "rua_final"];

// Cena exibida imediatamente após concluir a Fase 3 (Chegada automática na fachada da UNICEPLAC -> Quiz).
export const UNICEPLAC_ARRIVAL_SCENE = "chegada_uniceplac";
export const AFTER_LAST_LEVEL_SCENE = UNICEPLAC_ARRIVAL_SCENE;

// Colunas e linhas válidas e alcançáveis para posicionamento aleatório da coxinha em cada fase.
export const COXINHA_VALID_COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const COXINHA_VALID_ROWS = {
  casa: [2, 3, 4, 5, 6],
  rua: [2, 3, 4, 5, 6],
  rua_final: [2, 3, 4, 5, 6],
};

// Sorteia uma posição válida { col, row } para a coxinha da fase informada.
// Se houver uma posição anterior (prevPos), garante que a nova campanha sorteie uma célula diferente.
export function generateCoxinhaPosition(levelId, prevPos = null) {
  const rows = COXINHA_VALID_ROWS[levelId] || [2, 3, 4, 5, 6];
  const candidates = [];
  for (const r of rows) {
    for (const c of COXINHA_VALID_COLS) {
      if (prevPos && prevPos.col === c && prevPos.row === r) continue;
      candidates.push({ col: c, row: r });
    }
  }
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx];
}

export const campaign = {
  attemptId: 1,
  levelId: LEVEL_ORDER[0],
  timeLeft: CAMPAIGN_TIME_LIMIT,
  coxinhas: {
    casa: false,
    rua: false,
    rua_final: false,
  },
  coxinhaAttemptIds: {
    casa: 0,
    rua: 0,
    rua_final: 0,
  },
  coxinhaPositions: {
    casa: generateCoxinhaPosition("casa"),
    rua: generateCoxinhaPosition("rua"),
    rua_final: generateCoxinhaPosition("rua_final"),
  },
};

// Registra a coleta da coxinha da fase atual na tentativa em andamento.
export function collectCoxinha(levelId) {
  if (!(levelId in campaign.coxinhas)) return false;
  if (campaign.coxinhas[levelId] && campaign.coxinhaAttemptIds[levelId] === campaign.attemptId) {
    return false;
  }
  campaign.coxinhas[levelId] = true;
  campaign.coxinhaAttemptIds[levelId] = campaign.attemptId;
  return true;
}

// Verifica se a coxinha de determinada fase já foi coletada nesta tentativa.
export function isCoxinhaCollected(levelId) {
  return Boolean(
    campaign.coxinhas[levelId] &&
      (campaign.coxinhaAttemptIds[levelId] === campaign.attemptId || campaign.coxinhaAttemptIds[levelId] === 0)
  );
}

// Retorna quantas coxinhas (0 a 3) foram coletadas na tentativa atual.
export function getCollectedCoxinhaCount() {
  return LEVEL_ORDER.filter((id) => Boolean(campaign.coxinhas[id])).length;
}

// Retorna true se todas as 3 coxinhas tiverem sido coletadas na mesma tentativa atual.
export function hasAllCoxinhas() {
  return LEVEL_ORDER.every(
    (id) =>
      Boolean(campaign.coxinhas[id]) &&
      (campaign.coxinhaAttemptIds[id] === campaign.attemptId || campaign.coxinhaAttemptIds[id] === 0)
  );
}

// Nova tentativa: sempre recomeça em Casa com o cronômetro cheio, zera as coletas e sorteia novas posições.
export function resetCampaign() {
  campaign.attemptId += 1;
  campaign.levelId = LEVEL_ORDER[0];
  campaign.timeLeft = CAMPAIGN_TIME_LIMIT;
  campaign.coxinhas = {
    casa: false,
    rua: false,
    rua_final: false,
  };
  campaign.coxinhaAttemptIds = {
    casa: 0,
    rua: 0,
    rua_final: 0,
  };
  campaign.coxinhaPositions = {
    casa: generateCoxinhaPosition("casa", campaign.coxinhaPositions?.casa),
    rua: generateCoxinhaPosition("rua", campaign.coxinhaPositions?.rua),
    rua_final: generateCoxinhaPosition("rua_final", campaign.coxinhaPositions?.rua_final),
  };
}

// Nome da cena que vem depois da fase informada.
export function sceneAfter(levelId) {
  const next = LEVEL_ORDER[LEVEL_ORDER.indexOf(levelId) + 1];
  return next ?? AFTER_LAST_LEVEL_SCENE;
}

// =========================================================================
// CONTADOR OCULTO DE MORTES E DESBLOQUEIO DE DICAS SECRETAS DA PROVA
// =========================================================================
// Mantido em objeto separado de `campaign` para NÃO ser zerado por `resetCampaign()`.
// Armazenado apenas em memória durante a sessão (padrão do projeto, sem localStorage).
export const deathProgress = {
  deathCount: 0,
  shownHints: [],
  lastNpcId: null,
  lastCommonText: null,
  pendingDialog: null,
};

function pickNextNpcId(preferredNpcId = null) {
  if (preferredNpcId && preferredNpcId !== deathProgress.lastNpcId) {
    return preferredNpcId;
  }
  const candidates = NPC_IDS.filter((id) => id !== deathProgress.lastNpcId);
  const pool = candidates.length > 0 ? candidates : NPC_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickCommonDialog() {
  let candidates = COMMON_DIALOGS.filter(
    (d) => d.npcId !== deathProgress.lastNpcId && d.text !== deathProgress.lastCommonText
  );
  if (candidates.length === 0) {
    candidates = COMMON_DIALOGS.filter((d) => d.text !== deathProgress.lastCommonText);
  }
  if (candidates.length === 0) {
    candidates = COMMON_DIALOGS;
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// Registra uma morte (obstáculo, timeout ou falha na prova) e prepara o diálogo de retorno na Fase 0.
export function registerDeathAndPrepareDialog(reason = "collision") {
  deathProgress.deathCount += 1;
  const milestoneHint = HINT_MILESTONES[deathProgress.deathCount];

  if (milestoneHint && !deathProgress.shownHints.includes(milestoneHint)) {
    const hintDef = SECRET_EXAM_HINTS[milestoneHint];
    const npcId = pickNextNpcId();
    const npc = NPCS[npcId];
    deathProgress.shownHints.push(milestoneHint);
    deathProgress.lastNpcId = npcId;
    deathProgress.pendingDialog = {
      type: "secret_hint",
      reason,
      hintNumber: milestoneHint,
      npcId,
      npcName: npc.name,
      balloonSprite: npc.balloonSprite,
      text: hintDef.text,
    };
    return deathProgress.pendingDialog;
  }

  const chosen = pickCommonDialog();
  const npc = NPCS[chosen.npcId];
  deathProgress.lastNpcId = chosen.npcId;
  deathProgress.lastCommonText = chosen.text;
  deathProgress.pendingDialog = {
    type: "common",
    reason,
    hintNumber: null,
    npcId: chosen.npcId,
    npcName: npc.name,
    balloonSprite: npc.balloonSprite,
    text: chosen.text,
  };
  return deathProgress.pendingDialog;
}

// Consome e limpa o diálogo pendente ao entrar na Fase 0.
export function consumePendingDialog() {
  const dialog = deathProgress.pendingDialog;
  deathProgress.pendingDialog = null;
  return dialog;
}

// Utilitário exclusivo para testes automatizados.
export function resetDeathProgressForTests() {
  deathProgress.deathCount = 0;
  deathProgress.shownHints = [];
  deathProgress.lastNpcId = null;
  deathProgress.lastCommonText = null;
  deathProgress.pendingDialog = null;
}
