const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const startBtn = document.getElementById('start-btn');

const playNowBtn = document.getElementById('play-now-btn');
const bonusItemsBtn = document.getElementById('bonus-items-btn');
const gameCurrencyBtn = document.getElementById('game-currency-btn');
const currencyAmountEl = document.getElementById('currency-amount');
const currencyModal = document.getElementById('currency-modal');
const modalCurrencyAmountEl = document.getElementById('modal-currency-amount');
const currencyPackagesDiv = document.getElementById('currency-packages');
const currencyModalCloseBtn = document.getElementById('currency-modal-close');

let animationId;
let scale = 1;

let catcher = {};
let balls = [];
let score = 0;
let lives = 5;
let isGameOver = false;

let timeLeft = 30; // Timer seconds
let timerInterval = null;

let currentLevel = 1;

let currency = 0;

const BASE_CATCHER_WIDTH = 80;
const BASE_CATCHER_HEIGHT = 20;
const BASE_BALL_RADIUS = 20;
const BASE_BALL_SPEED = 4;
const BASE_BALL_COUNT = 3;
const BASE_BOMB_COUNT = 1;

const BALL_TYPES = {
  NORMAL: 'normal',
  LARGE: 'large',
  BOMB: 'bomb'
};

// Explosion audio setup - place 'explosion.mp3' in same directory
const explosionAudio = new Audio('explosion.mp3');
explosionAudio.volume = 0.3;

// Explosion animation tracking
let explosions = []; // Each explosion: {x, y, frame, maxFrames}

/* ===== Responsive Canvas Setup ===== */
function resizeCanvas() {
  const container = document.getElementById('game-container');
  const w = container.offsetWidth;
  const h = Math.floor(w * 1.5);
  canvas.width = w;
  canvas.height = h;
  scale = w / 400;
  resetPositions();
  draw();
}

/* ===== Reset Positions & Setups ===== */
function resetPositions() {
  catcher = {
    width: BASE_CATCHER_WIDTH * scale,
    height: BASE_CATCHER_HEIGHT * scale,
    x: (canvas.width - BASE_CATCHER_WIDTH * scale) / 2,
    y: canvas.height - 50 * scale,
    speed: 8 * scale,
    dx: 0
  };
  generateBalls(currentLevel);
  explosions = [];
}

/* ===== Reset Entire Game State ===== */
function resetGame() {
  score = 0;
  lives = 5;
  isGameOver = false;
  timeLeft = 30;
  currency = 0;
  currentLevel = 1;
  clearInterval(timerInterval);
  explosions = [];
  resetPositions();
  updateScore();
  updateLives();
  updateCurrency();
}

/* ===== Update Score, Lives, Currency Display ===== */
function updateScore() {
  scoreEl.textContent = score;
  updateCurrency();  // update currency based on score
}
function updateLives() {
  livesEl.textContent = lives;
}
function updateCurrency() {
  currency = Math.floor(score / 100);
  currencyAmountEl.textContent = currency;
  modalCurrencyAmountEl.textContent = currency;
}

/* ===== Generate Balls & Bombs Array ===== */
function generateBalls(level) {
  balls = [];
  const ballCount = BASE_BALL_COUNT + Math.floor(level / 2);
  const bombCount = BASE_BOMB_COUNT + Math.floor(level / 3);

  for (let i = 0; i < ballCount; i++) {
    const type = Math.random() < 0.3 ? BALL_TYPES.LARGE : BALL_TYPES.NORMAL;
    balls.push(createBall(type));
  }
  for (let i = 0; i < bombCount; i++) {
    balls.push(createBall(BALL_TYPES.BOMB));
  }
}

/* ===== Create Single Ball or Bomb Object ===== */
function createBall(type) {
  let radius = type === BALL_TYPES.LARGE ? BASE_BALL_RADIUS * 1.5 : BASE_BALL_RADIUS;
  let speed = BASE_BALL_SPEED * scale;
  if (type === BALL_TYPES.LARGE) speed *= 0.8;
  if (type === BALL_TYPES.BOMB) speed *= (1 + Math.random() * 0.5);

  return {
    x: Math.random() * (canvas.width - 2 * radius) + radius,
    y: -Math.random() * 300 * scale,  // Spawn offscreen for stagger
    radius,
    speed,
    type
  };
}

/* ===== Draw Catcher ===== */
function drawCatcher() {
  ctx.fillStyle = '#112d4e';
  ctx.fillRect(catcher.x, catcher.y, catcher.width, catcher.height);
}

