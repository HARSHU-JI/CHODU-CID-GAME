
const arena = document.getElementById("arena");
const mosquito = document.getElementById("mosquito");
// MOSQUITO MOVEMENT SETTINGS
let mosquitoSpeed = 4;
let mosquitoFastSpeed = 5;
let mosquitoDelay = 700;

let edgePauseUntil = 0;
let edgeHidden = false;
let fastExitRemaining = 100;

let mosquitoFlyTime = 0;
let mosquitoBaseY = 0;
const aimLine = document.getElementById("aimLine");
const bullet = document.getElementById("bullet");
const muzzleFlash = document.getElementById("muzzleFlash");

const scoreText = document.getElementById("score");
const bestText = document.getElementById("best");
const message = document.getElementById("message");

const rightArm = document.querySelector(".right-arm");
const cidHead = document.querySelector(".stick-head");
const hand = document.querySelector(".hand");
const pistolMuzzle = document.querySelector(".pistol-muzzle");

let score = 0;
let best = Number(localStorage.getItem("cidBest") || 0);

let x = 20;
let y = 22;
let direction = 1;
let speed = 1.5;

let paused = false;
let muted = false;
let shooting = false;

let targetX = 0;
let targetY = 0;

let catchMessageTimer = null;
let backgroundStarted = false;

bestText.textContent = best;


// =================================
// AUDIO SYSTEM
// =================================

const shootAudio = new Audio("shooting.mp3");
const hitAudio = new Audio("hit.mp3");
const mosquitoAudio = new Audio("mosquito.mp3");

mosquitoAudio.loop = true;
mosquitoAudio.volume = 0.75;

const dialogueList = [
  {
    name: "Dialogue 1",
    file: "dialogue1.mp3"
  },
  {
    name: "Dialogue 2",
    file: "dialogue2.mp3"
  },
  {
    name: "Dialogue 3",
    file: "dialogue3.mp3"
  },
  {
    name: "Dialogue 4",
    file: "dialogue4.mp3"
  }
];

let selectedDialogue = "dialogue1.mp3";

const dialogueAudio = new Audio(selectedDialogue);
const backgroundAudio = new Audio("background.mp3");

shootAudio.volume = 0.45;
hitAudio.volume = 0.55;
mosquitoAudio.volume = 0.75;
dialogueAudio.volume = 0.85;
backgroundAudio.volume = 0.18;

backgroundAudio.loop = true;

