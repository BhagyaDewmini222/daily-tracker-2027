const GOALS = [
  "Slim & Toned Body",
  "Curvy Body",
  "Hourglass Shape",
  "Glute Growth",
  "Bigger & Stronger Legs",
  "Flat & Strong Core",
  "Strong Arms",
  "Muscle Building",
  "Weight Management",
  "Full Body Fitness",
  "Flexibility",
  "Better Posture",
  "Endurance & Stamina"
];

const EXERCISES = [
  { name:"Squats", emoji:"🧍‍♀️", area:"Legs & Glutes", sets:"3 × 12", rest:45, time:"8 min", how:"Stand with feet shoulder-width apart. Bend your knees and hips, lower your body, then slowly stand up." },
  { name:"Glute Bridges", emoji:"🌉", area:"Glutes", sets:"3 × 15", rest:45, time:"7 min", how:"Lie on your back with knees bent. Lift your hips, squeeze your glutes, then lower slowly." },
  { name:"Plank", emoji:"💪", area:"Core", sets:"3 × 20 sec", rest:40, time:"4 min", how:"Place your forearms on the floor. Keep your body straight and your core gently engaged." },
  { name:"Reverse Lunges", emoji:"🦵", area:"Legs", sets:"2 × 10 each leg", rest:45, time:"7 min", how:"Step one foot backwards, bend both knees gently, then return to standing. Alternate legs." },
  { name:"Wall Push-ups", emoji:"🙌", area:"Arms & Chest", sets:"2 × 12", rest:40, time:"5 min", how:"Place your hands on a wall. Bend your elbows to bring your chest closer, then push away." },
  { name:"Bird Dog", emoji:"🐦", area:"Core & Posture", sets:"2 × 10 each side", rest:30, time:"5 min", how:"Start on hands and knees. Extend opposite arm and leg, pause, then switch sides." },
  { name:"Standing Stretch", emoji:"🧘‍♀️", area:"Flexibility", sets:"2 × 30 sec", rest:20, time:"5 min", how:"Stretch gently without bouncing. Breathe slowly and never force a painful movement." }
];

const KEY = "my2027-dream-body";

function readData() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function saveData(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function renderWorkoutView(container) {
  const data = readData();
  const selected = data.goals || [];
  const done = data.done || [];

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">🦋 Dream Body</h1>
          <p class="small muted">Build strength. Move with confidence. Love your body.</p>
        </div>
      </div>

      <article class="card">
        <h2>✨ Choose Your Goals</h2>
        <p class="small muted">Select one or more goals.</p>
        <div class="stack-sm">
          ${GOALS.map((g,i)=>`
            <label class="inner-tile row" style="cursor:pointer">
              <input type="checkbox" data-goal="${i}"
                ${selected.includes(g)?"checked":""}>
              <span>${g}</span>
            </label>
          `).join("")}
        </div>
        <p class="small muted" id="goalCount">${selected.length} goals selected</p>
      </article>

      <article class="card">
        <h2>🌙 Your Workout Guide</h2>
        <p class="small muted">Beginner-friendly exercises with instructions and rest times.</p>
        <div class="stack-sm">
          ${EXERCISES.map((e,i)=>`
            <div class="inner-tile">
              <div class="row wrap">
                <div style="font-size:32px">${e.emoji}</div>
                <div style="flex:1;min-width:130px">
                  <strong>${e.name}</strong>
                  <div class="xs muted">${e.area}</div>
                </div>
                <span class="badge">${e.time}</span>
              </div>
              <p class="small">${e.how}</p>
              <div class="row wrap small muted">
                <span>Sets: ${e.sets}</span>
                <span>Rest: ${e.rest} sec</span>
              </div>
              <button class="btn small ${done.includes(i)?"primary":""}"
                data-done="${i}">
                ${done.includes(i)?"✓ Completed":"Mark completed"}
              </button>
            </div>
          `).join("")}
        </div>
      </article>

      <article class="card">
        <h2>⏱️ Workout Rest Timer</h2>
        <div style="font-size:42px;text-align:center;font-weight:800"
          id="workoutTimer">00:45</div>
        <div class="row" style="justify-content:center">
          <button class="btn small" id="timerStart">Start</button>
          <button class="btn small" id="timerReset">Reset</button>
        </div>
        <p class="xs muted" style="text-align:center">
          Default rest time: 45 seconds
        </p>
      </article>

      <article class="card">
        <h2>🏆 Weekly Progress</h2>
        <h3>${done.length} / ${EXERCISES.length} exercises completed</h3>
        <div class="progress-track">
          <div class="progress-fill"
            style="width:${done.length/EXERCISES.length*100}%"></div>
        </div>
      </article>
    </div>
  `;

  container.querySelectorAll("[data-goal]").forEach(cb=>{
    cb.addEventListener("change",()=>{
      const goals=[...container.querySelectorAll("[data-goal]:checked")]
        .map(x=>GOALS[Number(x.dataset.goal)]);
      data.goals=goals;
      saveData(data);
      container.querySelector("#goalCount").textContent =
        goals.length+" goals selected";
    });
  });

  container.querySelectorAll("[data-done]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const i=Number(btn.dataset.done);
      const list=data.done||[];
      data.done=list.includes(i)?list.filter(x=>x!==i):[...list,i];
      saveData(data);
      renderWorkoutView(container);
    });
  });

  let seconds=45;
  let interval=null;
  const display=container.querySelector("#workoutTimer");
  const update=()=>{
    display.textContent=
      String(Math.floor(seconds/60)).padStart(2,"0")+":"+
      String(seconds%60).padStart(2,"0");
  };

  container.querySelector("#timerStart").onclick=()=>{
    if(interval) {
      clearInterval(interval);
      interval=null;
      return;
    }
    interval=setInterval(()=>{
      if(seconds>0) {
        seconds--;
        update();
      } else {
        clearInterval(interval);
        interval=null;
        alert("Rest time finished! ✨");
      }
    },1000);
  };

  container.querySelector("#timerReset").onclick=()=>{
    clearInterval(interval);
    interval=null;
    seconds=45;
    update();
  };
}
