// 안내 직원: 작업 상태를 기억하고, 화면을 차례로 보여 준다.

// 작업 상태(주문서). 프로그램이 지금 상황을 기억하는 곳은 여기 하나뿐이다.
const work = {
  screen: "start", // 지금 보이는 화면: start, camera, pick, edit, save
  method: null,    // 사진을 넣는 방법: camera(촬영) 또는 album(기존 사진)
  photos: [],      // 가지고 있는 사진 파일들
  picked: [],      // 고른 순서. photos의 몇 번째 사진인지 적는다. 컴퓨터는 0부터 세므로 [2, 0]은 3번째, 1번째 사진
  columns: "1",    // 배치. 한 줄에 놓을 칸 수: "1"(세로 4칸) 또는 "2"(2×2칸)
  color: "#ffd1dc", // 프레임 색
  filter: "none",  // 필터: none(원본), gray(흑백), soft(뽀샤시)
};

const PICK_COUNT = 4; // 네 컷이므로 4장

const photoList = document.getElementById("photoList");
const photoInput = document.getElementById("photoInput");
const pickMessage = document.getElementById("pickMessage");
const preview = document.getElementById("preview");
const editMessage = document.getElementById("editMessage");

let pictures = []; // 고른 사진 4장을 그릴 수 있게 펼쳐 둔 것. 색을 바꿀 때마다 파일을 다시 열지 않으려고 둔다.
let wantedPhotos = []; // 가장 최근에 펼쳐 달라고 한 사진 파일들

function showScreen(name) {
  document.getElementById(work.screen + "Screen").hidden = true;
  document.getElementById(name + "Screen").hidden = false;
  work.screen = name;
  // 앞 화면에서 아래로 내려가 있었어도 새 화면은 맨 위부터 보이게 한다.
  window.scrollTo(0, 0);
}

function startWith(method) {
  // 방법을 바꾸면 앞 방법으로 넣은 사진은 비운다. 촬영한 사진과 기존 사진이 섞이지 않게 하기 위해서다.
  if (method !== work.method) {
    work.photos = [];
    work.picked = [];
  }
  work.method = method;
  document.getElementById("addButton").hidden = method !== "album";
  pickMessage.textContent = "";
  showPhotos();
  showScreen(method === "camera" ? "camera" : "pick");
}

function goBack() {
  if (work.screen === "camera") showScreen("start");
  // 고르기 화면은 두 길에서 올 수 있어서, 어느 길로 왔는지에 따라 돌아갈 곳이 다르다.
  else if (work.screen === "pick") showScreen(work.method === "camera" ? "camera" : "start");
  else if (work.screen === "edit") showScreen("pick");
  else if (work.screen === "save") showScreen("edit");
}

// 주문서의 사진들을 화면에 새로 늘어놓는다.
function showPhotos() {
  photoList.replaceChildren();
  work.photos.forEach((photo, index) => {
    const button = document.createElement("button");
    button.className = "photo";
    const image = document.createElement("img");
    image.alt = index + 1 + "번째 사진";
    // 사진 파일(Blob)은 바로 보여 줄 수 없어서, 이 창에서만 통하는 임시 주소를 붙인다.
    image.src = URL.createObjectURL(photo);
    // 임시 주소가 남아 있으면 메모리를 계속 차지하므로, 그림을 다 읽으면 주소를 없앤다.
    image.addEventListener("load", () => URL.revokeObjectURL(image.src));
    const number = document.createElement("span");
    number.className = "number";
    button.append(image, number);
    button.addEventListener("click", () => togglePick(index));
    photoList.append(button);
  });
  showPicks();
}

// 고른 순서 번호와 "다음" 버튼만 고친다. 사진을 다시 읽지 않아서 화면이 깜빡이지 않는다.
function showPicks() {
  [...photoList.children].forEach((button, index) => {
    const order = work.picked.indexOf(index); // 고르지 않았으면 -1
    const isPicked = order !== -1;
    button.classList.toggle("picked", isPicked);
    button.setAttribute("aria-pressed", isPicked);
    button.querySelector(".number").textContent = isPicked ? order + 1 : "";
  });
  document.getElementById("pickNextButton").disabled = work.picked.length !== PICK_COUNT;
}

function togglePick(index) {
  pickMessage.textContent = "";
  if (work.picked.includes(index)) {
    work.picked = work.picked.filter((other) => other !== index);
  } else if (work.picked.length === PICK_COUNT) {
    pickMessage.textContent = "4장까지만 고를 수 있어요. 바꾸려면 고른 사진을 먼저 눌러 빼 주세요.";
  } else {
    work.picked.push(index);
  }
  showPicks();
}

// 사진 파일을 그릴 수 있는 그림으로 펼친다. 열 수 없으면 오류가 나고, 부른 쪽에서 안내한다.
async function openPicture(file) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