function playSound(audio) {
  if (muted) return;

  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function startBackground() {
  if (muted || paused || backgroundStarted) return;

  backgroundStarted = true;

  backgroundAudio.play().catch(() => {
    backgroundStarted = false;
  });
}

function startMosquitoSound() {
  if (muted || paused || edgeHidden) return;

  if (mosquitoAudio.paused) {
    mosquitoAudio.play().catch(() => {});
  }
}

document.addEventListener("pointerdown", startBackground, {
  once: true
});

document.addEventListener("keydown", startBackground, {
  once: true
});

document.addEventListener("pointerdown", startMosquitoSound, {
  once: true
});

document.addEventListener("keydown", startMosquitoSound, {
  once: true
});

function updateMute() {

  const sounds = [
    shootAudio,
    hitAudio,
    mosquitoAudio,
    dialogueAudio,
    backgroundAudio
  ];

  sounds.forEach(audio => {
    audio.muted = muted;
  });

  if (muted) {
    backgroundAudio.pause();
    dialogueAudio.pause();
    mosquitoAudio.pause();
  } else if (!paused) {
    startBackground();
    startMosquitoSound();
  }
}

// =================================
// MESSAGE POPUP
// =================================

function showMessage(text, isCatch = false) {

  clearTimeout(catchMessageTimer);

  message.classList.remove("caught-popup");
  message.textContent = text;

  if (isCatch) {

    void message.offsetWidth;

    message.classList.add("caught-popup");

    catchMessageTimer = setTimeout(() => {

      if (message.textContent === text) {
        message.classList.remove("caught-popup");
        message.textContent = "";
      }

    }, 2500);
  }
}

// =================================
// MOSQUITO MOVEMENT
// =================================


function moveMosquito() {

  if (paused) {
    requestAnimationFrame(moveMosquito);
    return;
  }

  startMosquitoSound();

  const maxX = arena.clientWidth - mosquito.offsetWidth - 10;

  // Edge par gayab rehne ka time
  if (edgeHidden) {

    mosquito.style.opacity = "0";

    if (Date.now() >= edgePauseUntil) {

      edgeHidden = false;
      mosquito.style.opacity = "1";

      // Same edge se dobara niklega
      direction = (x >= maxX) ? -1 : 1;

      fastExitRemaining = 100;
    }

    requestAnimationFrame(moveMosquito);
    return;
  }

  let currentSpeed = fastExitRemaining > 0
    ? mosquitoFastSpeed
    : mosquitoSpeed;

  x += direction * currentSpeed;

  if (fastExitRemaining > 0) {
    fastExitRemaining -= currentSpeed;
  }

  // Right edge
  if (x >= maxX) {

    x = maxX;
    edgeHidden = true;
    edgePauseUntil = Date.now() + mosquitoDelay;

  }

  // Left edge
  else if (x <= 0) {

    x = 0;
    edgeHidden = true;
    edgePauseUntil = Date.now() + mosquitoDelay;

  }

  mosquito.style.left = x + "px";

  mosquitoFlyTime += 0.08;

  const flyY = Math.sin(mosquitoFlyTime) * 15;

  mosquito.style.top = (mosquitoBaseY + flyY) + "px";

  requestAnimationFrame(moveMosquito);
}

// =================================
// GET PISTOL MUZZLE POSITION
// =================================

function getMuzzlePosition() {

  const rect = arena.getBoundingClientRect();
  const muzzleRect = pistolMuzzle.getBoundingClientRect();

  return {
    x: muzzleRect.left + muzzleRect.width / 2 - rect.left,
    y: muzzleRect.top + muzzleRect.height / 2 - rect.top
  };
}

// =================================
// AIMING
// =================================

let currentArmAngle = -20;

function aim(clientX, clientY) {

  const rect = arena.getBoundingClientRect();

  targetX = clientX - rect.left;
  targetY = clientY - rect.top;

  // Fixed shoulder position
  const parent = rightArm.offsetParent;
  const parentRect = parent.getBoundingClientRect();

  const startX =
    parentRect.left - rect.left +
    rightArm.offsetLeft + 8;

  const startY =
    parentRect.top - rect.top +
    rightArm.offsetTop + 7;

  // Target angle
  let angle = Math.atan2(
    targetY - startY,
    targetX - startX
  ) * (180 / Math.PI);

  // Prevent sudden 360-degree rotation
  let difference = angle - currentArmAngle;

  difference = ((difference + 540) % 360) - 180;

  currentArmAngle += difference;

  rightArm.style.transform =
    `rotate(${currentArmAngle}deg)`;

  // Aim line
  const muzzle = getMuzzlePosition();

  aimLine.setAttribute("x1", muzzle.x);
  aimLine.setAttribute("y1", muzzle.y);
  aimLine.setAttribute("x2", targetX);
  aimLine.setAttribute("y2", targetY);
}

arena.addEventListener("pointermove", e => {
  aim(e.clientX, e.clientY);
});

arena.addEventListener("pointerdown", e => {
  aim(e.clientX, e.clientY);
});

// =================================
// FACE REACTION
// =================================

function shootReaction() {

  cidHead.classList.remove("shoot");

  void cidHead.offsetWidth;

  cidHead.classList.add("shoot");
}

// =================================
// MUZZLE FLASH
// =================================

function fireFlash(startX, startY, angle) {

  muzzleFlash.style.left = startX + "px";
  muzzleFlash.style.top = startY + "px";

  muzzleFlash.style.setProperty(
    "--fire-angle",
    angle + "rad"
  );

  muzzleFlash.classList.remove("fire");

  void muzzleFlash.offsetWidth;

  muzzleFlash.classList.add("fire");
}

// =================================
// SHOOTING SYSTEM
// =================================


function shoot() {

  if (paused || shooting || superAttackActive) return;

  shooting = true;

  startBackground();
  shootReaction();

  // Normal gun sound
  playSound(shootAudio);

  const muzzle = getMuzzlePosition();

  const startX = muzzle.x;
  const startY = muzzle.y;

  const angle = Math.atan2(
    targetY - startY,
    targetX - startX
  );

  fireFlash(startX, startY, angle);

  rightArm.classList.remove("shooting");
  void rightArm.offsetWidth;
  rightArm.classList.add("shooting");

  setTimeout(() => {
    rightArm.classList.remove("shooting");
  }, 150);

  const mx = x + mosquito.offsetWidth / 2;
  const my = mosquito.offsetTop + mosquito.offsetHeight / 2;

  const hit = Math.hypot(
    targetX - mx,
    targetY - my
  ) < 55;

  bullet.style.display = "block";
  bullet.style.transform = `rotate(${angle}rad)`;

  const animation = bullet.animate(
    [
      {
        left: (startX - 10) + "px",
        top: (startY - 2.5) + "px"
      },
      {
        left: (targetX - 10) + "px",
        top: (targetY - 2.5) + "px"
      }
    ],
    {
      duration: 250,
      easing: "linear",
      fill: "forwards"
    }
  );

  animation.onfinish = () => {

    bullet.style.display = "none";

    if (hit) {
      score += 10;
      scoreText.textContent = score;

      showMessage("MOSQUITO CAUGHT!", true);
      playSound(hitAudio);

      if (score > best) {
        best = score;
        bestText.textContent = best;
        localStorage.setItem("cidBest", best);
      }

      x = Math.random() * Math.max(
        0,
        arena.clientWidth - mosquito.offsetWidth
      );

      y = 15 + Math.random() * 25;

      mosquitoSpeed += 0.3;
      mosquitoFastSpeed += 0.3;

      document.getElementById("level").textContent =
        Math.floor(score / 50) + 1;

    } else {
      showMessage("MISSED! AIM AGAIN!");
    }

    shooting = false;
  };
}


async function startSuperAttack() {

  if (paused || shooting) return;

  shooting = true;
  superAttackActive = true;

  startBackground();
  shootReaction();

  showMessage("⚡ SUPER CID ATTACK! ⚡");

  // Dialogue start
  dialogueAudio.src = selectedDialogue;
  dialogueAudio.currentTime = 0;

  try {
    await dialogueAudio.play();

    rightArm.classList.add("shooting");

    // Dialogue chalne tak continuous firing
    while (!dialogueAudio.ended && !paused) {

      // Har bullet ke liye latest mouse direction
      const muzzle = getMuzzlePosition();

      const startX = muzzle.x;
      const startY = muzzle.y;

      const endX = targetX;
      const endY = targetY;

      const angle = Math.atan2(
        endY - startY,
        endX - startX
      );

      fireFlash(startX, startY, angle);

      const superBullet = document.createElement("div");
      superBullet.className = "super-bullet";

      superBullet.style.left = (startX - 10) + "px";
      superBullet.style.top = (startY - 2.5) + "px";
      superBullet.style.transform = `rotate(${angle}rad)`;

      arena.appendChild(superBullet);

      const mx = x + mosquito.offsetWidth / 2;
      const my = mosquito.offsetTop + mosquito.offsetHeight / 2;

      const hit = Math.hypot(endX - mx, endY - my) < 55;

      const animation = superBullet.animate(
        [
          {
            left: (startX - 10) + "px",
            top: (startY - 2.5) + "px"
          },
          {
            left: (endX - 10) + "px",
            top: (endY - 2.5) + "px"
          }
        ],
        {
          duration: 180,
          easing: "linear",
          fill: "forwards"
        }
      );

      animation.onfinish = () => {
        superBullet.remove();

        if (hit) {
          score += 10;
          scoreText.textContent = score;

          showMessage("⚡ SUPER HIT! MOSQUITO CAUGHT!", true);
          playSound(hitAudio);

          if (score > best) {
            best = score;
            bestText.textContent = best;
            localStorage.setItem("cidBest", best);
          }

          x = Math.random() * Math.max(
            0,
            arena.clientWidth - mosquito.offsetWidth
          );

          y = 15 + Math.random() * 25;

          mosquitoSpeed += 0.3;
          mosquitoFastSpeed += 0.3;

          document.getElementById("level").textContent =
            Math.floor(score / 50) + 1;
        }
      };

      // Rapid fire speed
      await new Promise(resolve => setTimeout(resolve, 90));
    }

  } catch (error) {
    console.log("Super dialogue error:", error);

  } finally {
    dialogueAudio.pause();
    rightArm.classList.remove("shooting");

    shooting = false;
    superAttackActive = false;
  }
}



// =================================
// SHOOT BUTTON - HOLD + DRAG + RELEASE
// =================================

const shootBtn = document.getElementById("shootBtn");

let shootPointerActive = false;
let shootPointerId = null;

shootBtn.addEventListener("pointerdown", e => {

  if (paused || shooting || superAttackActive) return;

  e.preventDefault();

  shootPointerActive = true;
  shootPointerId = e.pointerId;

  shootBtn.setPointerCapture(e.pointerId);

});

shootBtn.addEventListener("pointermove", e => {

  if (!shootPointerActive || e.pointerId !== shootPointerId) return;

  e.preventDefault();

  aim(e.clientX, e.clientY);

});

shootBtn.addEventListener("pointerup", e => {

  if (!shootPointerActive || e.pointerId !== shootPointerId) return;

  e.preventDefault();

  shootPointerActive = false;
  shootPointerId = null;

  if (!paused && !shooting && !superAttackActive) {
    shoot();
  }

});

shootBtn.addEventListener("pointercancel", () => {

  shootPointerActive = false;
  shootPointerId = null;

});

// Dialogue selection
document.getElementById("dialogueSelect")
  .addEventListener("change", event => {
    selectedDialogue = event.target.value;
    dialogueAudio.src = selectedDialogue;
  });

// =================================
// KEYBOARD SHOOT
// =================================

document.addEventListener("keydown", e => {

  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    shoot();
  }

});


