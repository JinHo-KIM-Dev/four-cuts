// 안내 직원: 작업 상태를 기억하고, 화면을 차례로 보여 준다.

// 작업 상태(주문서). 프로그램이 지금 상황을 기억하는 곳은 여기 하나뿐이다.
const work = newWork();

// 아무것도 적지 않은 새 주문서. 처음 열 때와 "처음부터 다시" 할 때 쓴다.
function newWork() {
  return {
    id: null,        // 작업 번호. 사진이 바뀔 때마다 새로 붙인다. 임시 보관함에서 작업을 구별하는 데 쓴다.
    screen: "start", // 지금 보이는 화면: start, camera, pick, edit, save
    method: null,    // 사진을 넣는 방법: camera(촬영) 또는 album(기존 사진)
    photos: [],      // 가지고 있는 사진 파일들
    clips: [],       // 촬영할 때 함께 녹화한 영상들. photos와 번호가 같다. 기존 사진이거나 녹화가 안 되면 비어 있다.
    mirrored: false, // 녹화한 영상을 거울처럼 뒤집어야 하는지. 사진은 찍을 때 이미 뒤집었다.
    picked: [],      // 고른 순서. photos의 몇 번째 사진인지 적는다. 컴퓨터는 0부터 세므로 [2, 0]은 3번째, 1번째 사진
    columns: "1",    // 배치. 한 줄에 놓을 칸 수: "1"(세로 4칸) 또는 "2"(2×2칸)
    color: "#ffd1dc", // 프레임 색
    filter: "none",  // 필터: none(원본), gray(흑백), soft(뽀샤시)
    stickers: [],    // 붙인 스티커들. 예: { emoji: "🐻", x: 0.3, y: 0.5, size: 2 }는 왼쪽에서 30%, 위에서 50% 자리에 2배 크기
    date: "",        // 프레임에 적을 날짜. 예: "2026.12.27". 빈 글자면 적지 않는다.
    phrase: "",      // 프레임에 적을 문구. 빈 글자면 적지 않는다.
    touchedAt: 0,    // 마지막 조작 시각. 여기서부터 20분을 센다.
  };
}

const PICK_COUNT = 4; // 네 컷이므로 4장
const PHRASE_MAX = 15; // 문구의 최대 글자 수. index.html의 maxlength도 같은 숫자로 맞춘다.

const timePart = document.getElementById("timePart");
const timeLeft = document.getElementById("timeLeft");
const timeHelp = document.getElementById("timeHelp");
const keepMessage = document.getElementById("keepMessage");
const cameraVideo = document.getElementById("cameraVideo");
const cameraMessage = document.getElementById("cameraMessage");
const countNumber = document.getElementById("countNumber");
const shootButton = document.getElementById("shootButton");
const nowButton = document.getElementById("nowButton");
const switchButton = document.getElementById("switchButton");
const retryButton = document.getElementById("retryButton");
const cameraAlbumButton = document.getElementById("cameraAlbumButton");
const photoList = document.getElementById("photoList");
const photoInput = document.getElementById("photoInput");
const pickMessage = document.getElementById("pickMessage");
const preview = document.getElementById("preview");
const editMessage = document.getElementById("editMessage");
const stickerSize = document.getElementById("stickerSize");
const dateButton = document.getElementById("dateButton");
const phraseInput = document.getElementById("phraseInput");
const saveMessage = document.getElementById("saveMessage");
const photoButton = document.getElementById("photoButton");
const videoMessage = document.getElementById("videoMessage");
const videoButton = document.getElementById("videoButton");
const remakeButton = document.getElementById("remakeButton");

let cameraCount = 0; // 카메라를 켜거나 끈 횟수. 늦게 켜진 카메라를 구별하는 데 쓴다.
let lastCamera = null; // 마지막으로 켜려고 한 카메라. "카메라 다시 켜기"에서 쓴다.
let isShooting = false; // 6장을 찍는 중인지
let pictures = []; // 고른 사진 4장을 그릴 수 있게 펼쳐 둔 것. 색을 바꿀 때마다 파일을 다시 열지 않으려고 둔다.
let wantedPhotos = []; // 가장 최근에 펼쳐 달라고 한 사진 파일들
let selectedSticker = null; // 지금 고른 스티커. 없으면 null
let grab = null; // 끄는 중일 때, 손가락과 스티커 중심 사이의 거리. 끌지 않으면 null
let photoFile = null; // 완성된 사진 파일
let saveCount = 0; // "저장하기"를 누른 횟수. 늦게 끝난 예전 사진을 구별하는 데 쓴다.
let videoFile = null; // 완성된 영상 파일
let videoCount = 0; // 영상 만들기를 시작하거나 멈춘 횟수
let isMakingVideo = false; // 영상을 만드는 중인지
let emptyCount = 0; // 화면의 작업을 모두 비운 횟수. 비우기 전에 넣던 사진을 구별하는 데 쓴다.

