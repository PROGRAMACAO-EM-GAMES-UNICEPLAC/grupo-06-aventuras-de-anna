// Project Anna — main.js
// Ponto de entrada principal da campanha Project Anna 2.0:
// - Importa configurações e dados de js/config.js
// - Importa o gerenciador centralizado de áudio de js/audio.js
// - Importa o motor reutilizável de fases de js/level.js e as cutscenes/finais de js/cutscenes.js
// - Inicializa o motor Kaboom.js no canvas 1280x720 (proporção 16:9)
// - Fluxo da campanha: "menu" -> "casa" -> "rua" -> "rua_final" -> "quiz" ->
//   ("cutscene_normal" -> "ending_normal") ou ("cutscene_secreta" -> "ending_secreto") / "gameover"
//
// Kaboom.js versão: 3000.1.17
// CDN: https://cdn.jsdelivr.net/npm/kaboom@3000.1.17/dist/kaboom.mjs

import kaboom from "https://cdn.jsdelivr.net/npm/kaboom@3000.1.17/dist/kaboom.mjs";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  ANNA_SPRITE_SIZE,
  PALETTE,
  QUIZ_QUESTIONS,
  LEVELS,
} from "./config.js?v=6.4.0";
import { audio } from "./audio.js?v=6.4.0";
import { registerLevel, levelDebug } from "./level.js?v=6.4.0";
import { registerFase0 } from "./fase0.js?v=6.4.0";
import { registerCutscenesAndEndings } from "./cutscenes.js?v=6.4.0";
import {
  campaign,
  resetCampaign,
  FIRST_CAMPAIGN_SCENE,
  LEVEL_ORDER,
  UNICEPLAC_ARRIVAL_SCENE,
  collectCoxinha,
  isCoxinhaCollected,
  getCollectedCoxinhaCount,
  hasAllCoxinhas,
  deathProgress,
  registerDeathAndPrepareDialog,
  resetDeathProgressForTests,
} from "./state.js?v=6.4.0";

const canvas = document.getElementById("game-canvas");

// Inicialização do motor Kaboom.js
const k = kaboom({
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  canvas: canvas,
  scale: 1,
  letterbox: true,
  background: PALETTE.bg,
});

// Inicializa o sistema centralizado de áudio com a instância do Kaboom
audio.init(k);

// Helpers de teste e automação expostos no window de forma controlada
window.__triggerTimeout = () => k.go("gameover", { reason: "timeout" });
window.__triggerQuiz = (remaining = 40) => k.go("quiz", { remainingTime: remaining });
window.__triggerCollision = (type = "onibus") => {
  const enemyType = type === "sono" ? "sono" : "onibus";
  audio.playHit(enemyType);
  k.go("gameover", { reason: "collision", enemyType });
};
window.__audioManager = audio;
window.__campaign = campaign;
window.__campaignHelpers = {
  resetCampaign,
  collectCoxinha,
  isCoxinhaCollected,
  getCollectedCoxinhaCount,
  hasAllCoxinhas,
};
window.__levelDebug = levelDebug;
window.__deathProgress = deathProgress;
window.__resetDeathProgress = resetDeathProgressForTests;
window.__go = (scene, data) => k.go(scene, data);

// Nova tentativa: cronômetro cheio e volta sempre para a Fase 0 (Corredor).
function startCampaign() {
  audio.onPlayerRespawn();
  resetCampaign();
  k.go(FIRST_CAMPAIGN_SCENE);
}

// Nota: a tecla global 'M' (Mute/Unmute) é gerenciada centralmente por audio.setupGlobalKeyListener()
// em js/audio.js, funcionando em todas as cenas sem duplicação de listeners.

// Helper para carregar sprites cuja imagem original ultrapassa o limite de 2048x2048 do TexPacker do Kaboom 3000.1.17:
// Preserva o arquivo PNG original intacto em disco e redimensiona em memória via Canvas 2D apenas quando necessário para caber no atlas WebGL.
function loadAtlasSafeSprite(name, url, targetWidth, targetHeight, options = {}) {
  const ready = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const cnv = document.createElement("canvas");
      cnv.width = targetWidth;
      cnv.height = targetHeight;
      const ctx = cnv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      resolve(cnv);
    };
    img.onerror = (err) => reject(err);
    img.src = url;
  });
  k.load(
    ready.then((cnv) => {
      k.loadSprite(name, cnv, options);
    })
  );
}

