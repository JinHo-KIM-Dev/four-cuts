// 안내 직원: 작업 상태를 기억하고, 화면을 차례로 보여 준다.

// 작업 상태(주문서). 프로그램이 지금 상황을 기억하는 곳은 여기 하나뿐이다.
const work = {
  screen: "start", // 지금 보이는 화면: start, camera, pick, edit, save
  method: null,    // 사진을 넣는 방법: camera(촬영) 또는 album(기존 사진)
  photos: [],      // 가지고 있는 사진 파일들
  picked: [],      // 고른 순서. photos의 몇 번째 사진인지 적는다. 컴퓨터는 0부터 세므로 [2, 0]은 3번째, 1번째 사진
};

const PICK_COUNT = 4; // 네 컷이므로 4장

const photoList = document.getElementById("photoList");
const photoInput = document.getElementById("photoInput");
const pickMessage = document.getElementById("pickMessage");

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

// 형식 이름을 따지지 않고 실제로 열어 본다. 열리면 화면에도 보이고, 네 컷에도 그릴 수 있다.
async function canOpen(file) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return true;
  } catch {
    return false; // 사진이 아니거나, 깨졌거나, 이 브라우저가 모르는 형식. addFiles가 안내문을 보여 준다.
  } finally {
    URL.revokeObjectURL(image.src);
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

// 버튼과 할 일을 연결한다. 연결만 해 두면, 버튼이 눌릴 때 브라우저가 함수를 불러 준다.
document.getElementById("cameraButton").addEventListener("click", () => startWith("camera"));
document.getElementById("albumButton").addEventListener("click", () => startWith("album"));
document.getElementById("cameraNextButton").addEventListener("click", () => showScreen("pick"));
document.getElementById("pickNextButton").addEventListener("click", () => showScreen("edit"));
document.getElementById("saveButton").addEventListener("click", () => showScreen("save"));
document.getElementById("addButton").addEventListener("click", () => photoInput.click());
// 파일 고르기 창에서 사진을 정하면 브라우저가 change 신호를 보낸다.
photoInput.addEventListener("change", () => {
  const files = [...photoInput.files];
  // 비워 두지 않으면, 같은 사진을 다시 골랐을 때 브라우저가 "바뀐 것이 없다"며 신호를 보내지 않는다.
  photoInput.value = "";
  addFiles(files);
});
for (const button of document.querySelectorAll(".backButton")) {
  button.addEventListener("click", goBack);
}
