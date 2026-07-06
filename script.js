/**
 * 햄스터 숲속 러닝 (Hamster Forest Run) - Game Engine
 * 
 * HTML5 Canvas와 Vanilla JS로 구현된 완성형 2D 횡스크롤 러닝 게임입니다.
 * 외부 이미지 자산 없이 Canvas API만으로 귀엽고 세련된 파스텔톤 그래픽을 렌더링합니다.
 * Web Audio API를 내장하여 음원 파일 없이도 복고풍 효과음과 BGM을 실시간으로 합성합니다.
 */

// --- 1. 전역 설정 및 초기화 ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 캔버스 기본 해상도 고정 (CSS 비율 조절로 반응형 대응)
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 480;
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

// UI 요소 캐싱
const menuOverlay = document.getElementById('main-menu');
const pauseOverlay = document.getElementById('pause-screen');
const gameoverOverlay = document.getElementById('gameover-screen');
const scoreVal = document.getElementById('score-val');
const highscoreVal = document.getElementById('highscore-val');
const menuHighscore = document.getElementById('menu-highscore');
const finalScore = document.getElementById('final-score');
const finalHighscore = document.getElementById('final-highscore');
const doubleScoreIndicator = document.getElementById('double-score-indicator');
const doubleScoreTimer = document.getElementById('double-score-timer');

const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnSound = document.getElementById('btn-sound');
const gameContainer = document.getElementById('game-container');

// --- 2. 사운드 매니저 (웹 오디오 API 신디사이저) ---
// 실제 사운드 파일이 없어도 오류가 나지 않으며, 복고풍 8비트 사운드를 실시간으로 직접 합성하여 연주합니다.
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = true; // 브라우저 자동재생 정책으로 인해 처음에는 음소거로 시작
    this.bgmInterval = null;
    this.bgmSequence = 0;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.initialized = true;
    } catch (e) {
      console.warn("이 브라우저는 Web Audio API를 지원하지 않습니다.", e);
    }
  }

  toggleMute() {
    this.init();
    this.muted = !this.muted;

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (this.muted) {
      this.stopBgm();
      btnSound.innerHTML = '<span class="text-lg">🔇</span>';
    } else {
      this.playBgm();
      btnSound.innerHTML = '<span class="text-lg">🔊</span>';
    }
    return this.muted;
  }

  // 점프 효과음 (주파수가 빠르게 상승하는 쇳소리 chirp)
  playJump() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'triangle'; // 부드러운 톤
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(750, now + 0.12);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.12);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {}
  }

  // 아이템 획득 효과음 (두 개의 맑고 높은 사인파 음)
  playItem() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'sine';
      const now = this.ctx.currentTime;
      
      osc.frequency.setValueAtTime(880, now); // A5 음
      osc.frequency.setValueAtTime(1320, now + 0.08); // E6 음 (화음)

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.18);

      osc.start(now);
      osc.stop(now + 0.18);
    } catch (e) {}
  }

  // 황금씨앗 획득 효과음 (점수 2배 버프 - 아르페지오 상승 음)
  playGoldenSeed() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 -> E5 -> G5 -> C6 리듬
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.type = 'sine';
        
        const noteStart = now + idx * 0.05;
        osc.frequency.setValueAtTime(freq, noteStart);
        gain.gain.setValueAtTime(0.08, noteStart);
        gain.gain.linearRampToValueAtTime(0.005, noteStart + 0.12);
        osc.start(noteStart);
        osc.stop(noteStart + 0.12);
      });
    } catch (e) {}
  }

  // 게임 오버 효과음 (낮고 슬픈 하강 음)
  playGameOver() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'sawtooth';
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.linearRampToValueAtTime(60, now + 0.6);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.6);

      osc.start(now);
      osc.stop(now + 0.6);
    } catch (e) {}
  }

  // 숲속 분위기에 어울리는 따뜻한 아르페지오 BGM 루프 연주
  playBgm() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this.stopBgm();

    // 펜타토닉 스케일 기반의 평화로운 아르페지오 패턴 (C 메이저 키)
    const notes = [
      261.63, 329.63, 392.00, 440.00, // C4, E4, G4, A4
      329.63, 392.00, 440.00, 523.25, // E4, G4, A4, C5
      392.00, 440.00, 523.25, 587.33, // G4, A4, C5, D5
      523.25, 440.00, 392.00, 329.63  // C5, A4, G4, E4
    ];

    const playStep = () => {
      if (this.muted) return;
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine'; // 맑고 귀여운 오카리나 느낌
        const now = this.ctx.currentTime;
        const currentFreq = notes[this.bgmSequence % notes.length];
        
        osc.frequency.setValueAtTime(currentFreq, now);
        
        // 부드러운 엔벨로프 (틱 방지 및 포근한 소리)
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.03, now + 0.05); // 아주 작은 배경 볼륨
        gain.gain.linearRampToValueAtTime(0.001, now + 0.35);

        osc.start(now);
        osc.stop(now + 0.38);

        this.bgmSequence++;
      } catch (e) {}
    };

    // 0.25초마다 부드럽게 한 음씩 플레이
    this.bgmInterval = setInterval(playStep, 250);
  }

  stopBgm() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

const sounds = new SoundManager();

// --- 3. 게임 핵심 물리 및 데이터 상태 ---
let gameState = {
  active: false,
  paused: false,
  score: 0,
  highscore: parseInt(localStorage.getItem('hamster_highscore') || '0', 10),
  distanceScore: 0,
  speed: 5.5,
  maxSpeed: 12,
  doubleScoreTime: 0, // 황금 씨앗 파워업 남은 시간 (ms)
  shakeTime: 0,       // 화면 흔들림 남은 프레임 수
  shakeForce: 0,      // 화면 흔들림 강도
  timeElapsed: 0,     // 게임 진행 시간 프레임 단위
  nextSpawnDist: 300, // 다음 오브젝트 생성까지 남은 거리
};

// --- 4. 캐릭터 클래스 (플레이어 햄스터) ---
class Hamster {
  constructor() {
    this.width = 54;
    this.height = 46;
    this.x = 110;
    this.y = 380 - this.height; // 지면 Y는 380
    this.vy = 0;
    this.gravity = 0.52;
    this.jumpStrength = -11.5;
    this.doubleJumpStrength = -10.0;
    this.jumpCount = 0;
    this.maxJumps = 2; // 2단 점프 가능!
    this.rotation = 0; // 공중 회전 애니메이션용
    this.animFrame = 0;
    this.isDead = false;
    this.deathY = 0;
  }