// -------------------------------------------------------------
// 1. CARREGAMENTO DOS ASSETS GRÁFICOS
// -------------------------------------------------------------
function loadGameAssets() {
  // Sprites de Anna
  k.loadSprite("anna_costas", "assets/sprites/anna_costas.png");
  k.loadSprite("anna_esquerda", "assets/sprites/anna_esquerda.png");
  k.loadSprite("anna_direita", "assets/sprites/anna_direita.png");

  // Sprites de Obstáculos (Ônibus e Sono)
  k.loadSprite("onibus_azul_dir", "assets/sprites/onibus_azul_direita.png");
  k.loadSprite("onibus_azul_esq", "assets/sprites/onibus_azul_esquerda.png");
  k.loadSprite("onibus_amarelo_dir", "assets/sprites/onibus_amarelo_direita.png");
  k.loadSprite("onibus_amarelo_esq", "assets/sprites/onibus_amarelo_esquerda.png");
  k.loadSprite("onibus_creme_dir", "assets/sprites/onibus_creme_direita.png");
  k.loadSprite("onibus_creme_esq", "assets/sprites/onibus_creme_esquerda.png");
  k.loadSprite("sono_nuvem", "assets/sprites/sono_nuvem.png");

  // HUD, Colecionáveis e Cenários
  k.loadSprite("relogio_hud", "assets/sprites/relogio_hud.png");
  k.loadSprite("coxinha", "assets/sprites/coxinha.png");
  k.loadSprite("hud_augusto_01_uma_coxinha", "assets/ui/hud/hud_augusto_01_uma_coxinha.png");
  k.loadSprite("hud_augusto_02_duas_coxinhas", "assets/ui/hud/hud_augusto_02_duas_coxinhas.png");
  k.loadSprite("hud_augusto_03_coroa", "assets/ui/hud/hud_augusto_03_coroa.png");
  k.loadSprite("hud_kelly_01_vigorosa", "assets/ui/hud/hud_kelly_01_vigorosa.png");
  k.loadSprite("hud_kelly_02_normal", "assets/ui/hud/hud_kelly_02_normal.png");
  k.loadSprite("hud_kelly_03_triste", "assets/ui/hud/hud_kelly_03_triste.png");
  k.loadSprite("hud_mateus_01_calmo", "assets/ui/hud/hud_mateus_01_calmo.png");
  k.loadSprite("hud_mateus_02_impaciente", "assets/ui/hud/hud_mateus_02_impaciente.png");
  k.loadSprite("hud_mateus_03_alarme", "assets/ui/hud/hud_mateus_03_alarme.png");
  k.loadSprite("bg_asfalto", "assets/backgrounds/pista_asfalto_320.png");
  k.loadSprite("bg_faculdade", "assets/backgrounds/calcada_faculdade.png");

  // Piso da casa (Kit_piso_casa_lilas): ladrilhos A/B 80x80
  k.loadSprite("casa_piso_a", "assets/backgrounds/casa_piso_ladrilho_a.png");
  k.loadSprite("casa_piso_b", "assets/backgrounds/casa_piso_ladrilho_b.png");

  // Piso da rua e calçadas (Kit_pista_pixel, Kit_calcada_casa_rio, Kit_calcada_rio_asfalto, Kit_calcada_faculdade)
  k.loadSprite("rua_asfalto_base", "assets/backgrounds/rua_asfalto_base_320.png");
  k.loadSprite("rua_tracejado", "assets/backgrounds/rua_tracejado_80x6.png");
  k.loadSprite("calcada_borda_sup", "assets/backgrounds/calcada_borda_sup_1280x12.png");
  k.loadSprite("calcada_borda_inf", "assets/backgrounds/calcada_borda_inf_1280x12.png");
  k.loadSprite("calcada_rio_piso", "assets/backgrounds/calcada_rio_piso_1280x136.png");
  k.loadSprite("calcada_fase1_inicial", "assets/backgrounds/calcada_fase1_inicial_1280x80.png");
  k.loadSprite("calcada_fase1_final", "assets/backgrounds/calcada_fase1_final_1280x80.png");
  k.loadSprite("calcada_urbana", "assets/backgrounds/calcada_urbana_1280x80.png");
  k.loadSprite("calcada_faculdade_80", "assets/backgrounds/calcada_faculdade_1280x80.png");
  k.loadSprite("uniceplac_fachada", "assets/backgrounds/uniceplac_fachada_1280x720.png");

  // Fase 0: Casa completa, sono dos pets, NPCs e balões de diálogo
  k.loadSprite("casa_completa_base", "assets/backgrounds/casa_completa_base.png");
  k.loadSprite("sono_zzz", "assets/sprites/sono_zzz_spritesheet.png", { sliceX: 32 });
  for (const npc of ["augusto", "kelly", "mateus"]) {
    k.loadSprite(`${npc}_costas`, `assets/sprites/${npc}_costas.png`);
    k.loadSprite(`${npc}_esquerda`, `assets/sprites/${npc}_esquerda.png`);
    k.loadSprite(`${npc}_direita`, `assets/sprites/${npc}_direita.png`);
    k.loadSprite(`balao_${npc}`, `assets/ui/balao_${npc}.png`);
  }

  // Menu Inicial (Etapa 3.1 — Tela_Inicial_Anna)
  // Nota técnica: Em Kaboom 3000.1.17 o TexPacker possui limite máximo de 2048x2048 por textura.
  // Os arquivos originais panorama.png (2172x724) e anna_correndo_spritesheet.png (4096x512) são preservados intactos em assets/ui/menu/
  // e carregados no atlas WebGL via loadAtlasSafeSprite (2048x683 e 2048x256, ainda acima da resolução de exibição na tela).
  loadAtlasSafeSprite("menu_panorama", "assets/ui/menu/panorama.png", 2048, 683);
  loadAtlasSafeSprite("menu_anna_correndo", "assets/ui/menu/anna_correndo_spritesheet.png", 2048, 256, { sliceX: 8 });
  k.loadSprite("menu_titulo", "assets/ui/menu/titulo.png");
  k.loadSprite("menu_botao_iniciar", "assets/ui/menu/botao_iniciar.png");
  k.loadSprite("menu_frase", "assets/ui/menu/frase.png");

  // Telas de Game Over (Etapa 4.1 — Finais_Anna_6_Telas_Paleta_Revisada, 1672x941 px cada)
  k.loadSprite("gameover_onibus", "assets/ui/gameover/Game_Over_Onibus.png");
  k.loadSprite("gameover_sono", "assets/ui/gameover/Game_Over_Sono.png");
  k.loadSprite("gameover_tempo", "assets/ui/gameover/Game_Over_Tempo.png");
  k.loadSprite("gameover_prova", "assets/ui/gameover/Game_Over_Prova.png");

  // Prova Final / Quiz (Etapa 5.1 — Tela_Prova_Editavel, base 1787x880 px)
  k.loadSprite("quiz_fundo", "assets/ui/quiz/fundo_prova.png");
  k.loadSprite("quiz_alt_normal", "assets/ui/quiz/alternativa_normal.png");
  k.loadSprite("quiz_alt_selecionada", "assets/ui/quiz/alternativa_selecionada.png");
  k.loadSprite("quiz_caneta_azul", "assets/ui/quiz/caneta_azul.png");
  k.loadSprite("quiz_logo_uniceplac", "assets/ui/quiz/logo_uniceplac.png");
  k.loadFont("prova_mono", "assets/fonts/DejaVuSansMono.ttf");

  // Finais Normal e Secreto (Etapa 6.1 e 6.2 — Finais_Anna_6_Telas_Paleta_Revisada, 1672x941 px)
  k.loadSprite("ending_vitoria", "assets/ui/endings/Vitoria.png");
  k.loadSprite("ending_secreto_coxinhas", "assets/ui/endings/Final_Alternativo_Coxinhas.png");
}

loadGameAssets();

