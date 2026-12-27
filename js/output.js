// 그림 담당: 고른 사진 4장을 네 컷 모양으로 도화지(canvas)에 그린다.

// 칸 하나의 크기와 칸 사이 간격(픽셀). 이 크기면 두 배치 모두 긴 쪽이 1800픽셀을 넘는다.
const CELL_WIDTH = 860;
const CELL_HEIGHT = 645; // 가로 4 : 세로 3
const GAP = 40;
const STICKER_SIZE = 220; // 스티커의 처음 크기(1배)

// 뽀샤시 느낌을 바꾸는 숫자 3개
const SOFT_SHRINK = 10;  // 클수록 더 흐릿한 사진을 겹친다.
const SOFT_BLUR = 0.35;  // 0~1. 클수록 피부와 윤곽이 부드러워진다.
const SOFT_GLOW = 0.35;  // 0~1. 클수록 밝고 화사해진다.

// 뽀샤시용 작은 도화지. 화면에는 보이지 않으며, 그릴 때마다 새로 만들지 않고 계속 다시 쓴다.
const smallCanvas = document.createElement("canvas");
smallCanvas.width = CELL_WIDTH / SOFT_SHRINK;
smallCanvas.height = CELL_HEIGHT / SOFT_SHRINK;

// pictures: 그릴 사진 4장, columns: 한 줄에 놓을 칸 수(1이면 세로 4칸, 2면 2×2), color: 프레임 색, filter: none/gray/soft
// stickers: 스티커 목록. x와 y는 0~1 사이의 비율이라 도화지 크기가 달라도 같은 자리에 붙는다. size는 처음 크기의 몇 배인지다.
function drawFourCut(canvas, pictures, columns, color, filter, stickers) {
  const rows = pictures.length / columns;
  // 도화지 크기를 정하면 앞에 그린 그림은 저절로 지워진다.
  canvas.width = columns * CELL_WIDTH + (columns + 1) * GAP;
  canvas.height = rows * CELL_HEIGHT + (rows + 1) * GAP;

  const pen = canvas.getContext("2d");
  pen.fillStyle = color;
  pen.fillRect(0, 0, canvas.width, canvas.height);

  pictures.forEach((picture, index) => {
    // 왼쪽에서 오른쪽으로, 한 줄이 차면 아래 줄로 내려간다.
    const x = GAP + (index % columns) * (CELL_WIDTH + GAP);
    const y = GAP + Math.floor(index / columns) * (CELL_HEIGHT + GAP);

    // 사진과 칸의 비율이 달라도 찌그러지지 않도록, 사진 가운데에서 칸과 같은 비율만큼 잘라 쓴다.
    const scale = Math.min(picture.naturalWidth / CELL_WIDTH, picture.naturalHeight / CELL_HEIGHT);
    const cutWidth = CELL_WIDTH * scale;
    const cutHeight = CELL_HEIGHT * scale;
    const cutX = (picture.naturalWidth - cutWidth) / 2;
    const cutY = (picture.naturalHeight - cutHeight) / 2;
    pen.drawImage(picture, cutX, cutY, cutWidth, cutHeight, x, y, CELL_WIDTH, CELL_HEIGHT);

    if (filter === "gray") coverGray(pen, x, y);
    if (filter === "soft") coverSoft(pen, picture, cutX, cutY, cutWidth, cutHeight, x, y);
  });

  // 사진과 필터를 모두 그린 뒤에 붙여야 스티커가 맨 위에 오고, 필터의 영향도 받지 않는다.
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "black";
  for (const sticker of stickers) {
    pen.font = STICKER_SIZE * sticker.size + "px sans-serif"; // 이모지는 글자라서 글자 크기로 그린다.
    pen.fillText(sticker.emoji, sticker.x * canvas.width, sticker.y * canvas.height);
  }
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

// 뽀샤시: 사진을 작게 줄였다가 다시 늘리면 흐릿해진다. 그 흐릿한 사진을 두 번 겹친다.
// 도화지에 그려 둔 칸이 아니라 원래 사진을 줄인다. 칸을 줄이면 옆의 프레임 색이 가장자리에 섞이기 때문이다.
function coverSoft(pen, picture, cutX, cutY, cutWidth, cutHeight, x, y) {
  const smallPen = smallCanvas.getContext("2d");
  smallPen.imageSmoothingQuality = "high";
  smallPen.clearRect(0, 0, smallCanvas.width, smallCanvas.height); // 투명한 사진에 앞 사진이 비치지 않게 비운다.
  smallPen.drawImage(picture, cutX, cutY, cutWidth, cutHeight, 0, 0, smallCanvas.width, smallCanvas.height);

  pen.save();
  pen.imageSmoothingQuality = "high";
  // 첫 번째: 반투명하게 덮어 잔주름과 윤곽을 부드럽게 한다.
  pen.globalAlpha = SOFT_BLUR;
  pen.drawImage(smallCanvas, x, y, CELL_WIDTH, CELL_HEIGHT);
  // 두 번째: screen은 빛을 더하듯 섞어서 항상 밝아진다.
  pen.globalAlpha = SOFT_GLOW;
  pen.globalCompositeOperation = "screen";
  pen.drawImage(smallCanvas, x, y, CELL_WIDTH, CELL_HEIGHT);
  pen.restore();
}