// 형식 이름을 따지지 않고 실제로 열어 본다. 열리면 화면에도 보이고, 네 컷에도 그릴 수 있다.
async function canOpen(file) {
  try {
    await openPicture(file);
    return true;
  } catch {
    return false; // 사진이 아니거나, 깨졌거나, 이 브라우저가 모르는 형식. addFiles가 안내문을 보여 준다.
  }
}

async function addFiles(files) {
  let wrongCount = 0;
  let extraCount = 0;
  pickMessage.textContent = "사진을 확인하고 있어요…";
  for (const file of files) {
    const ok = await canOpen(file);
    // 확인을 기다리는 사이에 "이전"을 누르고 촬영으로 바꿨다면 사진을 넣지 않는다.
    if (work.method !== "album") return;
    if (!ok) {
      wrongCount++;
    } else if (work.picked.length === PICK_COUNT) {
      extraCount++;
    } else {
      // 고른 사진만 순서대로 남기고 새 사진을 뒤에 붙인다. 선택을 푼 사진은 여기서 빠진다.
      work.photos = [...work.picked.map((index) => work.photos[index]), file];
      work.picked = work.photos.map((photo, index) => index);
    }
  }
  const messages = [];
  if (wrongCount > 0) messages.push("사진이 아니거나 이 브라우저에서 열 수 없는 파일 " + wrongCount + "개는 넣지 않았어요.");
  if (extraCount > 0) messages.push("4장까지만 넣을 수 있어서 " + extraCount + "장은 넣지 않았어요.");
  pickMessage.textContent = messages.join(" ");
  showPhotos();
}

// 고른 사진 4장을 펼친 뒤 꾸미기 화면에 네 컷을 그린다.
async function openEdit() {
  showScreen("edit");
  const photos = work.picked.map((index) => work.photos[index]);
  wantedPhotos = photos;
  pictures = [];
  preview.hidden = true; // 준비되는 동안 앞에 그린 그림이 보이지 않게 한다.
  document.getElementById("saveButton").disabled = true;
  editMessage.textContent = "사진을 준비하고 있어요…";
  try {
    const opened = await Promise.all(photos.map(openPicture)); // 4장을 동시에 펼치고 모두 끝나기를 기다린다.
    // 기다리는 사이에 돌아가서 다른 사진을 골랐다면, 늦게 도착한 이 사진들은 버린다.
    if (wantedPhotos !== photos) return;
    pictures = opened;
    preview.hidden = false;
    document.getElementById("saveButton").disabled = false;
    editMessage.textContent = "";
    showEdit();
  } catch {
    // 고른 뒤에 원래 파일을 지우거나 옮기면 여기로 온다.
    if (wantedPhotos === photos) editMessage.textContent = "사진을 불러오지 못했어요. 이전으로 가서 다시 골라 주세요.";
  }
}

// 주문서대로 미리보기를 그리고, 고른 버튼을 표시한다.
function showEdit() {
  for (const button of document.querySelectorAll("[data-option]")) {
    button.setAttribute("aria-pressed", work[button.dataset.option] === button.dataset.value);
  }
  // 사진이 아직 준비되지 않았으면 그리지 않는다. 준비가 끝나면 openEdit가 다시 부른다.
  if (pictures.length === PICK_COUNT) drawFourCut(preview, pictures, Number(work.columns), work.color, work.filter);
}

// 꾸미기 버튼은 모두 이 함수를 쓴다. 예: setOption("color", "#cfe8fc")
function setOption(name, value) {
  work[name] = value;
  showEdit();
}

// 버튼과 할 일을 연결한다. 연결만 해 두면, 버튼이 눌릴 때 브라우저가 함수를 불러 준다.
document.getElementById("cameraButton").addEventListener("click", () => startWith("camera"));
document.getElementById("albumButton").addEventListener("click", () => startWith("album"));
document.getElementById("cameraNextButton").addEventListener("click", () => showScreen("pick"));
document.getElementById("pickNextButton").addEventListener("click", openEdit);
document.getElementById("saveButton").addEventListener("click", () => showScreen("save"));
document.getElementById("addButton").addEventListener("click", () => photoInput.click());
// 파일 고르기 창에서 사진을 정하면 브라우저가 change 신호를 보낸다.
photoInput.addEventListener("change", () => {
  const files = [...photoInput.files];
  // 비워 두지 않으면, 같은 사진을 다시 골랐을 때 브라우저가 "바뀐 것이 없다"며 신호를 보내지 않는다.
  photoInput.value = "";
  addFiles(files);
});
for (const button of document.querySelectorAll("[data-option]")) {
  button.addEventListener("click", () => setOption(button.dataset.option, button.dataset.value));
}
for (const button of document.querySelectorAll(".backButton")) {
  button.addEventListener("click", goBack);
}