// -------------------------------------------------------------
// 2. CENA: MENU INICIAL ("menu" — Etapa 3.1: Tela_Inicial_Anna)
// -------------------------------------------------------------
// Configuração original de Tela_Inicial_Anna/config.json + codigo/movimento.js,
// adaptada da composição de referência (1600x900) para o canvas do jogo (1280x720) com escala 0.8.
const MENU_REF_CONFIG = {
  canvas: { width: 1600, height: 900 },
  duration: 8.4,
  transition: 0.42,
  panorama: { width: 2172, height: 724 },
  cameraEndInset: 280,
  camera: { zoom: 1.35, anchorY: 1, offsetY: 0 },
  runner: {
    frames: 8,
    fps: 20 / 3, // 6.666666666666667 FPS (ciclo completo de 8 poses em 1.2s)
    cellWidth: 512,
    cellHeight: 512,
    x: 140,
    y: 490,
    width: 300,
    height: 300,
    groundY: 775,
    bob: 1,
    shadowWidth: 42.5,
    shadowHeight: 4,
  },
  logo: {
    x: 570,
    y: 22,
    width: 460,
    height: 318.13084112149534,
    nativeWidth: 642,
    nativeHeight: 444,
  },
  button: {
    x: 600,
    y: 399.19354838709677,
    width: 400,
    height: 101.61290322580645,
    nativeWidth: 496,
    nativeHeight: 126,
  },
  tagline: {
    text: "Não é só uma prova... é sobrevivência.",
    x: 1194,
    y: 782,
    width: 400,
    height: 112,
    nativeWidth: 400,
    nativeHeight: 112,
  },
};

function computeMenuFraming(c = MENU_REF_CONFIG) {
  const camera = c.camera || {};
  const height = c.canvas.height * (camera.zoom || 1);
  const scale = height / c.panorama.height;
  return {
    scale,
    height,
    width: c.panorama.width * scale,
    y: (c.canvas.height - height) * (camera.anchorY ?? 1) + (camera.offsetY || 0),
  };
}

function computeMenuMotionState(seconds, c = MENU_REF_CONFIG) {
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smoothstep = (v) => {
    const x = clamp01(v);
    return x * x * (3 - 2 * x);
  };
  const t = ((seconds % c.duration) + c.duration) % c.duration;
  const world = computeMenuFraming(c);
  const distance = Math.max(0, world.width - c.canvas.width - (c.cameraEndInset || 0));
  const start = c.duration - c.transition;
  return {
    time: t,
    distance,
    cameraA: (distance * (t + c.transition)) / (c.duration + c.transition),
    cameraB: (distance * Math.max(0, t - start)) / (c.duration + c.transition),
    blend: smoothstep((t - start) / c.transition),
    frame: Math.floor((t + 1e-8) * c.runner.fps) % c.runner.frames,
    bob: c.runner.bob * Math.cos((2 * Math.PI * t * c.runner.fps) / (c.runner.frames / 2)),
  };
}

