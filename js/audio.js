// Project Anna — js/audio.js
// Sistema Centralizado de Áudio (Etapa 2.6 / Project Anna 2.0)
// Gerencia carregamento, música de fundo, efeitos sonoros (SFX),
// controle real de volume geral (0% a 100%) e atalho de silenciamento (M)
// integrado ao estado visual da Kelly no HUD.

class AudioManager {
  constructor() {
    this.k = null;
    this.bgmHandle = null;
    this.activeSfxHandles = []; // Rastreia todos os SFX em reprodução
    this.baseMusicVolume = 0.5; // Ganho máximo da música em 100%
    this.baseSfxVolume = 0.8;   // Ganho máximo dos efeitos em 100%
    this.volume = 100;          // Volume geral efetivo (0 a 100%)
    this.lastNonZeroVolume = 100; // Último volume > 0 salvo antes do mute
    this.isMuted = false;
    this.lastSfxTime = {};      // Cooldown para evitar disparos repetidos
    this.listeners = new Set(); // Listeners de atualização de HUD
  }

  // Inicializa com a instância ativa do Kaboom.js
  init(kaboomInstance) {
    this.k = kaboomInstance;
    this.loadAssets();
    this.setupGlobalKeyListener();
  }

  // Listener nativo do window para a tecla M e ajuste via teclado ([ - ] / [ + ]):
  // Funciona independentemente do canvas ter foco ou de troca de cenas do Kaboom.
  setupGlobalKeyListener() {
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (e.key === "m" || e.key === "M") {
        this.toggleMute();
      } else if (e.key === "-" || e.key === "_") {
        this.adjustVolume(-5);
      } else if (e.key === "+" || e.key === "=") {
        this.adjustVolume(5);
      }
    });
  }

  // Registra os arquivos de áudio
  loadAssets() {
    if (!this.k) return;
    this.k.loadSound("bgm_jogo", "assets/audio/musica_jogo.mp3");
    this.k.loadSound("sfx_onibus", "assets/audio/sfx_onibus.mp3");
    this.k.loadSound("sfx_sono", "assets/audio/sfx_sono.mp3");
    this.k.loadSound("sfx_relogio", "assets/audio/sfx_relogio.mp3");
    this.k.loadSound("sfx_vitoria", "assets/audio/sfx_vitoria.mp3");
    this.k.loadSound("sfx_coxinha", "assets/audio/sfx_vitoria.mp3");
  }

  // Volume geral normalizado (0.0 a 1.0)
  getEffectiveFactor() {
    if (this.isMuted || this.volume <= 0) return 0;
    return Math.max(0, Math.min(1, this.volume / 100));
  }

  get musicVolume() {
    return this.baseMusicVolume * this.getEffectiveFactor();
  }

  get sfxVolume() {
    return this.baseSfxVolume * this.getEffectiveFactor();
  }

  // Retorna o percentual atual de volume geral (0 a 100)
  getVolumePercent() {
    return this.isMuted ? 0 : this.volume;
  }

  // Retorna o estado e o sprite correspondente da Kelly conforme a regra da Etapa 2.6:
  // - 01_vigorosa: volume de 50% a 100%
  // - 02_normal: volume acima de 0% e abaixo de 50% (1% a 49%)
  // - 03_triste: volume em 0%, ou áudio mutado
  getKellyState() {
    const pct = this.getVolumePercent();
    if (this.isMuted || pct <= 0) {
      return { state: "03_triste", sprite: "hud_kelly_03_triste" };
    }
    if (pct < 50) {
      return { state: "02_normal", sprite: "hud_kelly_02_normal" };
    }
    return { state: "01_vigorosa", sprite: "hud_kelly_01_vigorosa" };
  }

  // Aplica imediatamente o volume geral atual na música e em todos os efeitos ativos
  applyVolumeToActiveHandles() {
    const effMusic = this.musicVolume;
    const effSfx = this.sfxVolume;

    if (this.bgmHandle) {
      try {
        this.bgmHandle.volume = effMusic;
      } catch (e) {}
    }

    for (const handle of this.activeSfxHandles) {
      try {
        if (handle) handle.volume = effSfx;
      } catch (e) {}
    }

    this.notifyListeners();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notifyListeners() {
    const payload = {
      volume: this.getVolumePercent(),
      isMuted: this.isMuted,
      kelly: this.getKellyState(),
    };
    for (const fn of this.listeners) {
      try {
        fn(payload);
      } catch (e) {}
    }
  }

  // Define o volume geral em percentual (0 a 100).
  // Regras da Etapa 2.6:
  // - Se o jogador alterar a barra enquanto o áudio estiver mutado, o novo valor é aplicado normalmente.
  // - Se a barra for colocada em zero, o áudio fica mutado.
  setVolumePercent(percent) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    this.volume = clamped;
    if (clamped === 0) {
      this.isMuted = true;
    } else {
      this.isMuted = false;
      this.lastNonZeroVolume = clamped;
    }
    this.applyVolumeToActiveHandles();
    return this.volume;
  }

  // Ajusta o volume geral em passos (ex.: teclado -5% / +5%)
  adjustVolume(deltaPercent) {
    const current = this.getVolumePercent();
    return this.setVolumePercent(current + deltaPercent);
  }

  // Alterna silenciamento (Mute / Unmute) pela tecla M:
  // 1. Se o volume estiver acima de zero, pressionar M salva o volume atual e coloca o volume em zero.
  // 2. Pressionar M novamente restaura o último volume utilizado antes do mute.
  toggleMute() {
    if (!this.isMuted && this.volume > 0) {
      this.lastNonZeroVolume = this.volume;
      this.volume = 0;
      this.isMuted = true;
    } else {
      const restored = this.lastNonZeroVolume > 0 ? this.lastNonZeroVolume : 100;
      this.volume = restored;
      this.isMuted = false;
    }

    this.applyVolumeToActiveHandles();
    console.log(`[Áudio] Silenciamento: ${this.isMuted ? "ATIVADO (0%)" : `DESATIVADO (${this.volume}%)`}`);
    return this.isMuted;
  }

  // Inicia ou retoma a música de fundo com loop
  playMusic() {
    if (!this.k) return;
    if (this.bgmHandle) {
      if (this.bgmHandle.paused) {
        this.bgmHandle.play();
      }
      this.bgmHandle.volume = this.musicVolume;
      return;
    }

    try {
      this.bgmHandle = this.k.play("bgm_jogo", {
        loop: true,
        volume: this.musicVolume,
      });
    } catch (err) {
      console.warn("Aviso: Áudio bloqueado pelo navegador até primeira interação.", err);
    }
  }

  // Pausa a música de fundo
  pauseMusic() {
    if (this.bgmHandle) {
      this.bgmHandle.paused = true;
    }
  }

  // Para completamente a música de fundo
  stopMusic() {
    if (this.bgmHandle) {
      try {
        this.bgmHandle.stop();
      } catch (e) {}
      this.bgmHandle = null;
    }
  }

  // Reproduz efeito sonoro com controle de volume geral, debounce e rastreamento de handle
  playSfx(name, cooldownMs = 250) {
    if (!this.k) return;

    const now = Date.now();
    const lastPlayed = this.lastSfxTime[name] || 0;
    if (now - lastPlayed < cooldownMs) {
      return; // Ignora reprodução repetida na mesma colisão
    }
    this.lastSfxTime[name] = now;

    // Quando o volume geral está em 0% (ou mutado), nenhum som é reproduzido em volume audível
    if (this.getEffectiveFactor() <= 0) {
      return;
    }

    try {
      const handle = this.k.play(name, {
        loop: false,
        volume: this.sfxVolume,
      });

      if (handle) {
        this.activeSfxHandles = this.activeSfxHandles.filter((h) => h && !h.paused);
        this.activeSfxHandles.push(handle);
      }
    } catch (err) {
      console.warn(`Erro ao reproduzir SFX '${name}':`, err);
    }
  }

  // Interrompe imediatamente todos os efeitos sonoros ativos (ex: no renascimento)
  stopAllSfx() {
    for (const handle of this.activeSfxHandles) {
      try {
        if (handle) {
          handle.stop();
        }
      } catch (e) {}
    }
    this.activeSfxHandles = [];
    this.lastSfxTime = {};
  }

  // Efeito específico do obstáculo atingido
  playHit(enemyType) {
    const sfx = { onibus: "sfx_onibus", sono: "sfx_sono", relogio: "sfx_relogio" }[enemyType];
    if (sfx) this.playSfx(sfx);
  }

  // Efeito sonoro de coleta de coxinha (acompanha o controle geral de volume)
  playCollect() {
    this.playSfx("sfx_coxinha", 120);
  }

  // Limpeza de estado e retorno ao jogo no renascimento
  onPlayerRespawn() {
    this.stopAllSfx();
    this.playMusic();
  }

  // Compatibilidade com chamadas diretas de volume (0.0 a 1.0)
  setMusicVolume(vol) {
    this.setVolumePercent(Math.round(Math.max(0, Math.min(1, vol)) * 100));
  }

  setSfxVolume(vol) {
    this.setVolumePercent(Math.round(Math.max(0, Math.min(1, vol)) * 100));
  }
}

// Exporta instância única (Singleton)
export const audio = new AudioManager();