function showScreen(name) {
  if (work.screen === "camera") turnOffCamera(); // 촬영 화면을 떠날 때는 어디로 가든 카메라를 끈다.
  if (work.screen === "save") stopVideo(); // 받기 화면을 떠나면 만들던 영상을 멈춘다.
  document.getElementById(work.screen + "Screen").hidden = true;
  document.getElementById(name + "Screen").hidden = false;
  work.screen = name;
  // 앞 화면에서 아래로 내려가 있었어도 새 화면은 맨 위부터 보이게 한다.
  window.scrollTo(0, 0);
  keepWork();
}

// 하던 작업을 임시 보관함에 넣는다. 조작이 끝날 때마다 부른다.
// 기다리지 않고 부르므로 화면은 멈추지 않는다. 부를 때마다 20분을 처음부터 다시 센다.
async function keepWork() {
  work.touchedAt = Date.now();
  showTimeLeft(); // 1초를 기다리지 않고, 조작하자마자 20:00으로 돌아간 것을 보여 준다.
  if (work.photos.length === 0) return; // 아직 보관할 것이 없다.
  try {
    await saveWork(work);
    keepMessage.textContent = "";
  } catch {
    keepMessage.textContent = "저장 공간이 부족하거나 막혀 있어요. 창을 닫으면 하던 작업이 사라져요.";
  }
}