k.scene("menu", () => {
  levelDebug.scene = "menu";
  levelDebug.backwardWarningVisible = false;
  levelDebug.backwardWarningText = null;
  levelDebug.backwardWarningRemaining = 0;
  levelDebug.hudAugusto = null;
  levelDebug.hudKelly = null;
  levelDebug.hudMateus = null;
  levelDebug.hudVolumeSlider = null;
  audio.stopMusic();

  const c = MENU_REF_CONFIG;
  const scale = Math.min(k.width() / c.canvas.width, k.height() / c.canvas.height); // 0.8 em 1280x720
  const ox = (k.width() - c.canvas.width * scale) / 2;
  const oy = (k.height() - c.canvas.height * scale) / 2;
  const world = computeMenuFraming(c);
  const worldScale = world.scale * scale;
  const worldY = oy + world.y * scale;

  // Fundo base de segurança na paleta original do menu (#251e36)
  k.add([k.rect(GAME_WIDTH, GAME_HEIGHT), k.pos(0, 0), k.color(37, 30, 54), k.z(0)]);

  // Panorama contínuo com dissolução cruzada (bgA + bgB) nos últimos 0,42s do ciclo de 8,4s
  const panoRenderW = world.width * scale;
  const panoRenderH = world.height * scale;
  const bgA = k.add([
    k.sprite("menu_panorama", { width: panoRenderW, height: panoRenderH }),
    k.pos(ox, worldY),
    k.z(1),
    "menuPanoramaA",
  ]);
  const bgB = k.add([
    k.sprite("menu_panorama", { width: panoRenderW, height: panoRenderH }),
    k.pos(ox, worldY),
    k.opacity(0),
    k.z(2),
    "menuPanoramaB",
  ]);

  // Sombra elíptica sob os pés de Anna (acompanha o bob vertical)
  const a = c.runner;
  const shadowWidth = a.shadowWidth || (a.width * 61) / 430;
  const shadowHeight = a.shadowHeight || 4;
  const shadow = k.add([
    k.circle(1),
    k.pos(ox + (a.x + a.width * 0.52) * scale, oy + a.groundY * scale),
    k.anchor("center"),
    k.scale(scale * shadowWidth, scale * shadowHeight),
    k.color(31, 27, 42),
    k.opacity(0.15),
    k.z(3),
    "menuRunnerShadow",
  ]);

  // Anna correndo (8 quadros em ciclo de 1,2s -> ~6,6667 FPS)
  const annaRenderW = a.width * scale;
  const annaRenderH = a.height * scale;
  const annaMenu = k.add([
    k.sprite("menu_anna_correndo", { frame: 0, width: annaRenderW, height: annaRenderH }),
    k.pos(ox + a.x * scale, oy + a.y * scale),
    k.z(4),
    "menuRunner",
  ]);

  // Logotipo ilustrado no topo
  const l = c.logo;
  k.add([
    k.sprite("menu_titulo", { width: l.width * scale, height: l.height * scale }),
    k.pos(ox + l.x * scale, oy + l.y * scale),
    k.z(5),
    "menuLogo",
  ]);

  // Botão ilustrado INICIAR JOGO centralizado (centro exato 640, 360 em 1280x720)
  const b = c.button;
  const btnBaseScale = (scale * b.width) / b.nativeWidth;
  const btnCenterX = ox + (b.x + b.width / 2) * scale;
  const btnCenterY = oy + (b.y + b.height / 2) * scale;
  const startBtn = k.add([
    k.sprite("menu_botao_iniciar"),
    k.pos(btnCenterX, btnCenterY),
    k.anchor("center"),
    k.scale(btnBaseScale),
    k.area(),
    k.z(6),
    "startButton",
  ]);

  // Interatividade visual do botão (hover)
  let isHoveringButton = false;
  startBtn.onHoverUpdate(() => {
    isHoveringButton = true;
    startBtn.scale = k.vec2(btnBaseScale * 1.05);
  });
  startBtn.onHoverEnd(() => {
    isHoveringButton = false;
    startBtn.scale = k.vec2(btnBaseScale);
  });

  // Balão com a frase "Não é só uma prova... é sobrevivência." no canto inferior direito
  const q = c.tagline;
  k.add([
    k.sprite("menu_frase", { width: q.width * scale, height: q.height * scale }),
    k.pos(ox + q.x * scale, oy + q.y * scale),
    k.z(5),
    "menuTagline",
  ]);

  let elapsed = 0;
  let manualElapsed = false;
  let starting = false;
  let startCount = 0;

  function startGame() {
    if (starting) return;
    starting = true;
    startCount += 1;
    if (levelDebug.menuState) {
      levelDebug.menuState.starting = true;
      levelDebug.menuState.startCount = startCount;
    }
    audio.playMusic(); // Primeira interação do usuário desbloqueia o áudio
    startCampaign();
  }

  startBtn.onClick(startGame);
  k.onKeyPress("enter", startGame);
  k.onKeyPress("space", startGame);

  function syncMenuAnimation(sec) {
    const s = computeMenuMotionState(sec, c);
    bgA.pos.x = ox - Math.round(s.cameraA) * scale;
    bgB.pos.x = ox - Math.round(s.cameraB) * scale;
    bgB.opacity = s.blend;
    shadow.scale = k.vec2((shadowWidth - s.bob) * scale, shadowHeight * scale);
    annaMenu.frame = s.frame;
    annaMenu.pos.y = oy + (a.y + s.bob) * scale;

    levelDebug.menuState = {
      elapsed: sec,
      cycleTime: s.time,
      duration: c.duration,
      transition: c.transition,
      scale,
      cameraA: s.cameraA,
      cameraB: s.cameraB,
      bgAX: bgA.pos.x,
      bgBX: bgB.pos.x,
      blend: s.blend,
      frame: s.frame,
      bob: s.bob,
      annaX: annaMenu.pos.x,
      annaY: annaMenu.pos.y,
      annaWidth: Math.round(c.runner.width * scale),
      annaHeight: Math.round(c.runner.height * scale),
      logoBox: {
        x: Math.round(ox + l.x * scale),
        y: Math.round(oy + l.y * scale),
        width: Math.round(l.width * scale),
        height: Math.round(l.height * scale),
      },
      buttonBox: {
        centerX: Math.round(btnCenterX),
        centerY: Math.round(btnCenterY),
        x: Math.round(ox + b.x * scale),
        y: Math.round(oy + b.y * scale),
        width: Math.round(b.width * scale),
        height: Math.round(b.height * scale),
        hover: isHoveringButton,
        scaleRatio: startBtn.scale.x / btnBaseScale,
      },
      taglineBox: {
        x: Math.round(ox + q.x * scale),
        y: Math.round(oy + q.y * scale),
        width: Math.round(q.width * scale),
        height: Math.round(q.height * scale),
        text: q.text,
      },
      starting,
      startCount,
    };
  }

  // Permite posicionar o tempo do menu deterministicamente em testes automatizados
  window.__setMenuElapsed = (sec) => {
    if (sec === null || sec === undefined) {
      manualElapsed = false;
      return;
    }
    manualElapsed = true;
    elapsed = Number(sec) || 0;
    syncMenuAnimation(elapsed);
  };

  syncMenuAnimation(0);
  k.onUpdate(() => {
    if (!manualElapsed) {
      elapsed += k.dt();
    }
    syncMenuAnimation(elapsed);
  });
});

// -------------------------------------------------------------
// 3. FASES DA CAMPANHA E CUTSCENES (js/fase0.js, js/level.js e js/cutscenes.js)
// -------------------------------------------------------------
registerFase0(k, { onCompleteScene: LEVEL_ORDER[0] });
registerLevel(k, LEVELS.casa);
registerLevel(k, LEVELS.rua);
registerLevel(k, LEVELS.rua_final);
registerCutscenesAndEndings(k, { startCampaign });

