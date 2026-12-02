// Project Anna — js/dialogs.js
// Estrutura centralizada de NPCs, diálogos comuns e dicas secretas da prova.
//
// ATENÇÃO:
// - As falas comuns abaixo são textos temporários de estrutura/teste.
//   Substitua pelos diálogos definitivos aprovados quando disponíveis.
// - As 3 dicas secretas da prova também estão com conteúdo temporário claramente marcado.
//   Substitua os campos `hintText` pelas 3 dicas definitivas da prova quando forem definidas.

export const NPC_ORIENTATIONS = ["costas", "esquerda", "direita"];

export const NPCS = {
  augusto: {
    id: "augusto",
    name: "Augusto",
    spriteLeft: "augusto_esquerda",
    sprites: {
      costas: "augusto_costas",
      esquerda: "augusto_esquerda",
      direita: "augusto_direita",
    },
    balloonSprite: "balao_augusto",
  },
  kelly: {
    id: "kelly",
    name: "Kelly",
    spriteLeft: "kelly_esquerda",
    sprites: {
      costas: "kelly_costas",
      esquerda: "kelly_esquerda",
      direita: "kelly_direita",
    },
    balloonSprite: "balao_kelly",
  },
  mateus: {
    id: "mateus",
    name: "Mateus",
    spriteLeft: "mateus_esquerda",
    sprites: {
      costas: "mateus_costas",
      esquerda: "mateus_esquerda",
      direita: "mateus_direita",
    },
    balloonSprite: "balao_mateus",
  },
};

export const NPC_IDS = ["augusto", "kelly", "mateus"];

let lastOrientationComboKey = null;

// Sorteia independentemente uma orientação ("costas", "esquerda" ou "direita") para cada NPC
// a cada entrada na Fase 0, evitando repetir a mesma combinação consecutiva.
export function rollNpcOrientations() {
  let result = null;
  let comboKey = "";
  for (let attempt = 0; attempt < 10; attempt++) {
    result = {};
    for (const npcId of NPC_IDS) {
      const dir = NPC_ORIENTATIONS[Math.floor(Math.random() * NPC_ORIENTATIONS.length)];
      result[npcId] = {
        orientation: dir,
        sprite: NPCS[npcId].sprites[dir],
      };
    }
    comboKey = NPC_IDS.map((id) => result[id].orientation).join("|");
    if (comboKey !== lastOrientationComboKey) break;
  }
  lastOrientationComboKey = comboKey;
  return result;
}

// Marcos fixos de mortes que desbloqueiam as dicas secretas (ordem fixa: 1 -> 2 -> 3).
export const HINT_MILESTONES = {
  10: 1,
  15: 2,
  20: 3,
};

// [TEMPORÁRIO - SUBSTITUIR PELAS FALAS DEFINITIVAS DE INCENTIVO / MOTIVAÇÃO / ESTUDO]
export const COMMON_DIALOGS = [
  { npcId: "augusto", text: "Respira fundo, Anna! Na próxima tentativa você passa voando!" },
  { npcId: "augusto", text: "Se precisar de energia, lembra das coxinhas no caminho!" },
  { npcId: "kelly", text: "Calma, Anna! Olha bem o ritmo dos ônibus antes de atravessar." },
  { npcId: "kelly", text: "Você revisou a matéria ontem, confia no que estudou!" },
  { npcId: "mateus", text: "Ainda dá tempo, Anna! Mantém o foco que a prova te espera." },
  { npcId: "mateus", text: "Um passo de cada vez no corredor e olho vivo na travessia!" },
];

// [TEMPORÁRIO - INSERIR AQUI OS TEXTOS DEFINITIVOS DAS 3 DICAS SECRETAS DA PROVA]
// Cada dica é apresentada exatamente uma vez, na ordem 1 -> 2 -> 3, nos marcos 10, 15 e 20 mortes,
// sempre introduzida naturalmente com a expressão exata "dica pra prova".
export const SECRET_EXAM_HINTS = {
  1: {
    hintNumber: 1,
    // [TEMPORÁRIO - SUBSTITUIR PELO CONTEÚDO DEFINITIVO DA DICA 1]
    text: "Ei, Anna! Antes de você sair, pega essa dica pra prova: [CONTEÚDO TEMPORÁRIO DA DICA 1 — INSERIR DEFINITIVO].",
  },
  2: {
    hintNumber: 2,
    // [TEMPORÁRIO - SUBSTITUIR PELO CONTEÚDO DEFINITIVO DA DICA 2]
    text: "Anna, lembrei de uma coisa importante — uma dica pra prova: [CONTEÚDO TEMPORÁRIO DA DICA 2 — INSERIR DEFINITIVO].",
  },
  3: {
    hintNumber: 3,
    // [TEMPORÁRIO - SUBSTITUIR PELO CONTEÚDO DEFINITIVO DA DICA 3]
    text: "Essa vai te salvar lá na frente, anota a dica pra prova: [CONTEÚDO TEMPORÁRIO DA DICA 3 — INSERIR DEFINITIVO].",
  },
};