// =================================
// CID DIALOGUE
// =================================

let superCooldown = false;
let superAttackActive = false;

document.getElementById("dialogueBtn")
  .addEventListener("click", () => {

    if (paused || superCooldown || shooting) return;

    superCooldown = true;
    superAttackActive = true;

    // Hit sound stop
    hitAudio.pause();
    hitAudio.currentTime = 0;

    startBackground();

    showMessage("⚡ SUPER CID ATTACK!");

    // SUPER ATTACK START
    startSuperAttack();

    // 7-second cooldown
    const btn = document.getElementById("dialogueBtn");
    let remaining = 7;

    btn.disabled = true;
    btn.textContent = `⚡ RELOADING ${remaining}s`;

    const countdown = setInterval(() => {
      remaining--;

      if (remaining > 0) {
        btn.textContent = `⚡ RELOADING ${remaining}s`;
      } else {
        clearInterval(countdown);
        superCooldown = false;
        btn.disabled = false;
        btn.textContent = "💬 SUPER DIALOGUE";
      }
    }, 1000);
  });

// =================================
// MUTE / UNMUTE
// =================================

document.getElementById("muteBtn")
  .addEventListener("click", () => {

    muted = !muted;

    document.getElementById("muteBtn").textContent =
      muted ? "🔇 MUTED" : "🔊 SOUND";

    updateMute();
  });