// -------------------------------------------------------------
// 3b. CENA: CHEGADA AUTOMÁTICA À FACHADA DA UNICEPLAC ("chegada_uniceplac")
// -------------------------------------------------------------
// Sequência visual automática (~5.0s) exibida após Anna concluir a goalRow da Fase 3 ("rua_final").
// - Cronômetro pausado (com o bônus de +8s já aplicado exatamente uma vez na conclusão da Fase 3).
// - Sem obstáculos ou colisões ativos.
// - Anna inicia na base do caminho frontal (x = 640, pés em y = 624 -> topo em y = 572),
//   caminha continuamente pelo eixo central (x = 640), atravessa a calçada frontal (y = 536..624),
//   o caminho central entre os corrimãos (y = 432..536) e a faixa de pedestres (y = 352..432),
//   entrando pela abertura central da portaria (x = 560..720, y = 352) antes de abrir o Quiz.
k.scene(UNICEPLAC_ARRIVAL_SCENE, (data = {}) => {
  const remainingTime = data.remainingTime ?? Math.ceil(campaign.timeLeft);
  const ARRIVAL_DURATION = 5.0; // segundos
  const ANNA_CENTER_X = 640;
  const ANNA_TOP_LEFT_X = ANNA_CENTER_X - ANNA_SPRITE_SIZE / 2; // 614 (centro exato em x = 640)
  const START_Y = 624 - ANNA_SPRITE_SIZE; // 572 (pés exatamente na base da calçada frontal y = 624)
  const END_Y = 352 - ANNA_SPRITE_SIZE;   // 300 (pés cruzando a abertura central da portaria y = 352)

  let elapsed = 0;
  let transitionDone = false;

  Object.assign(levelDebug, {
    scene: UNICEPLAC_ARRIVAL_SCENE,
    levelId: UNICEPLAC_ARRIVAL_SCENE,
    time: 0,
    active: false, // cronômetro e obstáculos inativos durante a chegada
    backwardWarningVisible: false,
    backwardWarningText: null,
    backwardWarningRemaining: 0,
    hudAugusto: null,
    hudKelly: null,
    hudMateus: null,
    hudVolumeSlider: null,
    remainingTime,
    annaX: ANNA_CENTER_X,
    annaY: START_Y,
    annaFeetY: START_Y + ANNA_SPRITE_SIZE,
    coxinhasCollected: getCollectedCoxinhaCount(),
    allCoxinhas: hasAllCoxinhas(),
  });

  audio.playMusic();

  // Cenário completo da fachada da UNICEPLAC (1280x720, escala 1:1)
  k.add([
    k.sprite("uniceplac_fachada", { width: GAME_WIDTH, height: GAME_HEIGHT }),
    k.pos(0, 0),
    k.z(0),
  ]);

  // Anna posicionada no eixo central (x = 640), caminhando de costas rumo à portaria
  const anna = k.add([
    k.sprite("anna_costas", { width: ANNA_SPRITE_SIZE, height: ANNA_SPRITE_SIZE }),
    k.pos(ANNA_TOP_LEFT_X, START_Y),
    k.z(10),
    "player",
  ]);

  k.onUpdate(() => {
    if (transitionDone) return;
    elapsed += k.dt();
    const progress = Math.min(1, elapsed / ARRIVAL_DURATION);
    const currentY = START_Y + (END_Y - START_Y) * progress;
    anna.pos.x = ANNA_TOP_LEFT_X;
    anna.pos.y = currentY;

    // Suave efeito de entrada nos últimos instantes ao cruzar o vão da portaria
    if (progress > 0.9) {
      anna.opacity = Math.max(0, 1 - (progress - 0.9) / 0.1);
    }

    levelDebug.time = elapsed;
    levelDebug.annaX = ANNA_CENTER_X;
    levelDebug.annaY = currentY;
    levelDebug.annaFeetY = currentY + ANNA_SPRITE_SIZE;

    if (elapsed >= ARRIVAL_DURATION) {
      transitionDone = true;
      k.go("quiz", { remainingTime });
    }
  });
});

// -------------------------------------------------------------
// 4. CENA: PROVA FINAL ("quiz" — Etapa 5.1: Tela_Prova_Editavel)
// -------------------------------------------------------------
// Coordenadas de referência da composição oficial (1787x880 px) baseadas em
// Tela_Prova_Editavel/codigo/dados.js, codigo/prova-kaboom.js e svg/tela_completa_editavel.svg.
const QUIZ_REF = {
  nativeWidth: 1787,
  nativeHeight: 880,
  topBarHeight: 78,
  sheet: { x: 120, y: 106, width: 1500, height: 711 },
  logo: { x: 187, y: 122, width: 238, height: 54 },
  headerLine: { x: 171, y: 189, width: 1404, height: 4 },
  options: [
    { letter: "A", x: 171, y: 371, width: 1404, height: 86, circleCx: 228, circleCy: 414, circleR: 27 },
    { letter: "B", x: 171, y: 482, width: 1404, height: 86, circleCx: 228, circleCy: 525, circleR: 27 },
    { letter: "C", x: 171, y: 593, width: 1404, height: 86, circleCx: 228, circleCy: 636, circleR: 27 },
  ],
  colors: {
    topBarBg: [63, 34, 86],       // #3F2256 (barra roxa superior complementar)
    deskBg: [231, 224, 240],      // #E7E0F0 (tom da mesa na base de fundo_prova.png)
    hudText: [244, 237, 249],     // #F4EDF9
    timeText: [117, 201, 161],    // #75C9A1
    ink: [32, 27, 47],            // #201B2F
    muted: [107, 98, 126],        // #6B627E
    divider: [110, 125, 145],     // traço vertical sutil do cabeçalho
    circleNormal: [255, 253, 249],
    circleSelected: [242, 229, 255],
    circleStrokeNormal: [107, 78, 141],   // #6B4E8D
    circleStrokeSelected: [119, 52, 170], // #7734AA
  },
};

function stripOptionLetterPrefix(rawText = "") {
  return String(rawText).replace(/^[A-C]\)\s*/i, "");
}

function formatQuestionStatement(rawQuestion = "", questionNumber = 1) {
  const clean = String(rawQuestion).replace(/^\d+\.\s*/, "");
  return `${questionNumber}. ${clean}`;
}

