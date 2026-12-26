// 그림 담당: 고른 사진 4장을 네 컷 모양으로 도화지(canvas)에 그린다.

// 칸 하나의 크기와 칸 사이 간격(픽셀). 이 크기면 두 배치 모두 긴 쪽이 1800픽셀을 넘는다.
const CELL_WIDTH = 860;
const CELL_HEIGHT = 645; // 가로 4 : 세로 3
const GAP = 40;

// pictures: 그릴 사진 4장, columns: 한 줄에 놓을 칸 수(1이면 세로 4칸, 2면 2×2), color: 프레임 색
function drawFourCut(canvas, pictures, columns, color) {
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
  });
}