  jump() {
    if (this.isDead) return;
    
    if (this.jumpCount < this.maxJumps) {
      if (this.jumpCount === 0) {
        this.vy = this.jumpStrength;
        sounds.playJump();
        spawnDustParticles(this.x + 10, 380, '#ffffff', 8);
      } else {
        // 2단 점프! 공중제비 돌기 시작
        this.vy = this.doubleJumpStrength;
        this.rotation = 0.1; // 회전 시작 플래그
        sounds.playJump();
        spawnDustParticles(this.x + this.width / 2, this.y + this.height / 2, '#fff9c4', 12);
      }
      this.jumpCount++;
    }
  }

  update() {
    this.animFrame += 0.15;

    // 중력 가속도 적용
    this.vy += this.gravity;
    this.y += this.vy;

    // 회전 애니메이션 업데이트 (2단 점프 시 데굴데굴)
    if (this.rotation > 0) {
      this.rotation += 0.22;
      if (this.rotation >= Math.PI * 2) {
        this.rotation = 0; // 회전 완료
      }
    }

    // 바닥 착지 처리 (기본 지면 Y = 380)
    // 장애물 중 '구멍(pit)' 구간에 빠졌을 때는 착지 체크를 건너뛰고 낭떠러지로 추락시킵니다.
    const insidePit = isPlayerOverPit(this.x, this.width);

    if (!insidePit) {
      const groundLevel = 380 - this.height;
      if (this.y >= groundLevel) {
        this.y = groundLevel;
        this.vy = 0;
        this.jumpCount = 0;
        this.rotation = 0;

        // 달리기 중 발밑 흙먼지 파티클 생성
        if (gameState.active && !this.isDead && Math.random() < 0.2) {
          spawnDustParticles(this.x + 8, 380, '#dcedc8', 1);
        }
      }
    } else {
      // 구멍 위에 있을 때 바닥 이하로 떨어지면 게임오버 트리거
      if (this.y > CANVAS_HEIGHT) {
        triggerGameOver();
      }
    }
  }

