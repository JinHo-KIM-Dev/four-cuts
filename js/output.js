// 그림 담당: 고른 사진 4장을 네 컷 모양으로 도화지(canvas)에 그린다.

// 칸 하나의 크기와 칸 사이 간격(픽셀). 이 크기면 두 배치 모두 긴 쪽이 1800픽셀을 넘는다.
const CELL_WIDTH = 860;
const CELL_HEIGHT = 645; // 가로 4 : 세로 3
const GAP = 40;
const STICKER_SIZE = 220; // 스티커의 처음 크기(1배)

// 프레임 맨 아래에 적는 글자
const TEXT_LINE = 90;    // 글자 한 줄이 차지하는 높이. 줄 수만큼 프레임이 아래로 길어진다.
const PHRASE_SIZE = 60;  // 문구의 글자 크기. 길어서 넘치면 저절로 작아진다.
const DATE_SIZE = 44;    // 날짜의 글자 크기
const TEXT_COLOR = "#4a3b40";
const BLACK_FRAME = "#000000"; // 이 프레임에서는 글자를 흰색으로 적는다. index.html의 검정 버튼과 같은 값이어야 한다.
// 앞에서부터 그 기기에 있는 글꼴을 쓴다: 아이폰과 맥, 윈도, 리눅스, 그 밖의 기기
const TEXT_FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif';

const VIDEO_SECONDS = 15;     // 완성된 영상의 길이(초). 녹화 10초를 이 시간에 맞춰 느리게 재생하고, 짧은 녹화는 반복한다.
const VIDEO_LONG_SIDE = 1280; // 완성된 영상의 긴 쪽 길이(픽셀)

// 뽀샤시 느낌을 바꾸는 숫자 4개
const SOFT_SHRINK = 10;  // 클수록 더 흐릿한 사진을 겹친다.
const SOFT_BLUR = 0.1;   // 0~1. 클수록 피부가 부드러워지지만 눈과 윤곽도 함께 흐려진다.
const SOFT_GLOW = 0.3;   // 0~1. 클수록 밝고 화사해진다.
const SOFT_CLEAR = 0.4;  // 0~1. 클수록 또렷하고 색이 진해진다.

// 뽀샤시용 작은 도화지. 화면에는 보이지 않으며, 그릴 때마다 새로 만들지 않고 계속 다시 쓴다.
const smallCanvas = document.createElement("canvas");
smallCanvas.width = CELL_WIDTH / SOFT_SHRINK;
smallCanvas.height = CELL_HEIGHT / SOFT_SHRINK;

// 도화지의 크기. lineCount는 맨 아래에 적을 글자의 줄 수다. 0이면 사진만 있는 프레임이 된다.
function fourCutSize(columns, lineCount = 0) {
  const rows = 4 / columns;
  return {
    width: columns * CELL_WIDTH + (columns + 1) * GAP,
    height: rows * CELL_HEIGHT + (rows + 1) * GAP + lineCount * TEXT_LINE,
  };
}

// 맨 아래에 적을 줄들: 문구가 위, 날짜가 아래. 비어 있는 것은 뺀다.
function frameLines(look) {
  return [{ text: look.phrase, size: PHRASE_SIZE }, { text: look.date, size: DATE_SIZE }].filter((line) => line.text);
}