k.scene("quiz", (data = {}) => {
  const remainingTime = data.remainingTime ?? Math.ceil(campaign.timeLeft);
  let currentQuestionIndex = 0;
  let selectedOption = 0;
  let hoveredOption = null;
  let lastInputMode = "keyboard";
  let lastMouseX = null;
  let lastMouseY = null;
  let quizActive = true;

  // Escala proporcional uniforme da arte 1787x880 no canvas 1280x720, centralizada verticalmente
  const scale = Math.min(
    GAME_WIDTH / QUIZ_REF.nativeWidth,
    GAME_HEIGHT / QUIZ_REF.nativeHeight
  );
  const drawW = QUIZ_REF.nativeWidth * scale;
  const drawH = QUIZ_REF.nativeHeight * scale;
  const ox = (GAME_WIDTH - drawW) / 2;
  const oy = (GAME_HEIGHT - drawH) / 2;
  const sx = (x) => ox + x * scale;
  const sy = (y) => oy + y * scale;

  Object.assign(levelDebug, {
    scene: "quiz",
    levelId: "quiz",
    active: true,
    backwardWarningVisible: false,
    backwardWarningText: null,
    backwardWarningRemaining: 0,
    hudAugusto: null,
    hudKelly: null,
    hudMateus: null,
    hudVolumeSlider: null,
    coxinhasCollected: getCollectedCoxinhaCount(),
    allCoxinhas: hasAllCoxinhas(),
  });

  // Mantém a trilha sonora ativa durante a prova
  audio.playMusic();

  // Preenchimento complementar superior (barra roxa) e inferior (mesa clara) para eliminar faixas pretas
  const topSplitY = sy(QUIZ_REF.topBarHeight);
  k.add([
    k.rect(GAME_WIDTH, Math.ceil(topSplitY)),
    k.pos(0, 0),
    k.color(...QUIZ_REF.colors.topBarBg),
    k.z(0),
  ]);
  k.add([
    k.rect(GAME_WIDTH, GAME_HEIGHT - Math.floor(topSplitY)),
    k.pos(0, Math.floor(topSplitY)),
    k.color(...QUIZ_REF.colors.deskBg),
    k.z(0),
  ]);

  // Fundo artístico oficial (mesa texturizada, folha com dobra e sombra, logo UNICEPLAC, linha verde e caneta azul)
  k.add([
    k.sprite("quiz_fundo", { width: drawW, height: drawH }),
    k.pos(ox, oy),
    k.z(1),
    "quizBackground",
  ]);

  // Barra superior da prova: ícone de Anna, título e tempo da travessia (SEM contador/ícone de coxinhas — mecânica secreta)
  k.add([
    k.sprite("anna_costas", { width: 58 * scale, height: 58 * scale }),
    k.pos(sx(103), sy(10)),
    k.z(2),
    "quizHeaderAnna",
  ]);
  k.add([
    k.text("FACULDADE — PROVA FINAL DECISIVA", {
      font: "prova_mono",
      size: 27 * scale,
    }),
    k.pos(sx(183), sy(25)),
    k.color(...QUIZ_REF.colors.hudText),
    k.z(2),
  ]);
  k.add([
    k.sprite("relogio_hud", { width: 42 * scale, height: 42 * scale }),
    k.pos(sx(1265), sy(18)),
    k.z(2),
    "quizHeaderClock",
  ]);
  k.add([
    k.text(`TEMPO DA TRAVESSIA: ${remainingTime}s`, {
      font: "prova_mono",
      size: 23 * scale,
    }),
    k.pos(sx(1320), sy(27)),
    k.color(...QUIZ_REF.colors.timeText),
    k.z(2),
  ]);

  // Cabeçalho da folha de prova (ao lado do logo UNICEPLAC já presente na folha)
  k.add([
    k.rect(Math.max(1, 2 * scale), 34 * scale),
    k.pos(sx(493), sy(132)),
    k.color(...QUIZ_REF.colors.divider),
    k.opacity(0.55),
    k.z(2),
  ]);
  k.add([
    k.text("AVALIAÇÃO FINAL", {
      font: "prova_mono",
      size: 29 * scale,
    }),
    k.pos(sx(548), sy(135)),
    k.color(...QUIZ_REF.colors.ink),
    k.z(2),
  ]);
  k.add([
    k.rect(Math.max(1, 2 * scale), 34 * scale),
    k.pos(sx(893), sy(132)),
    k.color(...QUIZ_REF.colors.divider),
    k.opacity(0.55),
    k.z(2),
  ]);
  k.add([
    k.text("Aluno(a): Anna", {
      font: "prova_mono",
      size: 25 * scale,
    }),
    k.pos(sx(946), sy(138)),
    k.color(...QUIZ_REF.colors.ink),
    k.z(2),
  ]);

  // Metadados da questão e enunciado
  const progressText = k.add([
    k.text("", { font: "prova_mono", size: 23 * scale }),
    k.pos(sx(180), sy(215)),
    k.color(...QUIZ_REF.colors.ink),
    k.z(2),
  ]);
  const topicText = k.add([
    k.text("", { font: "prova_mono", size: 21 * scale, width: 455 * scale }),
    k.pos(sx(1117), sy(216)),
    k.color(...QUIZ_REF.colors.ink),
    k.z(2),
  ]);
  const questionTitle = k.add([
    k.text("", { font: "prova_mono", size: 25.5 * scale, width: 1395 * scale }),
    k.pos(sx(179), sy(278)),
    k.color(...QUIZ_REF.colors.ink),
    k.z(2),
  ]);

  const optionSlotNodes = [];

  for (let i = 0; i < QUIZ_REF.options.length; i++) {
    const optRef = QUIZ_REF.options[i];
    const boxX = sx(optRef.x);
    const boxY = sy(optRef.y);
    const boxW = optRef.width * scale;
    const boxH = optRef.height * scale;

    const normalSprite = k.add([
      k.sprite("quiz_alt_normal", { width: boxW, height: boxH }),
      k.pos(boxX, boxY),
      k.z(2),
    ]);
    const selectedSprite = k.add([
      k.sprite("quiz_alt_selecionada", { width: boxW, height: boxH }),
      k.pos(boxX, boxY),
      k.z(2),
    ]);

    // Círculo com a letra identificadora (A, B, C)
    const circleRadius = optRef.circleR * scale;
    const circleBorderNode = k.add([
      k.circle(circleRadius),
      k.pos(sx(optRef.circleCx), sy(optRef.circleCy)),
      k.anchor("center"),
      k.color(...QUIZ_REF.colors.circleStrokeNormal),
      k.z(3),
    ]);
    const circleNode = k.add([
      k.circle(Math.max(1, circleRadius - 2)),
      k.pos(sx(optRef.circleCx), sy(optRef.circleCy)),
      k.anchor("center"),
      k.color(...QUIZ_REF.colors.circleNormal),
      k.z(3),
    ]);
    const letterNode = k.add([
      k.text(optRef.letter, { font: "prova_mono", size: 27 * scale }),
      k.pos(sx(optRef.circleCx), sy(optRef.circleCy)),
      k.anchor("center"),
      k.color(...QUIZ_REF.colors.ink),
      k.z(4),
    ]);

    const txtNode = k.add([
      k.text("", { font: "prova_mono", size: 25 * scale, width: 1260 * scale }),
      k.pos(sx(280), sy(optRef.y + 28)),
      k.color(...QUIZ_REF.colors.ink),
      k.z(3),
    ]);

    // Área interativa de mouse (hover seleciona/destaca, clique confirma imediatamente)
    const hitArea = k.add([
      k.rect(boxW, boxH),
      k.pos(boxX, boxY),
      k.area(),
      k.opacity(0),
      k.z(5),
      "quizOptionHit",
    ]);

    hitArea.onHoverUpdate(() => {
      if (!quizActive) return;
      const mpos = k.mousePos();
      const mouseMoved =
        lastMouseX === null ||
        lastMouseY === null ||
        Math.abs(mpos.x - lastMouseX) > 0.5 ||
        Math.abs(mpos.y - lastMouseY) > 0.5;
      if (hoveredOption !== i || mouseMoved) {
        lastMouseX = mpos.x;
        lastMouseY = mpos.y;
        hoveredOption = i;
        if (selectedOption !== i || lastInputMode !== "mouse") {
          selectedOption = i;
          lastInputMode = "mouse";
          updateSelectionHighlight();
        }
      }
    });

    hitArea.onHoverEnd(() => {
      if (hoveredOption === i) {
        hoveredOption = null;
        syncQuizDebug();
      }
    });

    hitArea.onClick(() => {
      if (!quizActive) return;
      selectedOption = i;
      lastInputMode = "mouse";
      updateSelectionHighlight();
      submitAnswer(i);
    });

    optionSlotNodes.push({
      index: i,
      letter: optRef.letter,
      normalSprite,
      selectedSprite,
      circleBorderNode,
      circleNode,
      letterNode,
      txtNode,
      hitBox: {
        x: Math.round(boxX),
        y: Math.round(boxY),
        width: Math.round(boxW),
        height: Math.round(boxH),
        centerX: Math.round(boxX + boxW / 2),
        centerY: Math.round(boxY + boxH / 2),
      },
    });
  }

  k.add([
    k.text("Controles: [1], [2], [3] ou [CLIQUE] para responder direto | [SETAS] para navegar + [ENTER] para confirmar", {
      font: "prova_mono",
      size: 19.5 * scale,
      align: "center",
    }),
    k.pos(GAME_WIDTH / 2, sy(752)),
    k.anchor("center"),
    k.color(...QUIZ_REF.colors.muted),
    k.z(2),
  ]);

  function syncQuizDebug() {
    const q = QUIZ_QUESTIONS[currentQuestionIndex];
    levelDebug.quizState = {
      questionIndex: currentQuestionIndex,
      questionNumber: currentQuestionIndex + 1,
      totalQuestions: QUIZ_QUESTIONS.length,
      topic: q ? q.topic : null,
      progressLabel: progressText.text,
      topicLabel: topicText.text,
      statementText: questionTitle.text,
      selectedOption,
      hoveredOption,
      lastInputMode,
      remainingTime,
      hasCoxinhaCounterInUi: false,
      hasCoxinhaIconInUi: false,
      scale,
      frameBox: {
        x: Math.round(ox * 100) / 100,
        y: Math.round(oy * 100) / 100,
        width: Math.round(drawW * 100) / 100,
        height: Math.round(drawH * 100) / 100,
      },
      options: optionSlotNodes.map((slot) => ({
        index: slot.index,
        letter: slot.letter,
        displayedText: slot.txtNode.text,
        selected: slot.index === selectedOption,
        box: slot.hitBox,
      })),
    };
  }

  function renderCurrentQuestion() {
    const q = QUIZ_QUESTIONS[currentQuestionIndex];
    progressText.text = `QUESTÃO ${currentQuestionIndex + 1} DE ${QUIZ_QUESTIONS.length}`;
    topicText.text = `TÓPICO: ${q.topic}`;
    questionTitle.text = formatQuestionStatement(q.question, currentQuestionIndex + 1);

    for (let i = 0; i < 3; i++) {
      optionSlotNodes[i].txtNode.text = stripOptionLetterPrefix(q.options[i].text);
    }
    updateSelectionHighlight();
  }

  function updateSelectionHighlight() {
    for (let i = 0; i < optionSlotNodes.length; i++) {
      const slot = optionSlotNodes[i];
      const isSel = i === selectedOption;
      slot.selectedSprite.hidden = !isSel;
      slot.normalSprite.hidden = isSel;
      slot.circleBorderNode.color = k.rgb(
        ...(isSel ? QUIZ_REF.colors.circleStrokeSelected : QUIZ_REF.colors.circleStrokeNormal)
      );
      slot.circleNode.color = k.rgb(
        ...(isSel ? QUIZ_REF.colors.circleSelected : QUIZ_REF.colors.circleNormal)
      );
    }
    syncQuizDebug();
  }

  function submitAnswer(chosenIndex) {
    if (!quizActive) return;
    const q = QUIZ_QUESTIONS[currentQuestionIndex];
    const isCorrect = q.options[chosenIndex].isCorrect;

    if (!isCorrect) {
      quizActive = false;
      levelDebug.active = false;
      k.go("gameover", { reason: "quiz_failed" });
      return;
    }

    currentQuestionIndex++;
    if (currentQuestionIndex < QUIZ_QUESTIONS.length) {
      selectedOption = 0;
      renderCurrentQuestion();
    } else {
      quizActive = false;
      levelDebug.active = false;
      audio.playSfx("sfx_vitoria");
      const targetCutscene = hasAllCoxinhas() ? "cutscene_secreta" : "cutscene_normal";
      k.go(targetCutscene, { score: QUIZ_QUESTIONS.length });
    }
  }

  k.onKeyPress("up", () => {
    if (!quizActive) return;
    lastInputMode = "keyboard";
    selectedOption = (selectedOption + 2) % 3;
    updateSelectionHighlight();
  });

  k.onKeyPress("down", () => {
    if (!quizActive) return;
    lastInputMode = "keyboard";
    selectedOption = (selectedOption + 1) % 3;
    updateSelectionHighlight();
  });

  k.onKeyPress("enter", () => submitAnswer(selectedOption));
  k.onKeyPress("space", () => submitAnswer(selectedOption));
  k.onKeyPress("1", () => {
    if (!quizActive) return;
    selectedOption = 0;
    lastInputMode = "keyboard";
    updateSelectionHighlight();
    submitAnswer(0);
  });
  k.onKeyPress("2", () => {
    if (!quizActive) return;
    selectedOption = 1;
    lastInputMode = "keyboard";
    updateSelectionHighlight();
    submitAnswer(1);
  });
  k.onKeyPress("3", () => {
    if (!quizActive) return;
    selectedOption = 2;
    lastInputMode = "keyboard";
    updateSelectionHighlight();
    submitAnswer(2);
  });

  renderCurrentQuestion();
});

