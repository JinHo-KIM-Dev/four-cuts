// 안내 직원: 작업 상태를 기억하고, 화면을 차례로 보여 준다.

// 작업 상태(주문서). 프로그램이 지금 상황을 기억하는 곳은 여기 하나뿐이다.
const work = {
  screen: "start", // 지금 보이는 화면: start, camera, pick, edit, save
  method: null,    // 사진을 넣는 방법: camera(촬영) 또는 album(기존 사진)
};

function showScreen(name) {
  document.getElementById(work.screen + "Screen").hidden = true;
  document.getElementById(name + "Screen").hidden = false;
  work.screen = name;
  // 앞 화면에서 아래로 내려가 있었어도 새 화면은 맨 위부터 보이게 한다.
  window.scrollTo(0, 0);
}

function startWith(method) {
  work.method = method;
  showScreen(method === "camera" ? "camera" : "pick");
}

function goBack() {
  if (work.screen === "camera") showScreen("start");
  // 고르기 화면은 두 길에서 올 수 있어서, 어느 길로 왔는지에 따라 돌아갈 곳이 다르다.
  else if (work.screen === "pick") showScreen(work.method === "camera" ? "camera" : "start");
  else if (work.screen === "edit") showScreen("pick");
  else if (work.screen === "save") showScreen("edit");
}

// 버튼과 할 일을 연결한다. 연결만 해 두면, 버튼이 눌릴 때 브라우저가 함수를 불러 준다.
document.getElementById("cameraButton").addEventListener("click", () => startWith("camera"));
document.getElementById("albumButton").addEventListener("click", () => startWith("album"));
document.getElementById("cameraNextButton").addEventListener("click", () => showScreen("pick"));
document.getElementById("pickNextButton").addEventListener("click", () => showScreen("edit"));
document.getElementById("saveButton").addEventListener("click", () => showScreen("save"));
for (const button of document.querySelectorAll(".backButton")) {
  button.addEventListener("click", goBack);
}