// 미리보기, 사진, 영상을 모두 이 함수로 그린다. 그래서 셋의 모양이 같다.
// pictures: 그릴 사진 4장 또는 재생 중인 영상 4개. 영상이면 지금 장면이 그려진다.
// look: 꾸민 모습. columns(한 줄에 놓을 칸 수: 1이면 세로 4칸, 2면 2×2), color(프레임 색), filter(none/gray/soft), stickers,
//       date와 phrase(맨 아래에 적을 날짜와 문구. 빈 글자면 적지 않는다)
//       스티커의 x와 y는 0~1 사이의 비율이라 도화지 크기가 달라도 같은 자리에 붙는다. size는 처음 크기의 몇 배인지다.
// scale: 도화지를 줄이는 비율, mirrored: 칸마다 좌우를 뒤집을지
function drawFourCut(canvas, pictures, look, scale = 1, mirrored = false) {
  const { columns, color, filter, stickers } = look;
  const lines = frameLines(look);
  const full = fourCutSize(columns, lines.length);
  // 영상 형식은 가로세로가 짝수여야 해서 짝수로 맞춘다.
  const width = Math.round((full.width * scale) / 2) * 2;
  const height = Math.round((full.height * scale) / 2) * 2;
  // 녹화하는 도화지의 크기를 매 장면 다시 정하면 느려지므로 달라졌을 때만 정한다.
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const pen = canvas.getContext("2d");
  // 아래에서는 항상 원래 크기의 숫자로 그린다. 줄이는 일은 이 설정이 대신한다.
  pen.setTransform(width / full.width, 0, 0, height / full.height, 0, 0);
  pen.fillStyle = color;
  pen.fillRect(0, 0, full.width, full.height); // 앞에 그린 그림을 모두 덮는다.

  pictures.forEach((picture, index) => {
    // 왼쪽에서 오른쪽으로, 한 줄이 차면 아래 줄로 내려간다.
    const x = GAP + (index % columns) * (CELL_WIDTH + GAP);
    const y = GAP + Math.floor(index / columns) * (CELL_HEIGHT + GAP);

    // 사진과 칸의 비율이 달라도 찌그러지지 않도록, 사진 가운데에서 칸과 같은 비율만큼 잘라 쓴다.
    // 원래 크기는 영상이면 videoWidth, 사진이면 naturalWidth에 들어 있다.
    const pictureWidth = picture.videoWidth ?? picture.naturalWidth;
    const pictureHeight = picture.videoHeight ?? picture.naturalHeight;
    const cutScale = Math.min(pictureWidth / CELL_WIDTH, pictureHeight / CELL_HEIGHT);
    const cutWidth = CELL_WIDTH * cutScale;
    const cutHeight = CELL_HEIGHT * cutScale;
    const cutX = (pictureWidth - cutWidth) / 2;
    const cutY = (pictureHeight - cutHeight) / 2;

    pen.save();
    if (mirrored) {
      // 이 칸의 세로 가운데 선을 기준으로 좌우를 뒤집는다.
      pen.translate(2 * x + CELL_WIDTH, 0);
      pen.scale(-1, 1);
    }
    pen.drawImage(picture, cutX, cutY, cutWidth, cutHeight, x, y, CELL_WIDTH, CELL_HEIGHT);

    if (filter === "gray") coverGray(pen, x, y);
    if (filter === "soft") coverSoft(pen, picture, cutX, cutY, cutWidth, cutHeight, x, y);
    pen.restore(); // 뒤집은 설정이 다음 칸과 스티커에 남지 않게 되돌린다.
  });

  drawLines(pen, lines, full, color === BLACK_FRAME ? "white" : TEXT_COLOR);

  // 사진과 필터를 모두 그린 뒤에 붙여야 스티커가 맨 위에 오고, 필터의 영향도 받지 않는다.
  pen.textAlign = "center";
  pen.fillStyle = "black";
  for (const sticker of stickers) {
    pen.font = STICKER_SIZE * sticker.size + "px sans-serif"; // 이모지는 글자라서 글자 크기로 그린다.
    // 세로 가운데를 textBaseline = "middle"로 맞추면, 화면의 도화지와 저장용 도화지가 서로 다른 글꼴을 기준으로 삼아
    // 스티커 높이가 달라진다. 그래서 그려질 이모지의 위쪽과 아래쪽 길이를 직접 재서 가운데를 맞춘다.
    const size = pen.measureText(sticker.emoji);
    const down = (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2;
    pen.fillText(sticker.emoji, sticker.x * full.width, sticker.y * full.height + down);
  }
}

// 날짜와 문구를 마지막 사진 아래의 빈 곳 가운데에 적는다.
function drawLines(pen, lines, full, textColor) {
  // 저장용 도화지는 화면 밖에 있어서 이 페이지가 한국어인 것을 모른다. 그대로 두면 미리보기와 다른 글꼴로 적힌다.
  pen.canvas.lang = "ko";
  pen.textAlign = "center";
  pen.fillStyle = textColor;
  // 글자 줄들 위아래로 여백을 똑같이 남긴다. 사진 아래에는 원래 GAP만큼의 프레임이 있으므로 반씩 나눈다.
  const top = full.height - GAP / 2 - lines.length * TEXT_LINE;
  lines.forEach((line, index) => {
    const setSize = (size) => { pen.font = "bold " + size + "px " + TEXT_FONT; };
    setSize(line.size);
    // 글자마다, 기기마다 너비가 다르므로 직접 재 보고, 사진 너비보다 길면 그 비율만큼 줄인다.
    const room = full.width - 2 * GAP;
    const size = line.size * Math.min(1, room / pen.measureText(line.text).width);
    setSize(size);
    // fillText의 높이는 글자의 가운데가 아니라 밑줄 자리다. 글자 크기의 0.35배쯤 내리면 줄 가운데에 온다.
    // 스티커처럼 글자마다 재지 않는 이유: "가"와 "g"의 높이가 달라서, 한 글자 칠 때마다 문구가 위아래로 흔들린다.
    pen.fillText(line.text, full.width / 2, top + (index + 0.5) * TEXT_LINE + size * 0.35);
  });
}

// 캔버스에는 흑백, 흐림 기능(ctx.filter)이 따로 있지만 아이폰 사파리에서 안 될 수 있다.
// 그래서 아래 두 함수는 어디서나 되는 "겹쳐 섞기"로 같은 효과를 낸다.

// 흑백: 회색을 겹치되, 밝기는 아래 사진 것을 그대로 두고 색의 진하기만 회색(0)으로 바꾼다.
function coverGray(pen, x, y) {
  pen.save();
  pen.globalCompositeOperation = "saturation";
  pen.fillStyle = "gray";
  pen.fillRect(x, y, CELL_WIDTH, CELL_HEIGHT);
  pen.restore(); // 섞는 방법이 다음 칸에 남지 않게 되돌린다.
}

// 뽀샤시: 사진을 작게 줄였다가 다시 늘리면 흐릿해진다. 그 흐릿한 사진을 두 번 겹치고,
// 마지막에 선명한 원래 사진을 겹쳐 눈과 윤곽을 되살린다.
// 도화지에 그려 둔 칸이 아니라 원래 사진을 줄인다. 칸을 줄이면 옆의 프레임 색이 가장자리에 섞이기 때문이다.
function coverSoft(pen, picture, cutX, cutY, cutWidth, cutHeight, x, y) {
  const smallPen = smallCanvas.getContext("2d");
  smallPen.imageSmoothingQuality = "high";
  smallPen.clearRect(0, 0, smallCanvas.width, smallCanvas.height); // 투명한 사진에 앞 사진이 비치지 않게 비운다.
  smallPen.drawImage(picture, cutX, cutY, cutWidth, cutHeight, 0, 0, smallCanvas.width, smallCanvas.height);

  pen.save();
  pen.imageSmoothingQuality = "high";
  // 첫 번째: 아주 옅게 덮어 피부의 거친 점만 조금 부드럽게 한다.
  pen.globalAlpha = SOFT_BLUR;
  pen.drawImage(smallCanvas, x, y, CELL_WIDTH, CELL_HEIGHT);
  // 두 번째: screen은 빛을 더하듯 섞어서 항상 밝아진다.
  pen.globalAlpha = SOFT_GLOW;
  pen.globalCompositeOperation = "screen";
  pen.drawImage(smallCanvas, x, y, CELL_WIDTH, CELL_HEIGHT);
  // 세 번째: soft-light는 밝은 곳은 더 밝게, 어두운 곳은 더 어둡게 섞는다. 앞에서 뿌옇게 된 것이 또렷해진다.
  pen.globalAlpha = SOFT_CLEAR;
  pen.globalCompositeOperation = "soft-light";
  pen.drawImage(picture, cutX, cutY, cutWidth, cutHeight, x, y, CELL_WIDTH, CELL_HEIGHT);
  pen.restore();
}

// 저장할 사진 파일을 만든다. 미리보기와 같은 drawFourCut을 쓰므로 결과가 미리보기와 같다.
async function makePhoto(pictures, look) {
  const canvas = document.createElement("canvas"); // 화면에 보이지 않는 새 도화지. 고른 스티커의 점선이 없다.
  drawFourCut(canvas, pictures, look);
  // toBlob은 압축이 끝나면 resolve를 불러 준다. 그때까지 await로 기다린다. 0.92는 JPG 화질(0~1)이다.
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  // 메모리가 부족하면 오류 대신 빈 값(null)이 온다. 그대로 두면 빈 파일이 되므로 직접 오류를 낸다.
  if (blob === null) throw new Error("사진 파일을 만들지 못함");
  return new File([blob], "four-cuts-" + timeName() + ".jpg", { type: "image/jpeg" });
}

// 녹화 4개를 느리게 동시에 재생하면서 네 컷을 계속 그리고, 그 도화지를 녹화해 영상 파일을 만든다.
// 15초짜리 영상이라 만드는 데도 15초가 조금 넘게 걸린다.
// box: 만드는 모습을 보여 줄 자리. 아래 두 함수는 app.js가 넘겨준 것이다.
// shouldStop()은 장면마다 불러서 그만둘지 물어보고, showProgress(퍼센트)로 진행 상태를 알린다. 그만두면 null을 돌려준다.
async function makeVideo(box, clips, mirrored, look, shouldStop, showProgress) {
  const canvas = document.createElement("canvas");
  const videos = clips.map(() => document.createElement("video"));
  let stream = null;
  box.replaceChildren(canvas, ...videos);
  try {
    await Promise.all(videos.map((video, index) => loadClip(video, clips[index])));
    for (const video of videos) video.playbackRate = COUNT_SECONDS / VIDEO_SECONDS; // 10초를 15초에 걸쳐 재생한다.
    let seconds = 0; // 영상을 만들기 시작한 뒤 지난 시간
    for (const video of videos) {
      // 바로 찍은 컷은 녹화가 짧아 먼저 끝난다. 끝까지 재생되면 브라우저가 ended 신호를 보내므로 처음부터 다시 튼다.
      // 끝나기 1초 전부터는 다시 틀지 않는다. 10초를 다 채운 컷이 마지막 순간에 첫 장면으로 튀지 않게 하기 위해서다.
      // video.loop를 쓰지 않는 이유도 같다. loop는 언제나 반복한다.
      video.addEventListener("ended", () => { if (seconds < VIDEO_SECONDS - 1) video.play(); });
    }
    await Promise.all(videos.map((video) => video.play()));

    const full = fourCutSize(look.columns, frameLines(look).length);
    const scale = VIDEO_LONG_SIDE / Math.max(full.width, full.height);
    drawFourCut(canvas, videos, look, scale, mirrored);
    stream = canvas.captureStream(30); // 도화지의 움직임을 1초에 30장까지 내보낸다.
    const finish = startClip(stream);  // 카메라를 녹화할 때와 같은 함수(camera.js)
    const startedAt = performance.now();
    while (seconds < VIDEO_SECONDS) {
      // 화면이 새로 그려질 때마다 브라우저가 알려 준다. 그때마다 도화지를 다시 그리면 움직이는 그림이 된다.
      await new Promise(requestAnimationFrame);
      if (shouldStop()) return null;
      drawFourCut(canvas, videos, look, scale, mirrored);
      seconds = (performance.now() - startedAt) / 1000;
      showProgress(Math.min(100, Math.round((seconds / VIDEO_SECONDS) * 100)));
    }
    const blob = await finish();
    if (blob === null) throw new Error("영상 파일을 만들지 못함");
    const type = blob.type.split(";")[0]; // "video/mp4;codecs=..."에서 앞부분만 쓴다.
    return new File([blob], "four-cuts-" + timeName() + (type === "video/mp4" ? ".mp4" : ".webm"), { type });
  } finally {
    // 다 만들었든, 멈췄든, 실패했든 재생과 녹화를 끝내고 메모리를 비운다.
    for (const video of videos) {
      video.pause();
      URL.revokeObjectURL(video.src);
    }
    stream?.getTracks().forEach((track) => track.stop());
    canvas.remove();
    for (const video of videos) video.remove();
  }
}

// 녹화 파일을 재생할 수 있게 준비하고, 첫 장면이 나올 때까지 기다린다.
function loadClip(video, clip) {
  return new Promise((done, fail) => {
    video.muted = true;       // 소리가 없다고 알려야 휴대폰이 저절로 재생하는 것을 허락한다.
    video.playsInline = true; // 아이폰에서 전체 화면으로 커지지 않게 한다.
    video.preload = "auto";
    video.addEventListener("loadeddata", done, { once: true });
    video.addEventListener("error", () => fail(new Error("녹화를 열지 못함")), { once: true });
    video.src = URL.createObjectURL(clip);
    video.load();
  });
}

// 파일 이름이 겹치지 않게 지금 시각을 붙인다. 예: 20261227-153045
function timeName() {
  const now = new Date();
  const two = (number) => String(number).padStart(2, "0");
  return now.getFullYear() + two(now.getMonth() + 1) + two(now.getDate())
    + "-" + two(now.getHours()) + two(now.getMinutes()) + two(now.getSeconds());
}

// 완성된 파일을 사용자에게 건넨다. 어떻게 끝났는지 shared(공유), canceled(취소), downloaded(다운로드)로 알려 준다.
async function giveFile(file) {
  // 휴대폰은 공유 메뉴를 연다. 아이폰에서 다운로드하면 "파일" 앱으로 가지만, 공유 메뉴에서는 사진 앱에 저장할 수 있다.
  const isTouchDevice = matchMedia("(pointer: coarse)").matches;
  if (isTouchDevice && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") return "canceled"; // 사용자가 공유 메뉴를 그냥 닫았을 때
      // 그 밖의 오류로 공유 메뉴를 쓸 수 없으면 아래에서 다운로드한다.
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // 바로 없애면 다운로드가 시작되기 전에 주소가 사라질 수 있어서 1분 뒤에 없앤다.
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return "downloaded";
}