// -------------------------------------------------------------
// 6. CENA: GAME OVER ("gameover" — Etapa 4.1: 4 Telas Oficiais)
// -------------------------------------------------------------
// Geometria nativa compartilhada pelas 4 artes originais (1672x941 px):
// - Botão "TENTAR NOVAMENTE" nativo: x = 581..1090 (w = 510), y = 824..907 (h = 84)
const GAMEOVER_REF = {
  nativeWidth: 1672,
  nativeHeight: 941,
  button: {
    x: 581,
    y: 824,
    width: 510,
    height: 84,
  },
};

function resolveGameOverScreen(data = {}) {
  const rawReason = data && typeof data.reason === "string" ? data.reason : "collision";
  if (rawReason === "timeout") {
    return {
      reason: "timeout",
      enemyType: null,
      variant: "tempo",
      sprite: "gameover_tempo",
      assetFile: "Game_Over_Tempo.png",
    };
  }
  if (rawReason === "quiz_failed") {
    return {
      reason: "quiz_failed",
      enemyType: null,
      variant: "prova",
      sprite: "gameover_prova",
      assetFile: "Game_Over_Prova.png",
    };
  }
  // Colisão ou fallback geral: diferencia nuvem de sono ("sono") vs. ônibus ("onibus", padrão)
  const rawEnemy =
    data && typeof data.enemyType === "string"
      ? data.enemyType
      : rawReason === "sono"
        ? "sono"
        : "onibus";
  if (rawEnemy === "sono") {
    return {
      reason: "collision",
      enemyType: "sono",
      variant: "sono",
      sprite: "gameover_sono",
      assetFile: "Game_Over_Sono.png",
    };
  }
  return {
    reason: "collision",
    enemyType: "onibus",
    variant: "onibus",
    sprite: "gameover_onibus",
    assetFile: "Game_Over_Onibus.png",
  };
}

