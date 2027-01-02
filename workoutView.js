
const GOALS = [
  "Slim & Toned Body", "Curvy Body", "Hourglass Shape",
  "Glute Growth", "Bigger & Stronger Legs",
  "Flat & Strong Core", "Strong Arms", "Muscle Building",
  "Weight Management", "Full Body Fitness",
  "Flexibility", "Better Posture", "Endurance & Stamina"
];

const EXERCISES = [
  {name:"Squats",icon:"🧍‍♀️",areas:["Slim & Toned Body","Curvy Body","Hourglass Shape","Glute Growth","Bigger & Stronger Legs","Muscle Building","Weight Management","Full Body Fitness"],sets:"3 × 12",time:"8 min",rest:45,how:"Stand with feet shoulder-width apart. Push your hips back, bend your knees and lower yourself. Keep your chest lifted. Slowly stand up."},
  {name:"Glute Bridges",icon:"🌉",areas:["Curvy Body","Hourglass Shape","Glute Growth","Slim & Toned Body","Full Body Fitness"],sets:"3 × 15",time:"7 min",rest:45,how:"Lie on your back with knees bent and feet flat. Squeeze your glutes and lift your hips. Pause briefly, then lower slowly."},
  {name:"Donkey Kicks",icon:"🦵",areas:["Curvy Body","Hourglass Shape","Glute Growth","Bigger & Stronger Legs"],sets:"3 × 12 each leg",time:"6 min",rest:40,how:"Start on hands and knees. Keeping your knee bent, lift one foot towards the ceiling. Avoid arching your lower back. Change legs."},
  {name:"Fire Hydrants",icon:"🐕",areas:["Curvy Body","Hourglass Shape","Glute Growth"],sets:"3 × 12 each side",time:"6 min",rest:40,how:"Start on hands and knees. Keeping your knee bent, lift one leg out to the side. Keep your hips stable and switch sides."},
  {name:"Reverse Lunges",icon:"🦵",areas:["Slim & Toned Body","Bigger & Stronger Legs","Glute Growth","Muscle Building","Full Body Fitness"],sets:"2 × 10 each leg",time:"7 min",rest:45,how:"Stand tall. Step one foot backwards and bend both knees gently. Push through your front foot to return. Alternate legs."},
  {name:"Plank",icon:"💪",areas:["Slim & Toned Body","Hourglass Shape","Flat & Strong Core","Weight Management","Full Body Fitness"],sets:"3 × 20 sec",time:"4 min",rest:40,how:"Place your forearms on the floor. Extend your legs and keep your body in a straight line. Gently tighten your core and breathe."},
  {name:"Dead Bug",icon:"🧘‍♀️",areas:["Slim & Toned Body","Hourglass Shape","Flat & Strong Core","Better Posture"],sets:"2 × 10 each side",time:"5 min",rest:30,how:"Lie on your back with arms up and knees bent. Slowly lower opposite arm and leg. Keep your lower back comfortable against the floor."},
  {name:"Bicycle Crunches",icon:"🚴‍♀️",areas:["Slim & Toned Body","Hourglass Shape","Flat & Strong Core"],sets:"2 × 12 each side",time:"5 min",rest:35,how:"Lie on your back. Bring one knee towards your chest while turning your opposite shoulder gently towards it. Alternate sides."},
  {name:"Wall Push-ups",icon:"🙌",areas:["Strong Arms","Muscle Building","Full Body Fitness"],sets:"2 × 12",time:"5 min",rest:40,how:"Stand facing a wall. Place your hands on it at shoulder height. Bend your elbows to move closer, then push back."},
  {name:"Arm Circles",icon:"💫",areas:["Strong Arms","Slim & Toned Body","Flexibility","Full Body Fitness"],sets:"2 × 30 sec",time:"3 min",rest:20,how:"Stand tall and extend your arms sideways. Make small controlled circles, then reverse direction."},
  {name:"Bird Dog",icon:"🐦",areas:["Flat & Strong Core","Better Posture","Full Body Fitness"],sets:"2 × 10 each side",time:"5 min",rest:30,how:"Start on hands and knees. Extend your opposite arm and leg. Keep your back steady, pause, and switch sides."},
  {name:"Cat-Cow Stretch",icon:"🐈",areas:["Flexibility","Better Posture","Full Body Fitness"],sets:"2 × 10",time:"4 min",rest:20,how:"Start on hands and knees. Gently round your back while breathing out. Then lift your chest and gently arch while breathing in."},
  {name:"Standing Stretch",icon:"🧘",areas:["Flexibility","Better Posture","Slim & Toned Body"],sets:"2 × 30 sec",time:"5 min",rest:20,how:"Stand comfortably. Stretch your arms overhead and gently reach from side to side. Never force a painful movement."},
  {name:"March in Place",icon:"🚶‍♀️",areas:["Weight Management","Endurance & Stamina","Full Body Fitness"],sets:"3 × 1 min",time:"5 min",rest:30,how:"Stand tall and march gently in place. Lift your knees comfortably and move your arms naturally."},
  {name:"Step Jacks",icon:"⭐",areas:["Weight Management","Endurance & Stamina","Full Body Fitness"],sets:"2 × 30 sec",time:"4 min",rest:30,how:"Step one foot sideways while raising your arms. Return to the middle and repeat on the other side. Keep the movement controlled."},
  {name:"Wall Sit",icon:"🪑",areas:["Bigger & Stronger Legs","Muscle Building","Endurance & Stamina"],sets:"2 × 20 sec",time:"4 min",rest:45,how:"Lean your back against a wall. Walk your feet forward and slide down slightly. Hold a comfortable position."}
];