  draw() {
    ctx.save();
    
    // 캐릭터 중심점으로 회전 축 이동
    const centerX = this.x + this.width / 2;
    const centerY = this.y + this.height / 2;
    ctx.translate(centerX, centerY);

    if (this.rotation > 0) {
      ctx.rotate(this.rotation);
    }

    // 황금 씨앗(점수 2배) 활성화 시 은은한 노란색 아우라 렌더링
    if (gameState.doubleScoreTime > 0 && !this.isDead) {
      ctx.beginPath();
      ctx.arc(0, 0, this.width * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 235, 59, ${0.15 + Math.sin(this.animFrame) * 0.08})`;
      ctx.fill();
      
      // 스파클링 아우라 선
      ctx.strokeStyle = `rgba(255, 152, 0, ${0.4 + Math.sin(this.animFrame) * 0.2})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // --- 통통한 햄스터 몸통 드로잉 ---
    const bob = Math.sin(this.animFrame) * 2; // 달릴 때 위아래 통통 뛰는 모션
    const scaleY = this.vy < 0 ? 1.08 : (this.vy > 0.5 ? 0.94 : 1.0); // 점프/상승/하강 시 찌그러짐
    ctx.scale(1.0, scaleY);

    // 귀 그리기
    // 왼쪽 귀
    ctx.beginPath();
    ctx.arc(-16, -18 + bob, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#f5b041'; // 연주황
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-16, -18 + bob, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffc0bd'; // 귀 속 분홍색
    ctx.fill();

    // 오른쪽 귀
    ctx.beginPath();
    ctx.arc(16, -18 + bob, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#f5b041';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, -18 + bob, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffc0bd';
    ctx.fill();

    // 발 그리기
    ctx.fillStyle = '#ffc0bd';
    if (this.vy === 0 && !this.isDead) {
      // 땅에 닿아 있을 때 발 허우적 교차 움직임
      const footOffset = Math.sin(this.animFrame * 1.5) * 6;
      ctx.beginPath();
      ctx.ellipse(-14, 18 + footOffset, 6, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(14, 18 - footOffset, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 공중에 떠 있을 때는 발을 조그맣게 웅크림
      ctx.beginPath();
      ctx.ellipse(-10, 16, 5, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(10, 16, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 동글동글 꼬리 (엉덩이 쪽)
    ctx.beginPath();
    ctx.arc(-24, 8, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3e0';
    ctx.fill();

    // 뚱뚱한 몸통 (타원)
    ctx.beginPath();
    ctx.ellipse(0, bob, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f39c12'; // 대표 햄스터 오렌지골드 색상
    ctx.fill();

    // 하얀 배 털
    ctx.beginPath();
    ctx.ellipse(4, 5 + bob, this.width * 0.35, this.height * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9f0';
    ctx.fill();

    // 얼굴 세부 표현 (앞을 보는 방향)
    // 볼터치 (핑크)
    ctx.fillStyle = 'rgba(241, 148, 138, 0.7)';
    ctx.beginPath();
    ctx.ellipse(-14, 2 + bob, 6, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(14, 2 + bob, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 눈 (깜빡임 효과 포함)
    ctx.fillStyle = '#2c3e50';
    const blink = Math.floor(this.animFrame) % 30 === 0;
    if (blink && !this.isDead) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#2c3e50';
      ctx.beginPath();
      ctx.moveTo(-13, bob);
      ctx.lineTo(-7, bob);
      ctx.moveTo(7, bob);
      ctx.lineTo(13, bob);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-10, -2 + bob, 4.5, 0, Math.PI * 2);
      ctx.arc(10, -2 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // 초롱초롱한 눈동자 하이라이트
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-11.5, -3.5 + bob, 1.5, 0, Math.PI * 2);
      ctx.arc(8.5, -3.5 + bob, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 귀여운 작은 코
    ctx.beginPath();
    ctx.arc(0, 1 + bob, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e74c3c';
    ctx.fill();

    // 미소 입 모양
    ctx.strokeStyle = '#7f8c8d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-2.5, 3 + bob, 2.5, 0, Math.PI);
    ctx.arc(2.5, 3 + bob, 2.5, 0, Math.PI);
    ctx.stroke();

    ctx.restore();
  }
}

let player = new Hamster();

// --- 5. 배경 레이어 관리 (무한 스크롤 및 파스텔톤 드로잉) ---
class ParallaxBackground {
  constructor() {
    this.skyGradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    this.skyGradient.addColorStop(0, '#e8f4fd'); // 상단 연하늘색
    this.skyGradient.addColorStop(0.6, '#f3e5f5'); // 중단 연보라색
    this.skyGradient.addColorStop(1, '#ffe0b2'); // 하단 살구색

    // 원경 구름 배치
    this.clouds = [
      { x: 50, y: 40, size: 30, speed: 0.12 },
      { x: 320, y: 90, size: 45, speed: 0.08 },
      { x: 600, y: 50, size: 25, speed: 0.15 },
      { x: 850, y: 80, size: 40, speed: 0.1 }
    ];

    // 원경 산맥/숲 실루엣
    this.farHillsOffset = 0;
    this.midForestOffset = 0;
    this.nearBushesOffset = 0;

    // 미학적인 파스텔톤 나무 및 꽃 무작위 분포 리스트
    this.flowers = [];
    for (let i = 0; i < 15; i++) {
      this.flowers.push({
        x: Math.random() * CANVAS_WIDTH * 2,
        type: Math.random() < 0.5 ? 'flower' : 'mushroom',
        color: ['#ff8a80', '#ffb74d', '#ea90eb', '#81c784'][Math.floor(Math.random() * 4)],
        size: 5 + Math.random() * 6
      });
    }
  }

  update(speed) {
    // 구름 이동
    this.clouds.forEach(c => {
      c.x -= c.speed * (speed * 0.4);
      if (c.x < -150) c.x = CANVAS_WIDTH + 100 + Math.random() * 200;
    });

    // 각 레이어 스크롤 팩터 적용 (입체감 있는 연출)
    this.farHillsOffset = (this.farHillsOffset + speed * 0.08) % CANVAS_WIDTH;
    this.midForestOffset = (this.midForestOffset + speed * 0.22) % CANVAS_WIDTH;
    this.nearBushesOffset = (this.nearBushesOffset + speed * 0.55) % CANVAS_WIDTH;

    // 바닥 장식물 이동
    this.flowers.forEach(item => {
      item.x -= speed;
      if (item.x < -50) {
        item.x = CANVAS_WIDTH + 50 + Math.random() * 100;
      }
    });
  }

  draw() {
    // 1. 하늘 그라데이션 그리기
    ctx.fillStyle = this.skyGradient;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. 몽실몽실한 구름 그리기
    this.clouds.forEach(c => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
      ctx.arc(c.x + c.size * 0.7, c.y - c.size * 0.2, c.size * 0.8, 0, Math.PI * 2);
      ctx.arc(c.x + c.size * 1.4, c.y, c.size * 0.6, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    });

    // 3. 원경 산맥 (Far Mountains) - 베지어 곡선 레이어
    ctx.fillStyle = '#d5ebd9'; // 아주 옅은 파스텔 녹색
    ctx.beginPath();
    ctx.moveTo(0, 380);
    // 2개의 스크롤 무한 루핑 섹션을 연동
    const drawHillChain = (offset) => {
      ctx.lineTo(-offset, 380);
      ctx.quadraticCurveTo(-offset + 150, 180, -offset + 300, 380);
      ctx.quadraticCurveTo(-offset + 450, 220, -offset + 600, 380);
      ctx.quadraticCurveTo(-offset + 750, 160, -offset + 900, 380);
      ctx.quadraticCurveTo(-offset + 1050, 240, -offset + 1200, 380);
    };
    drawHillChain(this.farHillsOffset);
    drawHillChain(this.farHillsOffset - CANVAS_WIDTH);
    ctx.lineTo(CANVAS_WIDTH, 380);
    ctx.closePath();
    ctx.fill();

    // 4. 중경 나무 군락 (Mid Forest) - 겹겹이 꽂힌 원뿔 나무들
    ctx.fillStyle = '#a2d9ab'; // 중간 파스텔 녹색
    const drawTree = (x, y, scale) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 20 * scale, y + 50 * scale);
      ctx.lineTo(x + 20 * scale, y + 50 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y + 15 * scale);
      ctx.lineTo(x - 25 * scale, y + 70 * scale);
      ctx.lineTo(x + 25 * scale, y + 70 * scale);
      ctx.closePath();
      ctx.fill();
    };

    for (let i = 0; i < 2; i++) {
      const startX = -this.midForestOffset + (i * CANVAS_WIDTH);
      drawTree(startX + 60, 220, 1.4);
      drawTree(startX + 180, 240, 1.1);
      drawTree(startX + 320, 210, 1.5);
      drawTree(startX + 480, 250, 1.0);
      drawTree(startX + 620, 230, 1.3);
      drawTree(startX + 740, 220, 1.4);
    }

    // 5. 근경 덤불숲 (Near Bushes)
    ctx.fillStyle = '#81c784'; // 생생한 파스텔 풀빛
    ctx.beginPath();
    const drawBushChain = (offset) => {
      ctx.moveTo(-offset, 380);
      ctx.quadraticCurveTo(-offset + 100, 310, -offset + 200, 380);
      ctx.quadraticCurveTo(-offset + 300, 290, -offset + 400, 380);
      ctx.quadraticCurveTo(-offset + 500, 320, -offset + 600, 380);
      ctx.quadraticCurveTo(-offset + 700, 300, -offset + 800, 380);
      ctx.quadraticCurveTo(-offset + 900, 330, -offset + 1000, 380);
    };
    drawBushChain(this.nearBushesOffset);
    drawBushChain(this.nearBushesOffset - CANVAS_WIDTH);
    ctx.lineTo(CANVAS_WIDTH, 380);
    ctx.closePath();
    ctx.fill();
  }

  // 지면 및 지면 데코레이션(꽃, 버섯 등) 그리기
  drawGround() {
    // 6. 단단한 흙바닥 및 잔디면 그리기
    const groundY = 380;
    const groundHeight = 100;

    // 구멍(pit) 구간을 파악하기 위해 현재 활성화된 구멍이 있는가 체크
    const activePits = obstacles.filter(o => o.type === 'pit');

    // 일반 연속 지면 드로잉
    ctx.fillStyle = '#8d6e63'; // 파스텔 브라운 흙층
    ctx.fillRect(0, groundY, CANVAS_WIDTH, groundHeight);

    // 최상단 녹색 잔디띠
    ctx.fillStyle = '#4caf50'; // 풍성한 초록색
    ctx.fillRect(0, groundY, CANVAS_WIDTH, 14);

    // 구멍 장애물 렌더링을 위해 구멍 부분만 투명하게 지워버리기
    activePits.forEach(pit => {
      if (pit.x + pit.width > 0 && pit.x < CANVAS_WIDTH) {
        // 구멍 구간의 투명도 뚫기
        ctx.save();
        // 구멍 배경 (하늘 및 멀리 깊은 절벽 표현)
        ctx.fillStyle = '#212121'; // 어두운 낭떠러지 속살
        ctx.fillRect(pit.x, groundY, pit.width, groundHeight);
        
        // 절벽 양 단면 라인 처리
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(pit.x - 4, groundY, 4, groundHeight);
        ctx.fillRect(pit.x + pit.width, groundY, 4, groundHeight);

        // 함정 입구 안내 경고판
        ctx.fillStyle = '#ffb74d';
        ctx.beginPath();
        ctx.moveTo(pit.x - 20, groundY - 25);
        ctx.lineTo(pit.x - 5, groundY - 25);
        ctx.lineTo(pit.x - 12, groundY - 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d32f2f';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.restore();
      }
    });

    // 지면에 자연스럽게 스크롤링되는 풀, 야생 버섯, 민들레 그리기
    this.flowers.forEach(flower => {
      // 구멍이 있는 구간에 서 있을 때는 그리지 않음
      const isInsideAnyPit = activePits.some(pit => flower.x >= pit.x && flower.x <= pit.x + pit.width);
      if (isInsideAnyPit) return;

      if (flower.x > -20 && flower.x < CANVAS_WIDTH + 20) {
        ctx.save();
        ctx.translate(flower.x, groundY);

        if (flower.type === 'flower') {
          // 꽃 그리기
          // 줄기
          ctx.strokeStyle = '#66bb6a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -14);
          ctx.stroke();

          // 꽃잎
          ctx.fillStyle = flower.color;
          ctx.beginPath();
          ctx.arc(-5, -14, 4, 0, Math.PI * 2);
          ctx.arc(5, -14, 4, 0, Math.PI * 2);
          ctx.arc(0, -19, 4, 0, Math.PI * 2);
          ctx.arc(0, -9, 4, 0, Math.PI * 2);
          ctx.fill();

          // 수술
          ctx.fillStyle = '#fff9c4';
          ctx.beginPath();
          ctx.arc(0, -14, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 광대버섯 그리기
          // 대 (기둥)
          ctx.fillStyle = '#f5f5f5';
          ctx.fillRect(-3, -10, 6, 10);

          // 갓 (모자)
          ctx.fillStyle = '#ef5350'; // 이쁜 빨강
          ctx.beginPath();
          ctx.arc(0, -9, 7, Math.PI, 0, false);
          ctx.closePath();
          ctx.fill();

          // 버섯 점박이들
          ctx.fillStyle = 'white';
          ctx.beginPath();
          ctx.arc(-3, -12, 1.5, 0, Math.PI * 2);
          ctx.arc(3, -11, 1, 0, Math.PI * 2);
          ctx.arc(0, -14, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });
  }
}

const background = new ParallaxBackground();

// --- 6. 장애물 클래스 (고양이, 가시덤불, 나무 그루터기, 절벽구멍) ---
class Obstacle {
  /**
   * @param {string} type - 'cat' (sleeping cat), 'thorn' (thorn bush), 'stump' (tree stump), 'pit' (cliff gap)
   * @param {number} startX - 시작 X 좌표
   */
  constructor(type, startX) {
    this.type = type;
    this.x = startX;
    this.width = 45;
    this.height = 45;
    this.isPassed = false;
    this.animState = 0; // 프레임 연동용

    // 장애물 특성 상세 세팅
    if (this.type === 'cat') {
      this.width = 65;
      this.height = 42;
      this.y = 380 - this.height;
    } else if (this.type === 'thorn') {
      this.width = 50;
      this.height = 36;
      this.y = 380 - this.height;
    } else if (this.type === 'stump') {
      this.width = 42;
      this.height = 34;
      this.y = 380 - this.height;
    } else if (this.type === 'pit') {
      // 구멍은 위쪽 충돌이 아니라 빠지는 특수 판정
      this.width = 75;
      this.height = 100;
      this.y = 380;
    }
  }

  update(speed) {
    this.x -= speed;
    this.animState += 0.05;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.type === 'stump') {
      // --- 나무 그루터기 드로잉 ---
      // 몸체
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(0, 6, this.width, this.height - 6);
      
      // 나이테 상단 단면 (타원)
      ctx.fillStyle = '#d7ccc8';
      ctx.beginPath();
      ctx.ellipse(this.width / 2, 6, this.width / 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 디테일 나이테 원선
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(this.width / 2, 6, this.width * 0.3, 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 뿌리 발뿌리 모양
      ctx.fillStyle = '#a1887f';
      ctx.beginPath();
      ctx.moveTo(0, this.height);
      ctx.quadraticCurveTo(-6, this.height, -4, this.height - 8);
      ctx.lineTo(0, this.height - 8);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(this.width, this.height);
      ctx.quadraticCurveTo(this.width + 6, this.height, this.width + 4, this.height - 8);
      ctx.lineTo(this.width, this.height - 8);
      ctx.closePath();
      ctx.fill();

      // 삐죽 자란 꼬마 초록잎
      ctx.fillStyle = '#81c784';
      ctx.beginPath();
      ctx.ellipse(this.width * 0.8, -1, 6, 3, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4caf50';
      ctx.lineWidth = 1;
      ctx.stroke();
      
      // 나뭇가지 줄기
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.width * 0.7, 6);
      ctx.lineTo(this.width * 0.8, 1);
      ctx.stroke();

    } else if (this.type === 'thorn') {
      // --- 가시덤불 드로잉 ---
      ctx.strokeStyle = '#5d4037'; // 진한 갈색 가시선
      ctx.lineWidth = 2.5;

      // 엉클어진 덩굴 모양 루프선
      const points = [
        { x: 5, y: this.height - 5 },
        { x: 12, y: 10 },
        { x: 25, y: 3 },
        { x: 38, y: 12 },
        { x: 45, y: this.height - 5 },
        { x: 25, y: 22 }
      ];

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.closePath();
      ctx.stroke();

      // 안쪽 덤불 채움색
      ctx.fillStyle = 'rgba(78, 52, 46, 0.2)';
      ctx.fill();

      // 날카로운 가시 침들 그리기
      ctx.fillStyle = '#ef5350'; // 자극적인 빨강색 가시
      const thorns = [
        { x: 12, y: 10, angle: -Math.PI/4 },
        { x: 25, y: 3, angle: -Math.PI/2 },
        { x: 38, y: 12, angle: Math.PI/4 },
        { x: 18, y: 20, angle: Math.PI },
        { x: 32, y: 22, angle: 0 }
      ];

      thorns.forEach(t => {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-4, -8);
        ctx.lineTo(4, -8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

    } else if (this.type === 'cat') {
      // --- 쿨쿨 잠자는 얼룩 아기 고양이 드로잉 ---
      // 동그랗게 웅크린 몸통
      ctx.fillStyle = '#f5b041'; // 치즈색 뚱냥이
      ctx.beginPath();
      ctx.ellipse(this.width / 2, this.height - 18, this.width * 0.45, this.height * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // 주황색 고양이 줄무늬 칠하기
      ctx.fillStyle = '#e67e22';
      ctx.beginPath();
      ctx.ellipse(this.width * 0.5, this.height - 20, 4, 12, Math.PI / 6, 0, Math.PI * 2);
      ctx.ellipse(this.width * 0.7, this.height - 22, 4, 10, -Math.PI / 6, 0, Math.PI * 2);
      ctx.fill();

      // 고양이 머리
      ctx.fillStyle = '#f5b041';
      ctx.beginPath();
      ctx.arc(18, this.height - 18, 14, 0, Math.PI * 2);
      ctx.fill();

      // 뾰족한 고양이 귀 2개
      ctx.beginPath();
      ctx.moveTo(8, this.height - 28);
      ctx.lineTo(6, this.height - 40);
      ctx.lineTo(16, this.height - 30);
      ctx.closePath();
      ctx.fillStyle = '#f5b041';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, this.height - 28);
      ctx.lineTo(8, this.height - 36);
      ctx.lineTo(13, this.height - 29);
      ctx.closePath();
      ctx.fillStyle = '#ffc0bd'; // 귓속 핑크
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(22, this.height - 30);
      ctx.lineTo(26, this.height - 41);
      ctx.lineTo(30, this.height - 27);
      ctx.closePath();
      ctx.fillStyle = '#f5b041';
      ctx.fill();

      // 고양이 눈 (Zzz 느낌으로 감고 있음)
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(12, this.height - 16, 2.5, 0, Math.PI, false); // 감은 눈 표정
      ctx.arc(22, this.height - 16, 2.5, 0, Math.PI, false);
      ctx.stroke();

      // 하얀 입주변 털
      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.arc(17, this.height - 11, 4, 0, Math.PI * 2);
      ctx.fill();
      
      // 빨간 작은 코
      ctx.fillStyle = '#ff8a80';
      ctx.beginPath();
      ctx.arc(17, -11 + this.height - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 등뒤로 말린 통통한 고양이 꼬리
      ctx.strokeStyle = '#f5b041';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.width * 0.8, this.height - 14);
      ctx.quadraticCurveTo(this.width * 0.95, this.height - 26, this.width * 0.85, this.height - 32);
      ctx.stroke();

      // 쿨쿨 자는 'Zzz' 만화 파티클 효과음
      const zScale = Math.sin(this.animState) * 0.3 + 1;
      const zOffset = (this.animState * 20) % 50;
      ctx.fillStyle = '#5dade2';
      ctx.font = `bold ${Math.floor(8 * zScale)}px var(--font-game)`;
      ctx.fillText("Z", 15 - zOffset * 0.3, this.height - 44 - zOffset);
      ctx.fillText("z", 32 - zOffset * 0.2, this.height - 36 - zOffset * 0.7);

    } else if (this.type === 'pit') {
      // 낭떠러지 지형은 땅 밑을 자르는 형태이므로, 외부에 붉은색 풀뿌리 가닥들만 은은하게 처리
      ctx.strokeStyle = 'rgba(211, 47, 47, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(15, 20, 10, 45);
      ctx.moveTo(this.width, 0);
      ctx.quadraticCurveTo(this.width - 15, 20, this.width - 10, 45);
      ctx.stroke();
    }

    ctx.restore();
  }
}

let obstacles = [];

// --- 7. 아이템 클래스 (해바라기씨, 도토리, 황금씨앗) ---
class Item {
  /**
   * @param {string} type - 'seed' (+10점), 'acorn' (+30점), 'golden' (5초 동안 점수 2배)
   * @param {number} x - X 좌표
   * @param {number} y - Y 좌표
   */
  constructor(type, x, y) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.width = 24;
    this.height = 24;
    this.collected = false;
    this.animTime = Math.random() * 100; // 개별 아이템 공중 부유 애니메이션
  }

  update(speed) {
    this.x -= speed;
    this.animTime += 0.08;
  }

  draw() {
    if (this.collected) return;

    ctx.save();
    
    // 둥실둥실 위아래 움직임 추가
    const floatOffset = Math.sin(this.animTime) * 4;
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2 + floatOffset);

    if (this.type === 'seed') {
      // --- 1. 일반 해바라기씨 드로잉 ---
      // 뒷그림자 광배 효과
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 248, 225, 0.4)';
      ctx.fill();

      // 씨앗 모양 (타원 뾰족)
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(-9, 0, -8, 8);
      ctx.quadraticCurveTo(0, 13, 8, 8);
      ctx.quadraticCurveTo(9, 0, 0, -12);
      ctx.fillStyle = '#7f8c8d'; // 회색
      ctx.fill();

      // 해바라기씨의 검은 세로 얼룩 무늬 디테일
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.moveTo(-1, -12);
      ctx.quadraticCurveTo(-5, 0, -4, 8);
      ctx.lineTo(-2, 9);
      ctx.quadraticCurveTo(-3, 0, -1, -12);
      ctx.fill();

      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.moveTo(1, -12);
      ctx.quadraticCurveTo(5, 0, 4, 8);
      ctx.lineTo(2, 9);
      ctx.quadraticCurveTo(3, 0, 1, -12);
      ctx.fill();

      // 크림색 흰색 하이라이트 세로선
      ctx.fillStyle = '#fffde7';
      ctx.beginPath();
      ctx.ellipse(0, 1, 2.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();

    } else if (this.type === 'acorn') {
      // --- 2. 탐스러운 갈색 도토리 드로잉 ---
      // 은은한 주황색 백그라운드 빛깔
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 178, 0.5)';
      ctx.fill();

      // 도토리 본체 몸통
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.quadraticCurveTo(-10, 8, 0, 13); // 밑 부분 뾰족한 끝
      ctx.quadraticCurveTo(10, 8, 9, -2);
      ctx.closePath();
      ctx.fillStyle = '#d35400'; // 다크 브라운주황
      ctx.fill();

      // 도토리 밑단 밝은 무늬
      ctx.beginPath();
      ctx.ellipse(0, 2, 7, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e67e22';
      ctx.fill();

      // 도토리 뚜껑 (모자)
      ctx.beginPath();
      ctx.moveTo(-11, -2);
      ctx.quadraticCurveTo(0, -14, 11, -2);
      ctx.quadraticCurveTo(0, 3, -11, -2);
      ctx.fillStyle = '#8d4f24'; // 초코 브라운
      ctx.fill();

      // 격자 무늬 모자 단면 무늬
      ctx.strokeStyle = '#5c3317';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-8, -5);
      ctx.lineTo(8, -5);
      ctx.moveTo(-5, -8);
      ctx.lineTo(5, -8);
      ctx.stroke();

      // 도토리 꼭지나무
      ctx.strokeStyle = '#5c3317';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.quadraticCurveTo(-2, -15, -4, -15);
      ctx.stroke();

    } else if (this.type === 'golden') {
      // --- 3. 번쩍이는 황금 씨앗 드로잉 ---
      // 찬란하게 반짝이는 금빛 원형 오라
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 235, 59, ${0.45 + Math.sin(this.animTime * 2) * 0.15})`;
      ctx.fill();

      // 뾰족한 기하학적인 마법 렌즈 플레어
      ctx.strokeStyle = '#ff9800';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, 0); ctx.lineTo(20, 0);
      ctx.moveTo(0, -20); ctx.lineTo(0, 20);
      ctx.stroke();

      // 황금 씨앗 외형 (세련된 빛나는 노란 황금)
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.quadraticCurveTo(-10, 0, -9, 9);
      ctx.quadraticCurveTo(0, 14, 9, 9);
      ctx.quadraticCurveTo(10, 0, 0, -13);
      ctx.fillStyle = '#ffeb3b';
      ctx.fill();

      // 황금 무늬선 그리기
      ctx.strokeStyle = '#e65100';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.quadraticCurveTo(3, 0, 0, 11);
      ctx.stroke();

      // 핵심 다이아몬드 하이라이트
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, 4);
      ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

let items = [];

// --- 8. 파티클 이펙트 시스템 (획득, 점프 먼지, 피격 흙먼지) ---
class Particle {
  constructor(x, y, color, speedX, speedY, maxLife = 30, size = 6) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = speedX;
    this.vy = speedY;
    this.life = maxLife;
    this.maxLife = maxLife;
    this.size = size;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.05; // 부드럽게 낙하
    this.life--;
  }

  draw() {
    ctx.save();
    const alpha = this.life / this.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    // 아이템 파티클은 반짝이 다이아몬드 형태, 먼지는 동그라미로 표현
    if (this.color === '#ffeb3b' || this.color === '#ffd700' || this.color === '#ff9800') {
      ctx.moveTo(this.x, this.y - this.size);
      ctx.lineTo(this.x + this.size, this.y);
      ctx.lineTo(this.x, this.y + this.size);
      ctx.lineTo(this.x - this.size, this.y);
      ctx.closePath();
    } else {
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
}

let particles = [];

// 점수 상승 부유 텍스트 애니메이션용
class ScorePopup {
  constructor(text, x, y, color = '#2e7d32') {
    this.text = text;
    this.x = x;
    this.y = y;
    this.color = color;
    this.life = 40;
  }
  update() {
    this.y -= 1.0; // 점차 상승
    this.life--;
  }
  draw() {
    ctx.save();
    ctx.globalAlpha = this.life / 40;
    ctx.fillStyle = this.color;
    ctx.font = 'bold 18px var(--font-game)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeText(this.text, this.x, this.y);
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

let scorePopups = [];

// --- 9. 유틸리티 함수 및 파티클 스포너 ---

// 먼지 및 스파클 흩뿌리기
function spawnDustParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 3 + 1;
    const vx = Math.cos(angle) * speed - (gameState.active ? 1.0 : 0);
    const vy = Math.sin(angle) * speed - 1.5;
    const size = Math.random() * 4 + 2;
    const life = Math.floor(Math.random() * 20) + 15;
    particles.push(new Particle(x, y, color, vx, vy, life, size));
  }
}

// 구멍 검출 보조 함수 (햄스터가 구멍 위치에 있는지 여부 반환)
function isPlayerOverPit(playerX, playerWidth) {
  const activePits = obstacles.filter(o => o.type === 'pit');
  const buffer = 16; // 약간의 관용 여유 마진 (햄스터 끝자락 걸침 판정)
  const pxStart = playerX + buffer;
  const pxEnd = playerX + playerWidth - buffer;

  for (let pit of activePits) {
    const pitStart = pit.x;
    const pitEnd = pit.x + pit.width;

    // 햄스터 발이 완벽히 구멍 안 영역에 잠기는 상태인지 판단
    if (pxStart > pitStart && pxEnd < pitEnd) {
      return true;
    }
  }
  return false;
}

// 오브젝트 생성 디렉터 (아이템 웨이브 및 장애물 무작위 배치)
function handleSpawning() {
  gameState.nextSpawnDist -= gameState.speed;

  if (gameState.nextSpawnDist <= 0) {
    const spawnDice = Math.random();

    // 1. 일정 확률로 연속 아이템 아치 웨이브 (아름답게 휘어지는 코스 생성)
    if (spawnDice < 0.45) {
      const isGoldenSeedRound = Math.random() < 0.12; // 12% 확률로 점수 2배 파워업 출현
      const patternType = Math.floor(Math.random() * 3);
      const startX = CANVAS_WIDTH + 50;
      
      if (patternType === 0) {
        // 무지개 아치형 점프 권장형 아이템 곡선
        const arcHeight = 120;
        const totalItems = 5;
        for (let i = 0; i < totalItems; i++) {
          const ratio = i / (totalItems - 1);
          // 포물선 수식: y = -4 * h * r * (r - 1)
          const localY = 320 - (4 * arcHeight * ratio * (1 - ratio));
          const type = (isGoldenSeedRound && i === 2) ? 'golden' : (Math.random() < 0.2 ? 'acorn' : 'seed');
          items.push(new Item(type, startX + i * 45, localY));
        }
      } else if (patternType === 1) {
        // 일자형 하늘길 라인
        const lineY = Math.random() < 0.5 ? 200 : 280;
        for (let i = 0; i < 4; i++) {
          const type = (isGoldenSeedRound && i === 1) ? 'golden' : (Math.random() < 0.35 ? 'acorn' : 'seed');
          items.push(new Item(type, startX + i * 45, lineY));
        }
      } else {
        // 일직선 바닥 간식 길
        for (let i = 0; i < 3; i++) {
          items.push(new Item('seed', startX + i * 45, 330));
        }
      }
      gameState.nextSpawnDist = 200 + Math.random() * 180; // 생성 간격 딜레이 리셋

    } else {
      // 2. 장애물 소환 (종류별로 위험도가 다른 지형 및 동물 생성)
      const obstacleTypes = ['stump', 'thorn', 'cat', 'pit'];
      // 달린 거리가 짧을 때는 낙사 구멍('pit')과 잠든 고양이('cat')의 출현율을 조절하여 쉬운 학습 유도
      let allowedTypes = ['stump', 'thorn'];
      if (gameState.distanceScore > 350) allowedTypes.push('cat');
      if (gameState.distanceScore > 600) allowedTypes.push('pit');

      const randType = allowedTypes[Math.floor(Math.random() * allowedTypes.length)];
      const startX = CANVAS_WIDTH + 60;
      const obs = new Obstacle(randType, startX);
      obstacles.push(obs);

      // 보너스: 장애물 위에 뛰어 넘도록 권장하는 안전 가이드라인형 해바라기씨 배치
      if (randType !== 'pit') {
        const itemY = randType === 'cat' ? 190 : 210;
        items.push(new Item('seed', startX + obs.width / 2 - 10, itemY));
      }

      // 속도가 빨라질수록 안전 거리를 더 넓혀 게임의 물리적 실현 가능성을 보장
      const speedModifier = gameState.speed * 25;
      gameState.nextSpawnDist = 180 + speedModifier + Math.random() * 150;
    }
  }
}

// 두 물체간 정밀 사각형 충돌 탐지
function checkAABBCollision(rect1, rect2) {
  return (
    rect1.x < rect2.x + rect2.width &&
    rect1.x + rect1.width > rect2.x &&
    rect1.y < rect2.y + rect2.height &&
    rect1.y + rect1.height > rect2.y
  );
}

// --- 10. 게임 상태 제어 함수 ---

// 게임 루프 재시작
function resetGame() {
  gameState.active = true;
  gameState.paused = false;
  gameState.score = 0;
  gameState.distanceScore = 0;
  gameState.speed = 5.5;
  gameState.doubleScoreTime = 0;
  gameState.shakeTime = 0;
  gameState.shakeForce = 0;
  gameState.timeElapsed = 0;
  gameState.nextSpawnDist = 250;

  player = new Hamster();
  obstacles = [];
  items = [];
  particles = [];
  scorePopups = [];

  // 오버레이 모두 가리기
  menuOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  btnPause.classList.remove('hidden');

  sounds.playBgm();
}

// 일시정지 상태 제어
function togglePause() {
  if (!gameState.active || player.isDead) return;

  gameState.paused = !gameState.paused;
  if (gameState.paused) {
    pauseOverlay.classList.remove('hidden');
    btnPause.innerHTML = '<span class="text-sm font-bold">▶</span>';
    sounds.stopBgm();
  } else {
    pauseOverlay.classList.add('hidden');
    btnPause.innerHTML = '<span class="text-sm font-bold">⏸</span>';
    sounds.playBgm();
  }
}

// 게임오버 유도 및 최종 화면 연출
function triggerGameOver() {
  if (player.isDead) return;
  
  player.isDead = true;
  gameState.active = false;
  btnPause.classList.add('hidden');

  // 화면 심한 떨림 및 빨간 피격 번쩍임 적용
  gameState.shakeTime = 22;
  gameState.shakeForce = 9;

  // 피격 빨간색 흙가루 파티클 대량 생성
  spawnDustParticles(player.x + player.width / 2, player.y + player.height / 2, '#ef5350', 35);
  spawnDustParticles(player.x + player.width / 2, player.y + player.height / 2, '#ffd54f', 15);

  sounds.playGameOver();
  sounds.stopBgm();

  // 최고 점수 갱신 처리
  if (gameState.score > gameState.highscore) {
    gameState.highscore = gameState.score;
    localStorage.setItem('hamster_highscore', gameState.highscore.toString());
  }

  // 1초 뒤 UI 화면을 전환하여 긴장감 유지
  setTimeout(() => {
    finalScore.innerText = `${Math.floor(gameState.score)}점`;
    finalHighscore.innerText = `${gameState.highscore}점`;
    menuHighscore.innerText = gameState.highscore;
    highscoreVal.innerText = gameState.highscore;

    gameoverOverlay.classList.remove('hidden');
  }, 900);
}

// --- 11. 메인 엔진 루프 ---
function gameLoop() {
  // 화면을 갱신하기 전에 흔들림 효과 좌표 이동 처리
  ctx.save();
  if (gameState.shakeTime > 0) {
    const shakeX = (Math.random() - 0.5) * gameState.shakeForce;
    const shakeY = (Math.random() - 0.5) * gameState.shakeForce;
    ctx.translate(shakeX, shakeY);
    gameState.shakeTime--;
    // 게임 컨테이너 자체에 CSS 진동 피격감 부여
    gameContainer.classList.add('shake');
  } else {
    gameContainer.classList.remove('shake');
  }

  // 화면 지우기 (초기 구름 한 조각 날기 전 클리어)
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 1. 스크롤 배경 그리기
  background.draw();

  if (gameState.active && !gameState.paused) {
    gameState.timeElapsed++;

    // 달리기가 진행될수록 속도가 점진적으로 가속되어 짜릿함 극대화
    if (gameState.speed < gameState.maxSpeed) {
      gameState.speed += 0.0007;
    }

    // 시간 비례 거리 점수 획득
    gameState.distanceScore += gameState.speed * 0.04;
    const previousScore = Math.floor(gameState.score);
    gameState.score += gameState.speed * 0.04 * (gameState.doubleScoreTime > 0 ? 2 : 1);
    
    if (Math.floor(gameState.score) !== previousScore) {
      scoreVal.innerText = Math.floor(gameState.score).toString();
    }

    // 버프 타이머 업데이트
    if (gameState.doubleScoreTime > 0) {
      gameState.doubleScoreTime -= 16.67; // 60fps 기준 매프레임 16.7ms 감산
      if (gameState.doubleScoreTime <= 0) {
        gameState.doubleScoreTime = 0;
        doubleScoreIndicator.classList.add('hidden');
      } else {
        doubleScoreTimer.innerText = `${(gameState.doubleScoreTime / 1000).toFixed(1)}s`;
      }
    }

    // 스포너 제어
    handleSpawning();

    // 배경 물리적 속도 갱신
    background.update(gameState.speed);
  }

  // 2. 장애물 루프
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    if (gameState.active && !gameState.paused) {
      obs.update(gameState.speed);
    }
    obs.draw();

    // 화면 밖 소멸
    if (obs.x + obs.width < -100) {
      obstacles.splice(i, 1);
      continue;
    }

    // 충돌 체크 (구멍은 물리 판정이 다름)
    if (gameState.active && !player.isDead) {
      if (obs.type !== 'pit') {
        // 일반 부딪히는 장애물 판정 (햄스터 충돌 박스를 좀 더 여유있게 줄여서 자비로운 판정 구현)
        const playerHitbox = {
          x: player.x + 8,
          y: player.y + 6,
          width: player.width - 16,
          height: player.height - 8
        };
        const obsHitbox = {
          x: obs.x + 4,
          y: obs.y + 4,
          width: obs.width - 8,
          height: obs.height - 4
        };

        if (checkAABBCollision(playerHitbox, obsHitbox)) {
          triggerGameOver();
        }
      }
    }
  }

  // 3. 아이템 루프
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (gameState.active && !gameState.paused) {
      item.update(gameState.speed);
    }
    item.draw();

    // 화면 밖 소멸
    if (item.x + item.width < -50) {
      items.splice(i, 1);
      continue;
    }

    // 플레이어 아이템 섭취 체크
    if (gameState.active && !player.isDead && !item.collected) {
      if (checkAABBCollision(player, item)) {
        item.collected = true;
        
        let earnedPoints = 0;
        let pColor = '#ffffff';
        let popupText = '';

        if (item.type === 'seed') {
          earnedPoints = 10;
          pColor = '#ffeb3b';
          popupText = '+10';
          sounds.playItem();
          spawnDustParticles(item.x + 12, item.y + 12, '#ffeb3b', 8);
        } else if (item.type === 'acorn') {
          earnedPoints = 30;
          pColor = '#ffb74d';
          popupText = '+30';
          sounds.playItem();
          spawnDustParticles(item.x + 12, item.y + 12, '#d35400', 12);
        } else if (item.type === 'golden') {
          // 황금 점수 2배 개시!
          gameState.doubleScoreTime = 5000; // 5초 버프 부여
          pColor = '#ffeb3b';
          popupText = '점수 2배! 🔥';
          sounds.playGoldenSeed();
          spawnDustParticles(item.x + 12, item.y + 12, '#ffeb3b', 24);
          doubleScoreIndicator.classList.remove('hidden');
        }

        // 실제 점수 획득 (점수 2배 중이라면 적용해서 가산)
        if (earnedPoints > 0) {
          const finalEarned = earnedPoints * (gameState.doubleScoreTime > 0 ? 2 : 1);
          gameState.score += finalEarned;
          scoreVal.innerText = Math.floor(gameState.score).toString();
          
          const label = gameState.doubleScoreTime > 0 ? `+${finalEarned} (2X)` : popupText;
          scorePopups.push(new ScorePopup(label, player.x + 10, player.y - 10, '#f57f17'));
        } else if (item.type === 'golden') {
          scorePopups.push(new ScorePopup(popupText, player.x + 10, player.y - 15, '#ff8f00'));
        }

        items.splice(i, 1);
      }
    }
  }

  // 4. 지면 숲 바닥 그리기
  background.drawGround();

  // 5. 햄스터 플레이어 그리기 및 업데이트
  if (gameState.active && !gameState.paused || player.isDead) {
    player.update();
  }
  player.draw();

  // 6. 파티클 이펙트 그리기 및 제거
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.update();
    p.draw();
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }

  // 7. 플로팅 획득 점수 텍스트 드로잉
  for (let i = scorePopups.length - 1; i >= 0; i--) {
    const pop = scorePopups[i];
    pop.update();
    pop.draw();
    if (pop.life <= 0) {
      scorePopups.splice(i, 1);
    }
  }

  ctx.restore(); // 흔들림 해제

  // 무한 60FPS 브라우저 루프 재호출
  requestAnimationFrame(gameLoop);
}

// --- 12. 입력 제어 및 클릭/터치 바인딩 ---

// 단일 점프 촉발 통합 라우터
function triggerJump() {
  if (!gameState.active) {
    // 게임 시작 대기 상태이거나 오버 화면일 시 스타트
    if (menuOverlay.classList.contains('hidden') === false) {
      resetGame();
    } else if (gameoverOverlay.classList.contains('hidden') === false) {
      resetGame();
    }
  } else if (gameState.paused) {
    togglePause();
  } else {
    player.jump();
  }
}

// 키보드 키 이벤트
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault(); // 스페이스바 화면 스크롤 하강 기본값 차단
    triggerJump();
  } else if (e.code === 'Escape') {
    togglePause();
  }
});

// PC 마우스 좌클릭 및 모바일 원터치 조작 통합 대응
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault(); // 줌인/더블탭 디폴트 억제
  triggerJump();
}, { passive: false });

canvas.addEventListener('mousedown', (e) => {
  // HUD 클릭 시 점프 무시 처리
  if (e.clientY < 80 && e.clientX < 150) return;
  triggerJump();
});

// UI 버튼 이벤트 바인딩
btnStart.addEventListener('click', (e) => {
  e.stopPropagation();
  resetGame();
});

btnRestart.addEventListener('click', (e) => {
  e.stopPropagation();
  resetGame();
});

btnPause.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePause();
});

btnResume.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePause();
});

btnSound.addEventListener('click', (e) => {
  e.stopPropagation();
  sounds.toggleMute();
});

// 초기화 시 로컬스토리지에서 랭킹을 가져와 출력
highscoreVal.innerText = gameState.highscore;
menuHighscore.innerText = gameState.highscore;

// 루프 최초 실행
requestAnimationFrame(gameLoop);
