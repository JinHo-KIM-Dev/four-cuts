<h1 align="center">웹 인생네컷 (four-cuts)</h1>

<p align="center">
  <b>A four-cut photo booth that runs entirely in your browser</b><br>
  설치 없이 웹 브라우저에서 네 컷 사진을 찍고, 꾸미고, 사진과 영상으로 간직하는 프로그램
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML-E34F26?logo=html5&logoColor=white" alt="HTML">
  <img src="https://img.shields.io/badge/CSS-1572B6" alt="CSS">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/GitHub%20Pages-222222?logo=githubpages&logoColor=white" alt="GitHub Pages">
</p>

<p align="center">
  <a href="https://jinho-kim-dev.github.io/four-cuts/"><b>바로 사용해 보기</b></a>
</p>

<p align="center">
  <img src="images/overview.png" alt="촬영, 사진 고르기, 꾸미기, 받기 화면" width="860"><br>
  <sub>촬영부터 받기까지의 실제 화면. 카메라 자리에는 예시용으로 그린 캐릭터를 넣었습니다.</sub>
</p>

---

## English Summary

**four-cuts** is a four-cut photo booth that runs entirely in the browser, with no installation, external libraries or build step. Take six shots with your camera or use four existing photos, decorate them, and save the result as a photo. Camera shots can also be saved as a moving four-cut video.

- **Flexible shooting:** a 10-second countdown for each shot, or an instant shot with the round shutter button
- **Decoration:** two layouts, five frame colors, three filters, ten movable stickers, today's date and a short caption
- **Photo and video output:** a JPG photo and a silent video of about 15 seconds in which all four cuts move together
- **Private by design:** photos and videos are never sent to a server, and unfinished work expires five minutes after the last action

> Stack: HTML · CSS · JavaScript · GitHub Pages

## 목차