// 사진이 지워질 때까지 남은 시간을 오른쪽 위에 적는다. 지울 사진이 없으면 숨긴다.
// 따로 1씩 빼며 세지 않고 매번 시각으로 계산한다. 그래야 휴대폰이 잠들었다 깨어나도 맞는 시간이 나온다.
function showTimeLeft() {
  timePart.hidden = work.photos.length === 0;
  if (timePart.hidden) timeHelp.hidden = true; // 다음에 다시 나올 때 설명이 펼쳐져 있지 않게 접어 둔다.
  const seconds = Math.ceil((work.touchedAt + KEEP_TIME - Date.now()) / 1000);
  // padStart: 5초를 "05"처럼 두 자리로 맞춘다.
  timeLeft.textContent = "초기화 시간 " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

// 사진과 영상을 비우고, 보관함에 있는 것도 지운다.
function forgetPhotos() {
  if (work.id !== null) clearWork(work.id).catch(() => {}); // 보관함을 못 쓰는 상태면 지울 것도 없다.
  work.id = null;
  work.photos = [];
  work.clips = [];
  work.picked = [];
}

// 화면에 남은 작업을 모두 비우고 시작 화면으로 간다. 보관함을 지우는 일은 부르는 쪽에서 한다.
function emptyScreens() {
  // 번호를 바꾸면, 만들고 있던 사진과 확인하고 있던 파일이 늦게 끝나도 버려진다.
  emptyCount++;
  saveCount++;
  wantedPhotos = [];
  work.photos = []; // 먼저 비워야 showScreen이 이 작업을 다시 보관하지 않는다.
  showScreen("start");
  Object.assign(work, newWork());
  // 얼굴이 담긴 그림과 완성 파일도 메모리에 남기지 않는다.
  pictures = [];
  selectedSticker = null;
  grab = null;
  photoFile = null;
  videoFile = null;
  phraseInput.value = "";
  preview.width = 0; // 도화지에 그려 둔 그림도 지워진다.
  showPhotos();
}

// "처음부터 다시"를 눌렀을 때
function restart() {
  if (!confirm("사진과 꾸민 내용이 모두 사라져요. 처음부터 다시 할까요?")) return;
  if (work.id !== null) clearWork(work.id).catch(() => {});
  emptyScreens();
}

// 20분 동안 조작이 없었으면 사진을 지운다. 1초마다, 그리고 가려졌던 화면이 다시 보일 때 브라우저가 부른다.
// 20분짜리 알람을 하나 맞추지 않는 이유: 휴대폰이 잠들면 알람도 멈춘다. 시각을 비교하면 깨어나자마자 알 수 있다.
function checkExpired() {
  showTimeLeft();
  if (work.photos.length === 0 || !isExpired(work.touchedAt)) return;
  clearExpired().catch(() => {});
  emptyScreens();
  keepMessage.textContent = "20분 동안 조작이 없어서 사진을 지웠어요. 처음부터 다시 시작해 주세요.";
}

// 프로그램을 열면 보관해 둔 작업을 꺼내 하던 화면으로 돌아간다.
async function startApp() {
  let saved;
  try {
    saved = await loadWork();
  } catch {
    return; // 보관함을 쓸 수 없는 브라우저다. 처음부터 시작하면 된다.
  }
  // 꺼내는 사이에 이미 버튼을 눌러 시작했다면 방해하지 않는다.
  if (saved === null || work.method !== null) return;
  const { screen, ...rest } = saved; // 화면은 아래에서 순서대로 열어야 하므로 따로 뺀다.
  Object.assign(work, rest);
  showPhotos();
  if (screen === "pick") showScreen("pick");
  if (screen === "edit" || screen === "save") await openEdit();
  // 완성 파일은 보관하지 않으므로 다시 만든다. 기다리는 사이에 "이전"을 눌렀다면 그대로 둔다.
  if (screen === "save" && work.screen === "edit" && pictures.length === PICK_COUNT) startSaving();
}

function startWith(method) {
  // 방법을 바꾸면 앞 방법으로 넣은 사진은 비운다. 촬영한 사진과 기존 사진이 섞이지 않게 하기 위해서다.
  if (method !== work.method) forgetPhotos();
  work.method = method;
  keepMessage.textContent = "";
  pickMessage.textContent = "";
  showPhotos();
  if (method === "camera") startCamera({ facingMode: "user" }); // 처음에는 앞 카메라
  else showScreen("pick");
}

function goBack() {
  if (work.screen === "camera") showScreen("start");
  // 고르기 화면은 두 길에서 올 수 있어서, 어느 길로 왔는지에 따라 돌아갈 곳이 다르다.
  else if (work.screen === "pick" && work.method === "camera") shootAgain();
  else if (work.screen === "pick") showScreen("start");
  else if (work.screen === "edit") showScreen("pick");
  else if (work.screen === "save") showScreen("edit");
}

// 다시 찍으면 찍어 둔 사진이 사라지므로 먼저 물어본다.
function shootAgain() {
  if (!confirm("촬영으로 돌아가면 찍은 사진 6장이 사라져요. 다시 찍을까요?")) return;
  startWith("camera");
}

// 촬영 화면을 열고 카메라를 켠다. which는 어떤 카메라인지 적은 것이다.
async function startCamera(which) {
  // 새로 찍을 것이므로 앞에 찍은 사진과 영상은 비운다.
  forgetPhotos();
  lastCamera = which;
  showScreen("camera");
  turnOffCamera(); // 카메라를 바꿀 때: 휴대폰은 앞뒤 카메라를 동시에 켤 수 없어서 먼저 끈다.
  const myCount = cameraCount;
  shootButton.hidden = false;
  shootButton.disabled = true; // 첫 장면이 나오면 allowShooting이 켠다.
  switchButton.hidden = true;
  retryButton.hidden = true;
  cameraAlbumButton.hidden = true;
  cameraMessage.textContent = "카메라 사용을 허용해 주세요.";
  try {
    const stream = await openCamera(which);
    // 권한 창이 떠 있는 동안 "이전"을 눌렀다면, 뒤늦게 켜진 카메라를 바로 끈다.
    if (myCount !== cameraCount) {
      closeCamera(stream);
      return;
    }
    cameraVideo.classList.toggle("mirrored", isMirrored(stream));
    cameraVideo.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    // ended: 카메라 선이 빠지는 등 연결이 끊겼다. mute: 전화 등으로 카메라가 잠시 장면을 보내지 않는다.
    track.addEventListener("ended", () => { if (myCount === cameraCount) interruptCamera(); });
    track.addEventListener("mute", () => { if (myCount === cameraCount && isShooting) interruptCamera(); });
    const cameras = await listCameras(); // 카메라 수는 권한을 받은 뒤에야 정확히 알 수 있다.
    if (myCount === cameraCount) switchButton.hidden = cameras.length < 2;
  } catch (error) {
    if (myCount === cameraCount) showCameraError(cameraErrorText(error));
  }
}

function turnOffCamera() {
  cameraCount++;
  isShooting = false;
  if (cameraVideo.srcObject !== null) closeCamera(cameraVideo.srcObject);
  cameraVideo.srcObject = null;
  countNumber.textContent = "";
  nowButton.hidden = true;
}

// 카메라가 켜져도 첫 장면이 오기 전에는 찍을 그림이 없다. 첫 장면이 오면 브라우저가 이 함수를 부른다.
function allowShooting() {
  shootButton.disabled = false;
  cameraMessage.textContent = "촬영 시작을 누르면 " + COUNT_SECONDS + "초씩 세며 " + SHOT_COUNT + "장을 찍어요. 준비되면 둥근 버튼으로 바로 찍을 수 있어요.";
  if (chooseClipFormat() === undefined) cameraMessage.textContent += " 이 기기에서는 영상을 만들 수 없어서 사진만 저장돼요.";
}

function cameraErrorText(error) {
  // 안전하지 않은 주소(http)에서는 브라우저가 카메라 기능 자체를 숨긴다.
  if (!navigator.mediaDevices) return "이 주소에서는 카메라를 쓸 수 없어요. https:// 주소로 열어 주세요.";
  if (error.name === "NotAllowedError") return "카메라 사용이 막혀 있어요. 브라우저 설정에서 카메라를 허용한 뒤 다시 켜 주세요.";
  if (error.name === "NotFoundError") return "카메라를 찾지 못했어요. 카메라가 연결되어 있는지 확인해 주세요.";
  if (error.name === "NotReadableError") return "카메라를 켤 수 없어요. 다른 프로그램이 카메라를 쓰고 있는지 확인해 주세요.";
  return "카메라를 쓸 수 없어요. (" + error.name + ")";
}

// 이유를 보여 주고, 카메라를 다시 켜거나 기존 사진으로 갈 수 있는 버튼을 보여 준다.
function showCameraError(text) {
  turnOffCamera();
  cameraMessage.textContent = text;
  shootButton.hidden = true;
  switchButton.hidden = true;
  retryButton.hidden = false;
  cameraAlbumButton.hidden = false;
}

// 촬영이 끊겼을 때: 카메라를 끄고 안내한다. 카메라가 꺼지면 shootSix도 스스로 멈춘다.
function interruptCamera() {
  showCameraError(isShooting ? "촬영이 중단됐어요. 카메라를 다시 켜고 1번 컷부터 찍어 주세요." : "카메라 연결이 끊겼어요.");
}

async function startShooting() {
  shootButton.hidden = true; // 찍는 동안에는 또 누르거나 카메라를 바꿀 수 없게 한다.
  switchButton.hidden = true;
  nowButton.hidden = false;
  nowButton.disabled = true; // showCount가 켠다.
  isShooting = true;
  const myCount = cameraCount;
  try {
    const result = await shootSix(cameraVideo, showCount, showShot);
    if (myCount !== cameraCount) return; // 찍는 도중 "이전"을 눌렀거나 촬영이 끊겼다.
    if (result === null) {
      interruptCamera();
      return;
    }
    work.id = crypto.randomUUID(); // 겹치지 않는 새 번호
    work.photos = result.photos;
    work.clips = result.clips;
    work.mirrored = result.mirrored;
    pickMessage.textContent = work.clips.length === SHOT_COUNT
      ? "사진 " + SHOT_COUNT + "장과 영상 " + SHOT_COUNT + "개를 담았어요. 사진을 고르면 같은 컷의 영상도 함께 골라져요."
      : "사진 " + SHOT_COUNT + "장을 담았어요. 영상은 만들지 못해서 사진만 저장할 수 있어요.";
    showPhotos();
    showScreen("pick");
  } catch (error) {
    if (myCount === cameraCount) showCameraError(cameraErrorText(error));
  }
}

function showCount(shot, left) {
  if (work.screen !== "camera") return;
  countNumber.textContent = left;
  // 처음 1초는 누를 수 없다. 녹화가 너무 짧으면 빈 파일이 되어 영상을 만들지 못하기 때문이다.
  nowButton.disabled = left === COUNT_SECONDS;
  cameraMessage.textContent = SHOT_COUNT + "장 중 " + shot + "번째 컷";
}

// 찍는 순간 화면을 하얗게 덮었다가 서서히 걷어 낸다. 화면에만 겹치는 것이라 사진에는 찍히지 않는다.
function showShot() {
  nowButton.disabled = true; // 다음 컷을 세기 시작할 때까지 누를 수 없다.
  countNumber.textContent = "";
  document.getElementById("flash").animate([{ opacity: 1 }, { opacity: 0 }], FLASH_TIME);
}

async function switchCamera() {
  switchButton.disabled = true; // 바꾸는 동안 두 번 눌리지 않게 한다.
  const next = await chooseNextCamera(cameraVideo.srcObject);
  switchButton.disabled = false;
  if (work.screen === "camera") startCamera(next);
}

// 주문서의 사진들을 화면에 새로 늘어놓는다.
function showPhotos() {
  document.getElementById("addButton").hidden = work.method !== "album"; // 촬영한 사진에는 추가할 수 없다.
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
  keepWork();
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
  const myCount = emptyCount;
  let wrongCount = 0;
  let extraCount = 0;
  pickMessage.textContent = "사진을 확인하고 있어요…";
  for (const file of files) {
    const ok = await canOpen(file);
    // 확인을 기다리는 사이에 촬영으로 바꿨거나 "처음부터 다시"를 눌렀다면 사진을 넣지 않는다.
    if (work.method !== "album" || myCount !== emptyCount) return;
    if (!ok) {
      wrongCount++;
    } else if (work.picked.length === PICK_COUNT) {
      extraCount++;
    } else {
      // 고른 사진만 순서대로 남기고 새 사진을 뒤에 붙인다. 선택을 푼 사진은 여기서 빠진다.
      work.id = crypto.randomUUID();
      work.photos = [...work.picked.map((index) => work.photos[index]), file];
      work.picked = work.photos.map((photo, index) => index);
    }
  }
  const messages = [];
  if (wrongCount > 0) messages.push("사진이 아니거나 이 브라우저에서 열 수 없는 파일 " + wrongCount + "개는 넣지 않았어요.");
  if (extraCount > 0) messages.push("4장까지만 넣을 수 있어서 " + extraCount + "장은 넣지 않았어요.");
  pickMessage.textContent = messages.join(" ");
  showPhotos();
  keepWork();
}

// 고른 사진 4장을 펼친 뒤 꾸미기 화면에 네 컷을 그린다.
async function openEdit() {
  showScreen("edit");
  const photos = work.picked.map((index) => work.photos[index]);
  wantedPhotos = photos;
  pictures = [];
  selectedSticker = null;
  phraseInput.value = work.phrase; // 새로고침하고 이어서 할 때, 적어 둔 문구를 입력칸에도 되돌려 놓는다.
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
  dateButton.setAttribute("aria-pressed", work.date !== "");
  document.getElementById("removeStickerButton").disabled = selectedSticker === null;
  stickerSize.disabled = selectedSticker === null;
  // 다른 스티커를 고르면 막대도 그 스티커의 크기를 가리키게 한다.
  stickerSize.value = selectedSticker === null ? 1 : selectedSticker.size;
  // 사진이 아직 준비되지 않았으면 그리지 않는다. 준비가 끝나면 openEdit가 다시 부른다.
  if (pictures.length !== PICK_COUNT) return;
  drawFourCut(preview, pictures, currentLook());
  if (selectedSticker !== null) drawSelection();
}

// 그림 담당에게 넘겨줄, 지금 꾸민 모습
function currentLook() {
  return {
    columns: Number(work.columns), color: work.color, filter: work.filter, stickers: work.stickers,
    date: work.date, phrase: work.phrase.trim(), // 띄어쓰기만 적었으면 빈 글자가 되어 프레임이 길어지지 않는다.
  };
}

// 고른 스티커에 점선 테두리를 두른다. 저장할 사진에는 들어가면 안 되므로 drawFourCut 밖에서 미리보기에만 그린다.
function drawSelection() {
  const pen = preview.getContext("2d");
  const size = STICKER_SIZE * selectedSticker.size * 1.3; // 스티커보다 조금 크게
  const drawBox = () => pen.strokeRect(selectedSticker.x * preview.width - size / 2, selectedSticker.y * preview.height - size / 2, size, size);
  pen.lineWidth = 8;
  // 흰 선을 먼저 긋고 그 위에 진한 점선을 긋는다. 흰색과 검정 프레임 어디에서나 둘 중 하나는 보인다.
  pen.strokeStyle = "white";
  pen.setLineDash([]);
  drawBox();
  pen.strokeStyle = "#4a3b40";
  pen.setLineDash([24, 16]);
  drawBox();
}

// 꾸미기 버튼은 모두 이 함수를 쓴다. 예: setOption("color", "#cfe8fc")
function setOption(name, value) {
  work[name] = value;
  showEdit();
  keepWork();
}

// 날짜나 문구를 바꾼다. name은 "date" 또는 "phrase"
function setText(name, value) {
  const height = () => fourCutSize(Number(work.columns), frameLines(currentLook()).length).height;
  const before = height();
  work[name] = value;
  // 줄이 늘거나 줄면 프레임 높이가 바뀐다. 스티커 자리는 높이의 비율로 적혀 있어서 그대로 두면 얼굴에서 밀려난다.
  // 바뀐 높이에 맞춰 비율을 다시 적으면 사진 위의 같은 자리에 남는다. 1을 넘으면 도화지 밖이므로 1에서 멈춘다.
  const change = before / height();
  for (const sticker of work.stickers) sticker.y = Math.min(sticker.y * change, 1);
  showEdit();
  keepWork();
}

// 오늘 날짜를 "2026.12.27" 모양으로 적거나, 이미 적혀 있으면 지운다.
function toggleDate() {
  const now = new Date();
  const two = (number) => String(number).padStart(2, "0");
  const today = now.getFullYear() + "." + two(now.getMonth() + 1) + "." + two(now.getDate());
  setText("date", work.date === "" ? today : "");
}

function addSticker(emoji) {
  // 여러 개를 잇달아 붙여도 겹쳐서 하나로 보이지 않게, 붙일 때마다 자리를 조금씩 옮긴다.
  const step = work.stickers.length % 5;
  selectedSticker = { emoji, x: 0.3 + step * 0.1, y: 0.3 + step * 0.1, size: 1 };
  work.stickers.push(selectedSticker);
  showEdit();
  keepWork();
  // 휴대폰에서는 스티커 버튼이 미리보기보다 한참 아래에 있다. 붙은 것이 보이도록 미리보기로 올라간다.
  // nearest: 미리보기가 이미 다 보이면 화면을 움직이지 않는다.
  preview.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function resizeSticker() {
  selectedSticker.size = Number(stickerSize.value); // 막대의 값은 글자로 오므로 숫자로 바꾼다.
  showEdit();
}

function removeSticker() {
  work.stickers = work.stickers.filter((sticker) => sticker !== selectedSticker);
  selectedSticker = null;
  showEdit();
  keepWork();
}

// 마우스나 손가락이 미리보기의 어디에 있는지 0~1 비율로 알려 준다.
function pointerPlace(event) {
  return { x: event.offsetX / preview.clientWidth, y: event.offsetY / preview.clientHeight };
}

// 누른 자리에 있는 스티커를 찾는다. 겹쳐 있으면 맨 위(나중에 붙인 것)를 고른다.
function findSticker(place) {
  // 화면에서는 스티커가 작게 보이므로, 손가락으로도 잡히게 반지름을 최소 24픽셀로 한다.
  const shrink = preview.clientWidth / preview.width;
  return work.stickers.findLast((sticker) => {
    const reach = Math.max((STICKER_SIZE * sticker.size / 2) * shrink, 24);
    const distanceX = (sticker.x - place.x) * preview.clientWidth;
    const distanceY = (sticker.y - place.y) * preview.clientHeight;
    return Math.hypot(distanceX, distanceY) <= reach;
  });
}

function startDrag(event) {
  // 두 번째 손가락이나 마우스 오른쪽 버튼은 무시한다.
  if (!event.isPrimary || event.button !== 0) return;
  const place = pointerPlace(event);
  selectedSticker = findSticker(place) ?? null; // 빈 곳을 누르면 선택이 풀린다.
  if (selectedSticker !== null) {
    // 잡은 지점과 중심의 거리를 기억해 두면, 가장자리를 잡아도 스티커가 갑자기 튀지 않는다.
    grab = { x: selectedSticker.x - place.x, y: selectedSticker.y - place.y };
    // 끌다가 미리보기 밖으로 나가도 계속 신호를 받는다. 없으면 밖에서 손을 뗀 것을 알 수 없다.
    preview.setPointerCapture(event.pointerId);
  }
  showEdit();
}

function moveSticker(event) {
  if (grab === null || !event.isPrimary) return;
  const place = pointerPlace(event);
  // 0~1을 벗어나지 않게 해서, 스티커가 도화지 밖으로 사라지지 않게 한다.
  selectedSticker.x = Math.min(Math.max(place.x + grab.x, 0), 1);
  selectedSticker.y = Math.min(Math.max(place.y + grab.y, 0), 1);
  showEdit();
}

function endDrag(event) {
  if (!event.isPrimary || grab === null) return;
  grab = null;
  keepWork(); // 끄는 동안이 아니라 손을 뗐을 때 한 번만 보관한다.
}

// "저장하기"를 누르면 받기 화면을 열고 사진과 영상을 차례로 만든다.
// 사진을 먼저 만들기 때문에, 영상을 만드는 동안에도 사진을 받을 수 있고 영상이 실패해도 사진은 남는다.
async function startSaving() {
  showScreen("save");
  saveCount++;
  const myCount = saveCount;
  document.getElementById("videoPart").hidden = work.method !== "camera"; // 기존 사진에는 영상이 없다.
  videoButton.hidden = true;
  remakeButton.hidden = true;
  videoMessage.textContent = "";
  await preparePhoto(myCount);
  // 사진을 만드는 사이에 다른 화면으로 갔다면 영상은 만들지 않는다.
  if (myCount === saveCount && work.screen === "save" && work.method === "camera") prepareVideo();
}

async function preparePhoto(myCount) {
  photoButton.hidden = true;
  saveMessage.textContent = "사진을 만드는 중이에요…";
  try {
    const file = await makePhoto(pictures, currentLook());
    // 만드는 사이에 돌아가서 고치고 다시 저장했다면, 이 사진은 예전 모습이므로 버린다.
    if (myCount !== saveCount) return;
    photoFile = file;
    photoButton.hidden = false;
    saveMessage.textContent = "사진이 준비됐어요!";
  } catch {
    if (myCount === saveCount) saveMessage.textContent = "사진을 만들지 못했어요. 이전으로 갔다가 다시 저장해 주세요.";
  }
}

// 고른 사진과 같은 번호의 녹화로 영상을 만든다. "영상 다시 만들기"도 이 함수를 부른다.
async function prepareVideo() {
  keepWork(); // 여기서 20분을 다시 세므로, 15초쯤 걸리는 영상을 만드는 도중에 지워지지 않는다.
  videoButton.hidden = true;
  remakeButton.hidden = true;
  // 녹화가 없거나 이 브라우저가 영상을 만들지 못하면, 15초를 기다리게 하지 않고 바로 알려 준다.
  if (work.clips.length === 0 || chooseClipFormat() === undefined) {
    videoMessage.textContent = "이 기기에서는 영상을 만들 수 없어요. 사진은 받을 수 있어요.";
    return;
  }
  videoCount++;
  const myCount = videoCount;
  isMakingVideo = true;
  videoMessage.textContent = "영상을 만드는 중이에요… 화면을 켜 두세요.";
  try {
    const clips = work.picked.map((index) => work.clips[index]);
    const file = await makeVideo(document.getElementById("videoBox"), clips, work.mirrored, currentLook(),
      () => myCount !== videoCount,
      (percent) => { videoMessage.textContent = "영상을 만드는 중이에요… " + percent + "% 화면을 켜 두세요."; });
    if (myCount !== videoCount) return; // 도중에 stopVideo로 멈췄다.
    videoFile = file;
    videoButton.hidden = false;
    videoMessage.textContent = "영상이 준비됐어요!";
  } catch {
    if (myCount !== videoCount) return;
    remakeButton.hidden = false;
    videoMessage.textContent = "영상을 만들지 못했어요. 다시 만들거나 사진만 받을 수 있어요.";
  }
  isMakingVideo = false;
  keepWork(); // 완성된 때부터 다시 20분 동안 받을 수 있다.
}

// 번호를 바꾸면 만들고 있던 makeVideo가 다음 장면에서 스스로 멈춘다.
function stopVideo() {
  videoCount++;
  isMakingVideo = false;
}

// 준비가 끝난 뒤 버튼을 따로 누르게 하는 이유: 아이폰은 버튼을 누른 직후에만 공유 메뉴를 열어 준다.
// name은 안내문에 넣을 이름("사진" 또는 "영상")이다.
async function give(file, button, message, name) {
  keepWork(); // 받기도 조작이므로 20분을 다시 센다.
  button.disabled = true; // 공유 메뉴가 열려 있는 동안 또 누르지 못하게 한다.
  const result = await giveFile(file);
  button.disabled = false;
  if (result === "shared") message.textContent = "공유 메뉴를 마쳤어요. 사진 앱에 저장했다면 사진 앱에서 볼 수 있어요.";
  if (result === "canceled") message.textContent = "아직 저장하지 않았어요. 다시 누르면 받을 수 있어요.";
  if (result === "downloaded") message.textContent = name + "을 내려받았어요. 다운로드 폴더를 확인해 주세요.";
}

// 버튼과 할 일을 연결한다. 연결만 해 두면, 버튼이 눌릴 때 브라우저가 함수를 불러 준다.
document.getElementById("cameraButton").addEventListener("click", () => startWith("camera"));
document.getElementById("albumButton").addEventListener("click", () => startWith("album"));
cameraAlbumButton.addEventListener("click", () => startWith("album"));
shootButton.addEventListener("click", startShooting);
nowButton.addEventListener("click", shootNow);
switchButton.addEventListener("click", switchCamera);
retryButton.addEventListener("click", () => startCamera(lastCamera));
// 다른 탭으로 옮기거나, 전화를 받거나, 화면이 꺼지면 브라우저가 이 신호를 보낸다.
// 그동안은 카메라 장면이 멈춰서 같은 그림만 찍히므로, 찍는 중이었다면 멈추고 안내한다.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkExpired(); // 가려진 동안에는 시계가 멈출 수 있어서, 다시 보이자마자 확인한다.
  if (document.hidden && isShooting) interruptCamera();
  // 화면이 가려지면 그리기도 멈춰서 영상이 끊긴다. 그래서 만들기를 멈추고 다시 만들 수 있게 한다.
  if (document.hidden && isMakingVideo) {
    stopVideo();
    remakeButton.hidden = false;
    videoMessage.textContent = "화면을 벗어나서 영상 만들기를 멈췄어요.";
  }
});
cameraVideo.addEventListener("loadeddata", allowShooting);
document.getElementById("pickNextButton").addEventListener("click", openEdit);
document.getElementById("saveButton").addEventListener("click", startSaving);
photoButton.addEventListener("click", () => give(photoFile, photoButton, saveMessage, "사진"));
videoButton.addEventListener("click", () => give(videoFile, videoButton, videoMessage, "영상"));
remakeButton.addEventListener("click", prepareVideo);
document.getElementById("addButton").addEventListener("click", () => {
  keepWork(); // 사진을 고르는 동안 지워지지 않게 20분을 다시 센다.
  photoInput.click();
});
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
for (const button of document.querySelectorAll("[data-sticker]")) {
  button.addEventListener("click", () => addSticker(button.dataset.sticker));
}
dateButton.addEventListener("click", toggleDate);
// 글자를 칠 때마다 브라우저가 input 신호를 보낸다.
// 한글은 글자를 조합하는 동안 maxlength를 잠깐 넘을 수 있어서, 프레임에 적을 때 한 번 더 자른다.
phraseInput.addEventListener("input", () => setText("phrase", phraseInput.value.slice(0, PHRASE_MAX)));
// change는 다 치고 입력칸을 떠날 때 온다. 치는 도중에 입력칸을 고치면 한글 조합이 끊기므로 이때 맞춘다.
phraseInput.addEventListener("change", () => { phraseInput.value = work.phrase; });
document.getElementById("removeStickerButton").addEventListener("click", removeSticker);
// 막대를 움직이는 동안 브라우저가 input 신호를 계속 보낸다.
stickerSize.addEventListener("input", resizeSticker);
stickerSize.addEventListener("change", keepWork); // change는 막대에서 손을 뗐을 때 한 번만 온다.
// 포인터 신호는 마우스와 손가락을 똑같이 다룬다. 누름 → 움직임(여러 번) → 뗌 순서로 브라우저가 불러 준다.
preview.addEventListener("pointerdown", startDrag);
preview.addEventListener("pointermove", moveSticker);
preview.addEventListener("pointerup", endDrag);
preview.addEventListener("pointercancel", endDrag); // 전화가 오는 등 브라우저가 끌기를 끊었을 때
for (const button of document.querySelectorAll(".backButton")) {
  button.addEventListener("click", goBack);
}
for (const button of document.querySelectorAll(".restartButton")) {
  button.addEventListener("click", restart);
}
// 화면 어디든 누르면 브라우저가 부른다. 누른 곳이 남은 시간이면 설명을 펴고, 다른 곳이면 접는다.
document.addEventListener("pointerdown", (event) => { timeHelp.hidden = event.target !== timeLeft; });
// 마우스는 올리기만 해도 펴고, 벗어나면 접는다.
// 손가락도 닿고 떼는 순간 같은 신호를 보내므로 마우스인지 확인한다. 안 그러면 손을 떼자마자 설명이 닫힌다.
timeLeft.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") timeHelp.hidden = false; });
timeLeft.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") timeHelp.hidden = true; });
setInterval(checkExpired, 1000);

// 카카오톡 안에서 열렸으면 휴대폰의 기본 브라우저로 넘긴다.
// 카카오톡 안의 브라우저는 자기 이름표(userAgent)에 KAKAOTALK이라고 적어 두므로 그것으로 알아본다.
function leaveKakaoTalk() {
  if (!/KAKAOTALK/i.test(navigator.userAgent)) return;
  // kakaotalk://로 시작하는 주소는 웹페이지가 아니라 카카오톡 앱에 보내는 부탁이다. "이 주소를 바깥에서 열어 줘"
  // 주소 안에 주소를 넣는 것이라, 섞이지 않게 encodeURIComponent로 포장한다.
  const outside = "kakaotalk://web/openExternal?url=" + encodeURIComponent(location.href);
  // 카카오톡이 공식 문서로 약속한 기능이 아니라서 안 될 수도 있다. 그때 직접 누르도록 버튼도 보여 준다.
  document.getElementById("outsideLink").href = outside;
  document.getElementById("kakaoPart").hidden = false;
  location.href = outside;
}

leaveKakaoTalk();
startApp();
