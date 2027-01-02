
const GOALS = [
  "Slim & Toned Body", "Curvy Body", "Hourglass Shape",
  "Glute Growth", "Bigger & Stronger Legs",
  "Flat & Strong Core", "Strong Arms", "Muscle Building",
  "Weight Management", "Full Body Fitness",
  "Flexibility", "Better Posture", "Endurance & Stamina"
];

const EXERCISES = [
  {name:"Squats",icon:"🧍‍♀️",areas:[0,1,2,3,4,7,8,9],sets:"3 × 12",time:"8 min",rest:45,how:"Stand with feet shoulder-width apart. Push hips back, bend knees and lower yourself. Keep chest lifted and stand slowly."},
  {name:"Glute Bridges",icon:"🌉",areas:[0,1,2,3,9],sets:"3 × 15",time:"7 min",rest:45,how:"Lie on your back with knees bent. Squeeze your glutes and lift your hips. Pause, then lower slowly."},
  {name:"Donkey Kicks",icon:"🦵",areas:[1,2,3,4],sets:"3 × 12 each leg",time:"6 min",rest:40,how:"Start on hands and knees. Lift one bent leg towards the ceiling. Keep your back steady and change legs."},
  {name:"Fire Hydrants",icon:"🐕",areas:[1,2,3],sets:"3 × 12 each side",time:"6 min",rest:40,how:"Start on hands and knees. Lift one bent leg sideways while keeping hips stable. Repeat on the other side."},
  {name:"Reverse Lunges",icon:"🦵",areas:[0,3,4,7,9],sets:"2 × 10 each leg",time:"7 min",rest:45,how:"Step one foot backwards. Bend both knees gently, then return to standing. Alternate legs."},
  {name:"Plank",icon:"💪",areas:[0,2,5,8,9],sets:"3 × 20 sec",time:"4 min",rest:40,how:"Place forearms on the floor and extend legs. Keep your body straight and core gently engaged."},
  {name:"Dead Bug",icon:"🧘‍♀️",areas:[0,2,5,11],sets:"2 × 10 each side",time:"5 min",rest:30,how:"Lie on your back with arms raised and knees bent. Lower opposite arm and leg slowly. Keep your back comfortable."},
  {name:"Bicycle Crunches",icon:"🚴‍♀️",areas:[0,2,5],sets:"2 × 12 each side",time:"5 min",rest:35,how:"Lie on your back. Bring one knee towards your chest while turning the opposite shoulder gently towards it."},
  {name:"Wall Push-ups",icon:"🙌",areas:[6,7,9],sets:"2 × 12",time:"5 min",rest:40,how:"Stand facing a wall. Place hands at shoulder height. Bend elbows to bring chest closer, then push away."},
  {name:"Arm Circles",icon:"💫",areas:[0,6,9,10],sets:"2 × 30 sec",time:"3 min",rest:20,how:"Extend arms sideways. Make small controlled circles, then reverse direction."},
  {name:"Bird Dog",icon:"🐦",areas:[5,9,11],sets:"2 × 10 each side",time:"5 min",rest:30,how:"Start on hands and knees. Extend opposite arm and leg. Keep your back steady and switch sides."},
  {name:"Cat-Cow Stretch",icon:"🐈",areas:[9,10,11],sets:"2 × 10",time:"4 min",rest:20,how:"On hands and knees, gently round your back while breathing out. Lift your chest gently while breathing in."},
  {name:"Standing Stretch",icon:"🧘",areas:[0,10,11],sets:"2 × 30 sec",time:"5 min",rest:20,how:"Stand comfortably. Stretch arms overhead and gently reach side to side. Never force a painful movement."},
  {name:"March in Place",icon:"🚶‍♀️",areas:[8,9,12],sets:"3 × 1 min",time:"5 min",rest:30,how:"Stand tall and march gently in place. Lift knees comfortably and move arms naturally."},
  {name:"Step Jacks",icon:"⭐",areas:[8,9,12],sets:"2 × 30 sec",time:"4 min",rest:30,how:"Step one foot sideways while raising arms. Return to the middle and repeat on the other side."},
  {name:"Wall Sit",icon:"🪑",areas:[4,7,12],sets:"2 × 20 sec",time:"4 min",rest:45,how:"Lean against a wall. Walk feet forward and slide down slightly. Hold a comfortable position."}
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
  let seconds = 0;
  let interval = null;

  function render() {
    const index = GOALS.indexOf(activeGoal);
    const exercises = EXERCISES.filter(e => e.areas.includes(index));

    container.innerHTML = `
      <div class="stack">
        <div class="page-header">
          <div>
            <h1 class="page-title">🦋 Dream Body</h1>
            <p class="small muted">Build strength. Move with confidence.</p>
          </div>
        </div>

        <article class="card">
          <h2>✨ Choose Your Goal</h2>
          <p class="small muted">Choose one or more fitness goals.</p>
          <div class="stack-sm">
            ${GOALS.map((g,i)=>`
              <button class="inner-tile row" data-goal="${i}"
                style="width:100%;text-align:left;cursor:pointer;
                border:1px solid ${activeGoal===g?"#a855f7":"transparent"};
                background:${activeGoal===g?"rgba(139,50,220,.2)":""}">
                <span>${data.goals.includes(g)?"☑️":"⬜"}</span>
                <strong>${g}</strong>
                <span style="margin-left:auto">›</span>
              </button>
            `).join("")}
          </div>
          <p class="small muted">${data.goals.length} goals selected</p>
        </article>

        ${activeGoal ? `
          <article class="card">
            <h2>🌸 ${activeGoal} Workout</h2>
            <p class="small muted">${exercises.length} exercises for this goal.</p>
            <div class="stack-sm">
              ${exercises.map(e=>`
                <div class="inner-tile" style="padding:15px">
                  <div style="font-size:55px;text-align:center;
                    padding:12px;background:rgba(160,80,180,.1);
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
                    data-learn="${e.name}">📖 Learn More</button>
                  <button class="btn small ${data.done.includes(e.name)?"primary":""}"
                    style="width:100%;margin-top:8px"
                    data-done="${e.name}">
                    ${data.done.includes(e.name)?"✓ Completed":"Mark Completed"}
                  </button>
                </div>
              `).join("")}
            </div>
          </article>

          <article class="card">
            <h2>⏱️ Workout Timer</h2>
            <div id="timerDisplay" style="font-size:44px;text-align:center;font-weight:800">00:00</div>
            <div class="row wrap" style="justify-content:center">
              <button class="btn primary" id="startTimer">▶ Start</button>
              <button class="btn" id="pauseTimer">Ⅱ Pause</button>
              <button class="btn" id="resetTimer">↻ Reset</button>
            </div>
          </article>

          <article class="card">
            <h2>🏆 Your Progress</h2>
            <p>${exercises.filter(e=>data.done.includes(e.name)).length} / ${exercises.length} completed</p>
            <div class="progress-track">
              <div class="progress-fill" style="width:${exercises.length?exercises.filter(e=>data.done.includes(e.name)).length/exercises.length*100:0}%"></div>
            </div>
          </article>
        ` : `
          <article class="card">
            <h2>🌙 Choose a goal to begin</h2>
            <p class="small muted">Select a goal above to see its workout plan.</p>
          </article>
        `}
      </div>

      <div id="exerciseModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:99999;align-items:center;justify-content:center;padding:18px">
        <div class="card" id="modalContent" style="width:100%;max-width:430px;max-height:85vh;overflow:auto"></div>
      </div>
    `;

    container.querySelectorAll("[data-goal]").forEach(btn=>{
      btn.onclick=()=>{
        const goal=GOALS[Number(btn.dataset.goal)];
        if(data.goals.includes(goal)){
          data.goals=data.goals.filter(g=>g!==goal);
        } else {
          data.goals.push(goal);
        }
        activeGoal=goal;
        data.activeGoal=goal;
        saveData(data);
        render();
      };
    });

    container.querySelectorAll("[data-learn]").forEach(btn=>{
      btn.onclick=()=>{
        const e=EXERCISES.find(x=>x.name===btn.dataset.learn);
        const modal=container.querySelector("#exerciseModal");
        container.querySelector("#modalContent").innerHTML=`
          <div style="font-size:55px;text-align:center">${e.icon}</div>
          <h2>${e.name}</h2>
          <p><strong>How to do it</strong></p>
          <p class="small">${e.how}</p>
          <p><strong>Sets:</strong> ${e.sets}</p>
          <p><strong>Duration:</strong> ${e.time}</p>
          <p><strong>Rest:</strong> ${e.rest} seconds</p>
          <p class="small muted">Move slowly, breathe normally and stop if you feel pain.</p>
          <button class="btn primary" id="closeModal" style="width:100%">Close</button>
        `;
        modal.style.display="flex";
        container.querySelector("#closeModal").onclick=()=>modal.style.display="none";
      };
    });

    container.querySelectorAll("[data-done]").forEach(btn=>{
      btn.onclick=()=>{
        const name=btn.dataset.done;
        data.done=data.done.includes(name)?data.done.filter(x=>x!==name):[...data.done,name];
        saveData(data);
        render();
      };
    });

    const display=container.querySelector("#timerDisplay");
    if(display){
      const update=()=>{
        display.textContent=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
      };
      container.querySelector("#startTimer").onclick=()=>{
        if(interval)return;
        interval=setInterval(()=>{seconds++;update();},1000);
      };
      container.querySelector("#pauseTimer").onclick=()=>{
        clearInterval(interval);interval=null;
      };
      container.querySelector("#resetTimer").onclick=()=>{
        clearInterval(interval);interval=null;seconds=0;update();
      };
    }
  }

  render();
}