k.scene("gameover", (data = { reason: "collision", enemyType: "onibus" }) => {
  const resolved = resolveGameOverScreen(data);

  levelDebug.scene = "gameover";
  levelDebug.lastGameOverReason = resolved.reason;
  levelDebug.lastGameOverEnemyType = resolved.enemyType;
  levelDebug.gameOverVariant = resolved.variant;
  levelDebug.gameOverSprite = resolved.sprite;
  levelDebug.gameOverAssetFile = resolved.assetFile;
  levelDebug.backwardWarningVisible = false;
  levelDebug.backwardWarningText = null;
  levelDebug.backwardWarningRemaining = 0;
  levelDebug.hudAugusto = null;
  levelDebug.hudKelly = null;
  levelDebug.hudMateus = null;
  levelDebug.hudVolumeSlider = null;

  // Registra a morte exatamente uma vez e prepara o diálogo/dica secreta para o retorno na Fase 0
  registerDeathAndPrepareDialog(resolved.reason);

  // Pausa a música de fundo durante a tela de Game Over
  audio.pauseMusic();

  // Escala uniforme e centralização para exibir a composição inteira (1672x941) no canvas 1280x720 sem cortes
  const scale = Math.min(
    GAME_WIDTH / GAMEOVER_REF.nativeWidth,
    GAME_HEIGHT / GAMEOVER_REF.nativeHeight
  );
  const drawW = GAMEOVER_REF.nativeWidth * scale;
  const drawH = GAMEOVER_REF.nativeHeight * scale;
  const ox = (GAME_WIDTH - drawW) / 2;
  const oy = (GAME_HEIGHT - drawH) / 2;

  // Fundo preto sólido integrado à faixa inferior das artes
  k.add([k.rect(GAME_WIDTH, GAME_HEIGHT), k.pos(0, 0), k.color(0, 0, 0), k.z(0)]);

  // Arte oficial de Game Over correspondente ao motivo da derrota
  k.add([
    k.sprite(resolved.sprite, { width: drawW, height: drawH }),
    k.pos(ox, oy),
    k.z(1),
    "gameOverArt",
  ]);

  // Área interativa alinhada exatamente ao botão "TENTAR NOVAMENTE" da arte original (x=581..1090, y=824..907)
  const btnX = ox + GAMEOVER_REF.button.x * scale;
  const btnY = oy + GAMEOVER_REF.button.y * scale;
  const btnW = GAMEOVER_REF.button.width * scale;
  const btnH = GAMEOVER_REF.button.height * scale;

  const retryBtn = k.add([
    k.rect(btnW, btnH, { radius: 8 }),
    k.pos(btnX, btnY),
    k.color(244, 162, 97),
    k.opacity(0),
    k.outline(2, [255, 214, 165]),
    k.area(),
    k.z(2),
    "retryButton",
  ]);
  retryBtn.outline.opacity = 0;

  let isHoveringRetry = false;
  let restarting = false;
  let restartCount = 0;

  function syncGameOverDebug() {
    levelDebug.gameOverState = {
      reason: resolved.reason,
      enemyType: resolved.enemyType,
      variant: resolved.variant,
      sprite: resolved.sprite,
      assetFile: resolved.assetFile,
      scale,
      imageBox: {
        x: Math.round(ox * 100) / 100,
        y: Math.round(oy * 100) / 100,
        width: Math.round(drawW * 100) / 100,
        height: Math.round(drawH * 100) / 100,
      },
      buttonBox: {
        x: Math.round(btnX),
        y: Math.round(btnY),
        width: Math.round(btnW),
        height: Math.round(btnH),
        centerX: Math.round(btnX + btnW / 2),
        centerY: Math.round(btnY + btnH / 2),
        hover: isHoveringRetry,
        overlayOpacity: retryBtn.opacity,
      },
      restarting,
      restartCount,
    };
  }

  retryBtn.onHoverUpdate(() => {
    isHoveringRetry = true;
    retryBtn.opacity = 0.14;
    retryBtn.outline.width = 3;
    retryBtn.outline.color = k.rgb(255, 220, 175);
    syncGameOverDebug();
  });

  retryBtn.onHoverEnd(() => {
    isHoveringRetry = false;
    retryBtn.opacity = 0;
    retryBtn.outline.width = 0;
    syncGameOverDebug();
  });

  function restartFromGameOver() {
    if (restarting) return;
    restarting = true;
    restartCount += 1;
    syncGameOverDebug();
    startCampaign();
  }

  retryBtn.onClick(restartFromGameOver);
  k.onKeyPress("space", restartFromGameOver);
  k.onKeyPress("enter", restartFromGameOver);

  retryBtn.outline.width = 0;
  syncGameOverDebug();
});

// Inicialização: abre primeiramente na cena MENU
k.go("menu");