[English Summary](#english-summary) · [한눈에 보기](#한눈에-보기) · [시스템 구조](#시스템-구조) · [빠른 시작](#빠른-시작) · [주요 기능](#주요-기능) · [설치 방법](#설치-방법) · [실행 방법](#실행-방법) · [사용 예시](#사용-예시) · [프로젝트 구조](#프로젝트-구조)

## 한눈에 보기

| 구분 | 내용 |
|---|---|
| 문제 | 네 컷 사진을 찍고 꾸미는 일을 매장이나 앱 설치 없이, 사진을 서버로 보내지 않고 하고 싶다. |
| 해결 | 촬영, 꾸미기, 파일 만들기를 모두 브라우저 안에서 처리한다. 외부 라이브러리와 서버 프로그램을 쓰지 않는다. |
| 결과 | 네 컷 사진(JPG) 1개와, 카메라로 찍었을 때는 움직이는 네 컷 영상(약 15초) 1개를 받을 수 있다. |

## 시스템 구조

```mermaid
flowchart TD
    user([사용자]) --> page["index.html + style.css<br>화면 5개"]
    page --> app["app.js<br>작업 상태와 화면 이동"]
    app --> camera["camera.js<br>촬영, 녹화, 촬영음"]
    app --> output["output.js<br>네 컷 그리기, 사진과 영상 만들기"]
    app --> storage["storage.js<br>임시 보관과 삭제"]
    output -. "녹화 기능 함께 사용" .-> camera
    camera --> device[("기기의 카메라")]
    storage --> db[("브라우저의 IndexedDB")]
    output --> files["사진 JPG / 영상 MP4 또는 WebM"]
```

화면은 **시작 → 촬영 → 사진 고르기 → 꾸미기 → 받기** 순서로 이동합니다. 기존 사진을 쓰면 촬영 화면을 건너뜁니다.

## 빠른 시작

카메라가 없어도 기기에 있는 사진 4장으로 체험할 수 있습니다.

1. <https://jinho-kim-dev.github.io/four-cuts/> 를 엽니다.
2. **기존 사진 고르기**를 누르고 **사진 추가**로 사진 4장을 넣습니다.
3. **다음**을 눌러 꾸민 뒤 **저장하기 → 사진 받기**를 누릅니다.

기존 사진으로 만들면 영상은 나오지 않습니다.

## 주요 기능

**촬영**
- 컷마다 10초를 세며 6장을 찍습니다. 둥근 **찰칵** 버튼을 누르면 기다리지 않고 바로 찍습니다.
- 앞 카메라는 거울처럼 좌우를 뒤집습니다. 카메라가 2개 이상이면 바꿀 수 있습니다.
- 찍는 순간 촬영음이 나고 화면이 번쩍입니다.
- 촬영이 중간에 끊기거나 카메라를 쓸 수 없으면 이유를 안내합니다.

**꾸미기**
- 배치: 세로 4칸, 2 × 2칸
- 프레임 색: 벚꽃 분홍, 하늘, 민트, 라벤더, 크림 노랑, 흰색, 검정
- 필터: 원본, 흑백, 뽀샤시
- 스티커: 10종. 끌어서 옮기고, 크기를 0.5~3배로 바꾸고, 지울 수 있습니다.
- 날짜와 문구: 프레임 맨 아래에 오늘 날짜와 15자까지의 문구를 넣습니다.

**저장**
- 사진: JPG. 글자를 넣지 않으면 세로 4칸은 940 × 2780, 2 × 2칸은 1840 × 1410픽셀입니다.
- 영상: 고른 4컷의 녹화가 동시에 움직이는 약 15초 영상. 소리는 없고 긴 쪽이 1280픽셀입니다.
- PC에서는 다운로드하고, 공유 메뉴를 지원하는 휴대폰에서는 공유 메뉴를 엽니다.
- 카카오톡에서 링크를 누르면 휴대폰의 기본 브라우저로 넘어갑니다. 넘어가지 않으면 화면의 **기본 브라우저로 열기**를 누릅니다.

**개인정보**
- 사진과 영상을 서버로 보내지 않습니다.
- 하던 작업은 브라우저 안에 임시로 보관되어, 창을 닫아도 20분 안에는 이어서 할 수 있습니다.
- 마지막 조작 후 20분이 지나면 지웁니다. 창이 닫혀 있었다면 다음에 열 때 지웁니다.
- 남은 시간은 화면 오른쪽 위에 "초기화 시간 19:59"처럼 나오고, 누르면 설명이 나옵니다. 버튼을 누르거나 꾸미면 20분부터 다시 셉니다.
- 20분 안에는 같은 브라우저를 여는 다른 사람도 사진을 볼 수 있습니다. **처음부터 다시**를 누르면 바로 지워집니다.

## 설치 방법

빌드 과정과 설치할 패키지가 없습니다. 저장소만 내려받으면 됩니다.

```bash
git clone https://github.com/JinHo-KIM-Dev/four-cuts.git
cd four-cuts
```

## 실행 방법

브라우저는 `https://` 주소나 `localhost`에서만 카메라를 허용하므로, PC에서는 작은 웹 서버를 켜서 엽니다. 아래 명령에는 Python 3가 필요합니다. 프로그램 자체는 Python을 쓰지 않으며, 다른 웹 서버를 써도 됩니다.

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

브라우저에서 <http://localhost:8080> 을 엽니다. 끝낼 때는 터미널에서 `Ctrl+C`를 누릅니다.

`Address already in use`가 나오면 8080번을 이미 다른 프로그램이 쓰고 있는 것입니다. 이 서버를 이미 켜 두었다면 브라우저만 열고, 아니라면 다른 번호를 씁니다.

```bash
python3 -m http.server 8081 --bind 127.0.0.1
```

이때는 <http://localhost:8081> 을 엽니다.

**확인한 환경**

| 환경 | 상태 |
|---|---|
| PC 크롬 | 촬영부터 사진과 영상 받기까지 확인 |
| 아이폰 사파리 | 촬영부터 사진과 영상 받기까지 확인 |
| 안드로이드폰 | [TODO] 확인 필요 |

## 사용 예시

**카메라로 찍어 사진과 영상 받기**

1. **카메라로 찍기**를 누르고 카메라 사용을 허용합니다.
2. **촬영 시작**을 누릅니다. 10초를 기다리거나 **찰칵**을 눌러 6장을 찍습니다.
3. 네 컷에 넣을 순서대로 4장을 고르고 **다음**을 누릅니다.
4. 배치, 색, 필터, 스티커, 날짜와 문구를 정하고 **저장하기**를 누릅니다.
5. **사진 받기**를 누릅니다. 영상은 만드는 동안 화면을 켜 두었다가 **영상 받기**를 누릅니다.

받은 파일의 이름에는 만든 시각이 들어갑니다.

```text
four-cuts-20261227-134033.jpg
four-cuts-20261227-134048.mp4
```

MP4를 만들 수 없는 브라우저에서는 영상이 `.webm`으로 저장됩니다. 영상을 만들 수 없는 기기에서는 사진만 받을 수 있습니다.

**설정 바꾸기**

자주 바꾸는 값은 각 파일의 맨 위에 있습니다.

| 바꿀 것 | 위치 | 지금 값 |
|---|---|---|
| 컷마다 세는 시간(초) | `js/camera.js`의 `COUNT_SECONDS` | `10` |
| 촬영음 크기(0~1) | `js/camera.js`의 `SOUND_VOLUME` | `0.8` |
| 영상 길이(초) | `js/output.js`의 `VIDEO_SECONDS` | `15` |
| 임시 보관 시간 | `js/storage.js`의 `KEEP_TIME` | 20분 |

`css`나 `js` 파일을 고치면 `index.html`에 있는 `?v=숫자`를 모두 하나씩 올립니다. 올리지 않으면 브라우저가 예전 파일을 계속 쓸 수 있습니다.

## 프로젝트 구조

```text
four-cuts/
├── index.html        화면 5개의 뼈대와 버튼
├── style.css         색, 크기, 휴대폰 화면 맞춤
├── js/               동작을 맡는 코드
│   ├── app.js        작업 상태, 화면 이동, 버튼 동작, 안내문
│   ├── camera.js     카메라, 카운트다운, 사진 찍기, 녹화, 촬영음
│   ├── output.js     네 컷 그리기, 필터, 사진과 영상 만들기, 내려받기
│   └── storage.js    임시 보관, 불러오기, 20분 뒤 삭제
├── images/           README에 쓰는 그림
│   └── overview.png  대표 스크린샷
├── sound/            소리 파일
│   └── shutter.wav   촬영음
├── .gitignore        git에 올리지 않을 파일 목록
└── README.md         이 문서
```