/* ===== Draw Balls and Bombs ===== */
function drawBalls() {
  balls.forEach(ball => {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);

    if (ball.type === BALL_TYPES.BOMB) {
      // Bomb body
      ctx.fillStyle = '#222';
      ctx.fill();

      // Fuse
      ctx.save();
      ctx.strokeStyle = '#8b5c2a'; // brown
      ctx.lineWidth = Math.max(2, ball.radius * 0.18);
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y - ball.radius);
      ctx.bezierCurveTo(
        ball.x - ball.radius * 0.1, ball.y - ball.radius - ball.radius * 0.35,
        ball.x + ball.radius * 0.1, ball.y - ball.radius - ball.radius * 0.45,
        ball.x, ball.y - ball.radius - ball.radius * 0.7
      );
      ctx.stroke();
      ctx.restore();

      // Fuse spark
      ctx.beginPath();
      ctx.arc(ball.x, ball.y - ball.radius - ball.radius * 0.7, ball.radius * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd100';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ball.x, ball.y - ball.radius - ball.radius * 0.7, ball.radius * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9900';
      ctx.fill();

      // Shine highlight
      ctx.beginPath();
      ctx.arc(ball.x - ball.radius * 0.35, ball.y - ball.radius * 0.35, ball.radius * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();

    } else if (ball.type === BALL_TYPES.LARGE) {
      ctx.fillStyle = '#2a9d8f';
      ctx.fill();

    } else {
      ctx.fillStyle = '#3f72af';
      ctx.fill();
    }
    ctx.closePath();
  });
}

/* ===== Move Balls and Process Collisions ===== */
function moveBalls() {
  balls.forEach(ball => {
    ball.y += ball.speed;

    // Reset ball position if it goes below screen
    if (ball.y - ball.radius > canvas.height) {
      ball.y = -Math.random() * 300 * scale;
      ball.x = Math.random() * (canvas.width - 2 * ball.radius) + ball.radius;
    }

    // Collision with catcher
    if (
      ball.y + ball.radius >= catcher.y &&
      ball.x >= catcher.x &&
      ball.x <= catcher.x + catcher.width &&
      ball.y - ball.radius <= catcher.y + catcher.height
    ) {
      if (ball.type === BALL_TYPES.BOMB) {
        explosionAudio.currentTime = 0;
        explosionAudio.play().catch(() => {});

        lives--;
        updateLives();
        if (lives <= 0) {
          lives = 0;
          isGameOver = true;
          clearInterval(timerInterval);
        }

        explosions.push({
          x: ball.x,
          y: ball.y,
          frame: 0,
          maxFrames: 20
        });
      } else {
        const earned = ball.type === BALL_TYPES.LARGE ? 30 : 10;
        score += earned;
      }

      ball.y = -Math.random() * 300 * scale;
      ball.x = Math.random() * (canvas.width - 2 * ball.radius) + ball.radius;

      updateScore();
      checkLevelUp();
    }
  });
}

/* ===== Draw Explosion Animations ===== */
function drawExplosions() {
  for (let i = explosions.length - 1; i >= 0; i--) {
    const ex = explosions[i];
    const progress = ex.frame / ex.maxFrames;
    const radius = 15 * scale + progress * 35 * scale;
    const alpha = 1 - progress;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = progress < 0.5 ? '#f8e71c' : '#f44336';
    ctx.fill();
    ctx.restore();

    ex.frame++;
    if (ex.frame > ex.maxFrames) {
      explosions.splice(i, 1);
    }
  }
}

/* ===== Main draw function ===== */
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCatcher();
  drawBalls();
  drawExplosions();

  // Timer
  ctx.font = `${20 * scale}px Arial`;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'left';
  ctx.fillText(`Time: ${timeLeft}s`, 10 * scale, 30 * scale);

  // Level
  ctx.textAlign = 'right';
  ctx.fillText(`Level: ${currentLevel}`, canvas.width - 10 * scale, 30 * scale);

  if (isGameOver) {
    ctx.font = `${32 * scale}px Arial`;
    ctx.fillStyle = '#f44336';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over!', canvas.width / 2, canvas.height / 2);
  }
}

/* ===== Game update loop ===== */
function update() {
  if (isGameOver) {
    draw();
    cancelAnimationFrame(animationId);
    clearInterval(timerInterval);
    return;
  }

  catcher.x += catcher.dx;
  clampCatcher();

  moveBalls();
  draw();

  animationId = requestAnimationFrame(update);
}

/* ===== Clamp catcher within boundaries ===== */
function clampCatcher() {
  if (catcher.x < 0) catcher.x = 0;
  if (catcher.x + catcher.width > canvas.width) catcher.x = canvas.width - catcher.width;
}

/* ===== Timer ===== */
function startTimer() {
  clearInterval(timerInterval);
  timeLeft = 30;
  timerInterval = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 0) {
      timeLeft = 0;
      isGameOver = true;
      clearInterval(timerInterval);
    }
  }, 1000);
}

