// 촬영 기사: 카메라를 켜고 끄고, 10초씩 세며 사진 6장을 찍는다. 세는 도중에 바로 찍을 수도 있다.
// 사진을 찍을 때마다 세기 시작한 때부터 찍을 때까지를 영상으로도 녹화한다.

const SHOT_COUNT = 6;     // 찍을 사진 수
const COUNT_SECONDS = 10; // 컷마다 세는 시간(초)
const FLASH_TIME = 700;   // 찍은 뒤 번쩍이는 시간(1000이 1초). 이 시간이 지나면 다음 컷을 센다.
const SOUND_VOLUME = 0.8; // 촬영음 크기(0~1)

const CLIP_BITS = 2500000; // 영상 1초에 쓰는 용량. 10초에 약 3MB로, 휴대폰에 무리를 주지 않으려는 크기다.

let stopCount = () => {}; // 지금 세고 있는 카운트다운을 끝내는 함수. 컷마다 새로 바뀐다.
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

// 남은 시간을 기다리지 않고 바로 찍는다. 둥근 버튼을 누르면 app.js가 부른다.
function shootNow() {
  stopCount();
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

// 브라우저마다 만들 수 있는 영상 형식이 다르다. 여러 기기에서 잘 열리는 MP4부터 물어본다.
// 만들 수 있는 형식이 하나도 없으면 undefined를 돌려준다.
function chooseClipFormat() {
  if (!window.MediaRecorder) return undefined;
  const formats = ["video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm"];
  return formats.find((format) => MediaRecorder.isTypeSupported(format));
}

// 카메라 화면의 녹화를 시작하고, 녹화를 끝내는 함수를 돌려준다. 그 함수를 부르면 영상 파일이 나온다.
// 영상은 사진에 따라오는 기능이다. 녹화가 안 되어도 촬영은 계속되도록 오류 대신 null을 준다.
function startClip(stream) {
  const pieces = [];
  let broken = false;
  let recorder;
  let stopped;
  try {
    recorder = new MediaRecorder(stream, { mimeType: chooseClipFormat(), videoBitsPerSecond: CLIP_BITS });
    // 브라우저는 영상을 조각으로 나눠 줄 수 있어서 모아 둔다.
    recorder.addEventListener("dataavailable", (event) => pieces.push(event.data));
    recorder.addEventListener("error", () => { broken = true; });
    // 멈췄다는 신호는 미리 기다려 둔다. 녹화가 스스로 멈춘 뒤에 기다리면 신호를 놓쳐 영원히 기다리게 된다.
    stopped = new Promise((done) => recorder.addEventListener("stop", done));
    recorder.start();
  } catch {
    return async () => null;
  }

  return async function finish() {
    if (recorder.state !== "inactive") recorder.stop();
    await stopped; // 마지막 조각은 stop()을 부른 뒤 조금 늦게 온다. 기다리지 않으면 끝부분이 빠진다.
    const clip = new Blob(pieces, { type: recorder.mimeType });
    return broken || clip.size === 0 ? null : clip;
  };
}

// 10초씩 세며 6장을 찍고, 사진(photos)과 영상(clips)을 돌려준다. 같은 컷의 사진과 영상은 번호가 같다.
// 사진은 이미 거울처럼 뒤집었지만 영상은 뒤집지 않은 상태라, 뒤집어야 하는지(mirrored)도 함께 돌려준다.
// 영상을 하나라도 만들지 못하면 clips는 빈 목록이다. 도중에 카메라가 꺼지면 null을 돌려준다.
// 아래 두 함수는 app.js가 넘겨준 것이다. 때가 되면 불러서 화면을 바꾸게 한다.
// showCount(몇 번째 컷, 남은 초)는 1초마다, showShot()은 찍는 순간마다 부른다.
async function shootSix(video, showCount, showShot) {
  prepareSound(); // await가 없다. 소리 파일을 받는 동안 촬영 시작이 늦어지지 않게 한다.
  const stream = video.srcObject;
  const mirrored = isMirrored(stream);
  const screenLock = await keepScreenOn();
  const photos = [];
  const clips = [];
  try {
    for (let shot = 1; shot <= SHOT_COUNT; shot++) {
      const finishClip = startClip(stream);
      let pressed = false;
      // 이 약속(Promise)은 stopCount를 부르는 순간 끝난다. 누르지 않으면 끝나지 않는다.
      const press = new Promise((done) => {
        stopCount = () => { pressed = true; done(); };
      });
      for (let left = COUNT_SECONDS; left > 0; left--) {
        // "이전"을 눌렀거나 카메라 연결이 끊기면 stream이 꺼진다(active가 false). 그러면 더 찍지 않는다.
        if (!stream.active) return null;
        showCount(shot, left);
        await Promise.race([wait(1000), press]); // 1초가 지나거나 버튼을 누르거나, 먼저 일어난 쪽에서 이어진다.
        if (pressed) break; // 그만 세고 바로 찍으러 간다.
      }
      if (!stream.active) return null;
      // 사진 찍기, 녹화 끝내기, 번쩍임을 함께 시작하고 모두 끝나기를 기다린다.
      const photoMaking = takePhoto(video, mirrored);
      const clipMaking = finishClip();
      playShutter();
      showShot();
      const [photo, clip] = await Promise.all([photoMaking, clipMaking, wait(FLASH_TIME)]);
      photos.push(photo);
      clips.push(clip);
    }
    // 네 컷 영상은 4칸이 모두 움직여야 하므로, 하나라도 빠졌으면 영상 없이 사진만 쓴다.
    return { photos, clips: clips.includes(null) ? [] : clips, mirrored };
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
