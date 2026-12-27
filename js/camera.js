// 촬영 기사: 카메라를 켜고 끄고, 10초씩 세며 사진 6장을 찍는다.

const SHOT_COUNT = 6;     // 찍을 사진 수
const COUNT_SECONDS = 10; // 컷마다 세는 시간(초)
const FLASH_TIME = 700;   // 찍은 뒤 번쩍이는 시간(1000이 1초). 이 시간이 지나면 다음 컷을 센다.
const SOUND_VOLUME = 0.8; // 촬영음 크기(0~1)

let speaker = null;      // 소리를 내는 장치. prepareSound가 만든다.
let shutterSound = null; // 틀 준비가 된 촬영음

// 카메라를 켜고 움직이는 화면(stream)을 돌려준다. which는 어떤 카메라인지 적은 것이다.
// 사용자가 권한 창에서 언제 답할지 모르므로, await로 화면을 멈추지 않고 기다린다.
// 켜지 못하면 오류가 나고, app.js가 이유를 안내한다.
async function openCamera(which) {
  return await navigator.mediaDevices.getUserMedia({
    // ideal은 "가능하면"이라는 뜻이다. 카메라가 못 맞추면 가까운 크기를 준다.
    video: { ...which, width: { ideal: 1280 }, height: { ideal: 960 } },
    audio: false,
  });
}

function closeCamera(stream) {
  stream.getTracks().forEach((track) => track.stop());
}

// 뒤 카메라만 뒤집지 않는다. PC 웹캠은 앞뒤를 알려 주지 않는데, 얼굴을 보는 카메라이므로 앞 카메라로 본다.
function isMirrored(stream) {
  return stream.getVideoTracks()[0].getSettings().facingMode !== "environment";
}

async function listCameras() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "videoinput");
}

// 지금 카메라 다음에 켤 카메라를 정한다.
async function chooseNextCamera(stream) {
  const now = stream.getVideoTracks()[0].getSettings();
  // 휴대폰: 뒤쪽에 렌즈가 여러 개여도 앞과 뒤만 오가게 한다.
  if (now.facingMode) return { facingMode: now.facingMode === "environment" ? "user" : "environment" };
  // PC: 앞뒤 구분이 없으므로 목록의 다음 카메라로 넘어간다.
  const cameras = await listCameras();
  const index = cameras.findIndex((camera) => camera.deviceId === now.deviceId);
  return { deviceId: { exact: cameras[(index + 1) % cameras.length].deviceId } };
}

function wait(milliseconds) {
  return new Promise((done) => setTimeout(done, milliseconds));
}

// 소리를 낼 준비를 한다. 휴대폰은 버튼을 누른 직후에만 소리를 허락하므로, "촬영 시작"을 누르자마자 불러야 한다.
// 소리가 안 나도 촬영은 되어야 하므로, 실패해도 그냥 넘어간다.
async function prepareSound() {
  try {
    speaker ??= new AudioContext(); // ??=는 "아직 없을 때만"이라는 뜻이다.
    speaker.resume();
    if (shutterSound === null) {
      const file = await fetch("sound/shutter.wav");
      // 파일을 바로 틀 수 있는 소리로 풀어 둔다. 찍는 순간에 풀면 소리가 늦게 난다.
      shutterSound = await speaker.decodeAudioData(await file.arrayBuffer());
    }
  } catch {
    shutterSound = null;
  }
}

function playShutter() {
  if (shutterSound === null) return;
  const player = speaker.createBufferSource(); // 한 번 틀면 다시 쓸 수 없어서 매번 새로 만든다.
  const volume = speaker.createGain();
  volume.gain.value = SOUND_VOLUME;
  player.buffer = shutterSound;
  player.connect(volume).connect(speaker.destination); // 소리 → 크기 조절 → 스피커
  player.start();
}

// 10초씩 세며 6장을 찍어 돌려준다. 도중에 카메라가 꺼지면 null을 돌려준다.
// 아래 두 함수는 app.js가 넘겨준 것이다. 때가 되면 불러서 화면을 바꾸게 한다.
// showCount(몇 번째 컷, 남은 초)는 1초마다, showShot()은 찍는 순간마다 부른다.
async function shootSix(video, showCount, showShot) {
  prepareSound(); // await가 없다. 소리 파일을 받는 동안 촬영 시작이 늦어지지 않게 한다.
  const stream = video.srcObject;
  const screenLock = await keepScreenOn();
  const photos = [];
  try {
    for (let shot = 1; shot <= SHOT_COUNT; shot++) {
      for (let left = COUNT_SECONDS; left > 0; left--) {
        // "이전"을 눌렀거나 카메라 연결이 끊기면 stream이 꺼진다(active가 false). 그러면 더 찍지 않는다.
        if (!stream.active) return null;
        showCount(shot, left);
        await wait(1000);
      }
      if (!stream.active) return null;
      const photo = await takePhoto(video, isMirrored(stream));
      photos.push(photo);
      playShutter();
      showShot();
      await wait(FLASH_TIME);
    }
    return photos;
  } finally {
    // 다 찍었든 중간에 멈췄든 마지막에 꼭 실행된다. ?.는 "있을 때만"이라는 뜻이다(지원하지 않는 기기에서는 null).
    screenLock?.release();
  }
}

// 지금 장면을 JPG 사진으로 만든다.
async function takePhoto(video, mirrored) {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const pen = canvas.getContext("2d");
  if (mirrored) {
    // 화면의 거울 모습은 CSS로 보이는 것만 뒤집은 것이라, 사진도 따로 뒤집어야 한다.
    // 도화지를 오른쪽 끝으로 옮긴 다음 좌우를 뒤집는다.
    pen.translate(canvas.width, 0);
    pen.scale(-1, 1);
  }
  pen.drawImage(video, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (blob === null) throw new Error("사진을 만들지 못함");
  return blob;
}

// 1분 동안 화면을 만지지 않으면 휴대폰 화면이 꺼질 수 있어서 켜 두도록 부탁한다.
// 지원하지 않는 기기에서도 촬영은 되어야 하므로, 실패해도 그냥 넘어간다.
async function keepScreenOn() {
  try {
    return await navigator.wakeLock.request("screen");
  } catch {
    return null;
  }
}