/* ===== Level Check and Increase Difficulty ===== */
function checkLevelUp() {
  const newLevel = Math.floor(score / 100) + 1;
  if (newLevel > currentLevel) {
    currentLevel = newLevel;
    generateBalls(currentLevel);
    catcher.speed = 8 * scale + (currentLevel - 1);
    console.log(`Level Up! Now Level ${currentLevel}`);
  }
}

/* ===== Controls: Keyboard, Touch, Mouse ===== */

// Keyboard controls
document.addEventListener('keydown', e => {
  if (isGameOver) return;
  if (e.key === 'ArrowLeft') catcher.dx = -catcher.speed;
  else if (e.key === 'ArrowRight') catcher.dx = catcher.speed;
});
document.addEventListener('keyup', e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') catcher.dx = 0;
});

// Touch controls
let isTouching = false;
canvas.addEventListener('touchstart', e => {
  if (isGameOver) return;
  isTouching = true;
  moveCatcherToTouch(e);
});
canvas.addEventListener('touchmove', e => {
  if (isGameOver || !isTouching) return;
  moveCatcherToTouch(e);
  e.preventDefault();
});
canvas.addEventListener('touchend', () => {
  isTouching = false;
});
function moveCatcherToTouch(e) {
  const touchX = e.touches[0].clientX - canvas.getBoundingClientRect().left;
  catcher.x = touchX - catcher.width / 2;
  clampCatcher();
}

// Mouse drag control
let isMouseDown = false;
canvas.addEventListener('mousedown', e => {
  if (isGameOver) return;
  isMouseDown = true;
  moveCatcherToMouse(e);
});
canvas.addEventListener('mousemove', e => {
  if (isGameOver || !isMouseDown) return;
  moveCatcherToMouse(e);
});
canvas.addEventListener('mouseup', () => { isMouseDown = false; });
canvas.addEventListener('mouseleave', () => { isMouseDown = false; });
function moveCatcherToMouse(e) {
  const mouseX = e.clientX - canvas.getBoundingClientRect().left;
  catcher.x = mouseX - catcher.width / 2;
  clampCatcher();
}

/* ===== Start Button Handler ===== */
startBtn.addEventListener('click', () => {
  resetGame();
  updateScore();
  updateLives();
  startTimer();
  canvas.focus();
  cancelAnimationFrame(animationId);
  update();
});

/* ===== Navbar Event Handlers ===== */

// Play Now button (starts/restarts game)
playNowBtn.addEventListener('click', () => {
  resetGame();
  updateScore();
  updateLives();
  startTimer();
  canvas.focus();
  cancelAnimationFrame(animationId);
  update();
});

// Bonus Items (placeholder alert)
bonusItemsBtn.addEventListener('click', () => {
  alert("Bonus Items shop will be implemented here soon. Stay tuned!");
});

// Game Currency button opens modal
gameCurrencyBtn.addEventListener('click', () => {
  modalCurrencyAmountEl.textContent = currency;
  renderCurrencyPackages();
  currencyModal.classList.remove('hidden');
});

// Modal close button
currencyModalCloseBtn.addEventListener('click', () => {
  currencyModal.classList.add('hidden');
});

// Close modal on clicking outside content
currencyModal.addEventListener('click', (e) => {
  if (e.target === currencyModal) {
    currencyModal.classList.add('hidden');
  }
});

/* ===== Currency Purchase Packages and Handling ===== */

const currencyPackages = [
  { id: 1, price: 0.99, amount: 10, label: "10 Gems - $0.99" },
  { id: 2, price: 4.99, amount: 60, label: "60 Gems - $4.99" },
  { id: 3, price: 9.99, amount: 130, label: "130 Gems - $9.99" },
];

function renderCurrencyPackages() {
  currencyPackagesDiv.innerHTML = ''; // clear

  currencyPackages.forEach(pkg => {
    const div = document.createElement('div');
    div.classList.add('currency-package');
    div.textContent = pkg.label;
    div.addEventListener('click', () => {
      initiatePurchase(pkg);
    });
    currencyPackagesDiv.appendChild(div);
  });
}

function initiatePurchase(pkg) {
  alert(`Starting purchase of ${pkg.amount} Gems for $${pkg.price}...`);
  // Simulate payment success
  setTimeout(() => {
    alert(`Purchase successful! You received ${pkg.amount} Gems.`);
    currency += pkg.amount;
    updateCurrency();
    currencyModal.classList.add('hidden');
  }, 1500);
}

/* ===== Window Resize Handler ===== */
window.addEventListener('resize', () => {
  resizeCanvas();
  draw();
});

/* ===== Initialize on page load ===== */
window.onload = () => {
  resizeCanvas();
  canvas.focus();
};