// =================================
// PAUSE / RESUME
// =================================

document.getElementById("pauseBtn")
  .addEventListener("click", () => {

    paused = !paused;

    document.getElementById("pauseBtn").textContent =
      paused ? "▶" : "Ⅱ";

    if (paused) {

      backgroundAudio.pause();
      mosquitoAudio.pause();
      dialogueAudio.pause();

    } else {

      startBackground();

      if (!muted) {
        backgroundAudio.play().catch(() => { });
        startMosquitoSound();
      }
    }

    showMessage(
      paused ? "GAME PAUSED" : "GAME RESUMED"
    );
  });

// =================================
// RESTART
// =================================

document.getElementById("restartBtn")
  .addEventListener("click", () => {

    score = 0;
    speed = 1.5;

    x = 20;
    y = 22;
    direction = 1;
    edgeHidden = false;
    edgePauseUntil = 0;
    fastExitRemaining = 100;

    mosquito.style.opacity = "1";
    mosquitoBaseY = mosquito.offsetTop;
    paused = false;
    shooting = false;

    scoreText.textContent = 0;

    document.getElementById("level").textContent = 1;

    document.getElementById("pauseBtn").textContent = "Ⅱ";

    bullet.getAnimations().forEach(animation => {
      animation.cancel();
    });

    bullet.style.display = "none";

    muzzleFlash.classList.remove("fire");

    rightArm.classList.remove("shooting");

    clearTimeout(catchMessageTimer);

    showMessage("READY OFFICER?");

    if (!muted) {
      startBackground();
    }
  });
document.addEventListener("keydown", (event) => {
  if (event.code === "KeyA") {
    event.preventDefault();
    document.getElementById("dialogueBtn").click();
  }
});// START MOSQUITO MOVEMENT
mosquitoBaseY = mosquito.offsetTop;
mosquito.style.left = x + "px";

moveMosquito();