const KEY = "my2027-dream-body";

function readData() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
  catch { return {}; }
}

function saveData(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function renderWorkoutView(container) {
  const data = readData();
  data.goals = data.goals || [];
  data.done = data.done || [];

  let activeGoal = data.activeGoal || data.goals[0] || "";
  let timer = 0;
  let interval = null;

  function render() {
    const exercises = EXERCISES.filter(e =>
      e.areas.includes(activeGoal)
    );

    container.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">🦋 Dream Body</h1>
            <p class="small muted">Your fitness journey starts here.</p>
          </div>
        </div>

        <article class="card">
          <h2>✨ Choose Your Goal</h2>
          <p class="small muted">Select your favourite fitness goals.</p>
          <div class="stack-sm">
            ${GOALS.map(g => `
              <button class="inner-tile row"
                data-goal="${g}"
                style="width:100%;text-align:left;cursor:pointer;
                border:1px solid ${data.goals.includes(g) ? "#a855f7" : "transparent"};
                background:${activeGoal===g ? "rgba(139,50,220,.25)" : ""}">
                <span>${data.goals.includes(g) ? "☑️" : "⬜"}</span>
                <strong>${g}</strong>
                <span style="margin-left:auto">›</span>
              </button>
            `).join("")}
          </div>
          <p class="small muted">${data.goals.length} goals selected</p>
        </article>

        ${activeGoal ? `
          <article class="card">
            <h2>🌸 ${activeGoal}</h2>
            <p class="small muted">${exercises.length} exercises for your selected goal.</p>
            <div class="stack-sm">
              ${exercises.map(e => {
                const id = e.name;
                const completed = data.done.includes(id);
                return `
                  <div class="inner-tile" style="padding:15px">
                    <div style="text-align:center;font-size:52px;
                      padding:12px;background:rgba(160,80,180,.10);
                      border-radius:14px">${e.icon}</div>
                    <h3 style="text-align:center">${e.name}</h3>
                    <div class="row wrap" style="justify-content:center">
                      <span class="badge">${e.time}</span>
                      <span class="badge">${e.sets}</span>
                    </div>
                    <p class="small muted" style="text-align:center">
                      Rest: ${e.rest} seconds
                    </p>
                    <button class="btn small" style="width:100%"
                      data-learn="${id}">📖 Learn More</button>
                    <button class="btn small ${completed ? "primary" : ""}"
                      style="width:100%;margin-top:8px"
                      data-done="${id}">
                      ${completed ? "✓ Completed" : "Mark Completed"}
                    </button>
                  </div>
                `;
              }).join("")}
            </div>
          </article>

          <article class="card">
            <h2>⏱️ Workout Timer</h2>
            <div id="timerDisplay" style="font-size:44px;
              text-align:center;font-weight:800">00:00</div>
            <div class="row wrap" style="justify-content:center">
              <button class="btn primary" id="startWorkout">▶ Start Workout</button>
              <button class="btn" id="pauseWorkout">Ⅱ Pause</button>
              <button class="btn" id="resetWorkout">↻ Reset</button>
            </div>
          </article>

          <article class="card">
            <h2>🏆 Your Progress</h2>
            <p>${exercises.filter(e=>data.done.includes(e.name)).length}
              / ${exercises.length} exercises completed</p>
            <div class="progress-track">
              <div class="progress-fill" style="width:${
                exercises.length ? exercises.filter(e=>data.done.includes(e.name)).length / exercises.length * 100 : 0
              }%"></div>
            </div>
          </article>
        ` : `
          <article class="card">
            <h2>🌙 Select a goal to begin</h2>
            <p class="muted small">Choose one of the goals above to see its workout plan.</p>
          </article>
        `}
      </div>

      <div id="exerciseModal" style="display:none;position:fixed;
        inset:0;background:rgba(0,0,0,.85);z-index:99999;
        align-items:center;justify-content:center;padding:18px">
        <div class="card" id="modalContent"
          style="width:100%;max-width:430px;max-height:85vh;overflow:auto">
        </div>
      </div>
    `;

    container.querySelectorAll("[data-goal]").forEach(btn => {
      btn.onclick = () => {
        const goal = btn.dataset.goal;
        if (data.goals.includes(goal)) {
          data.goals = data.goals.filter(g => g !== goal);
        } else {
          data.goals.push(goal);
        }
        activeGoal = goal;
        data.activeGoal = activeGoal;
        saveData(data);
        render();
      };
    });

    container.querySelectorAll("[data-learn]").forEach(btn => {
      btn.onclick = () => {
        const exercise = EXERCISES.find(e => e.name === btn.dataset.learn);
        const modal = container.querySelector("#exerciseModal");
        container.querySelector("#modalContent").innerHTML = `
          <div style="text-align:center;font-size:55px">${exercise.icon}</div>
          <h2>${exercise.name}</h2>
          <p><strong>How to do it:</strong></p>
          <p class="small">${exercise.how}</p>
          <p><strong>Sets & Reps:</strong> ${exercise.sets}</p>
          <p><strong>Duration:</strong> ${exercise.time}</p>
          <p><strong>Rest:</strong> ${exercise.rest} seconds</p>
          <p class="small muted">Move slowly, breathe normally and stop if you feel pain.</p>
          <button class="btn primary" id="closeModal" style="width:100%">Close</button>
        `;
        modal.style.display = "flex";
        container.querySelector("#closeModal").onclick = () => {
          modal.style.display = "none";
        };
      };
    });

    container.querySelectorAll("[data-done]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.done;
        data.done = data.done.includes(id)
          ? data.done.filter(x => x !== id)
          : [...data.done, id];
        saveData(data);
        render();
      };
    });

    const display = container.querySelector("#timerDisplay");
    if (display) {
      const update = () => {
        display.textContent =
          String(Math.floor(timer/60)).padStart(2,"0") + ":" +
          String(timer%60).padStart(2,"0");
      };

      container.querySelector("#startWorkout").onclick = () => {
        if (interval) return;
        interval = setInterval(() => {
          timer++;
          update();
        }, 1000);
      };

      container.querySelector("#pauseWorkout").onclick = () => {
        clearInterval(interval);
        interval = null;
      };

      container.querySelector("#resetWorkout").onclick = () => {
        clearInterval(interval);
        interval = null;
        timer = 0;
        update();
      };
    }
  }

  render();
}
