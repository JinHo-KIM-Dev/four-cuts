// 보관함 직원: 하던 작업을 브라우저 안의 서랍(IndexedDB)에 넣어 두었다가 다시 꺼낸다.
// 서랍은 이 기기의 이 브라우저 안에만 있다. 인터넷으로 나가지 않는다.
//
// 서랍에는 작업을 하나만 넣고, 세 가지로 나눠 둔다.
//   id       작업 번호. 창을 여러 개 열었을 때 누구의 작업인지 구별한다.
//   files    큰 자료: 사진과 녹화 영상 (약 20MB)
//   settings 작은 자료: 고른 순서, 배치, 색, 필터, 스티커, 보던 화면

// 서랍을 연다. IndexedDB는 끝나면 신호(onsuccess, onerror)를 보내는 옛 방식이라, await로 기다릴 수 있게 감싼다.
function openDrawer() {
  return new Promise((done, fail) => {
    const request = indexedDB.open("four-cuts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drawer"); // 처음 열 때 한 번만 서랍 칸을 만든다.
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
}

// 서랍을 열고, job이 시킨 일을 한 묶음으로 처리한 뒤 닫는다.
// 한 묶음은 모두 되거나 모두 안 되거나 둘 중 하나다. 그래서 사진만 바뀌고 꾸미기는 예전 것인 상태가 생기지 않는다.
async function useDrawer(job) {
  const drawer = await openDrawer();
  try {
    await new Promise((done, fail) => {
      const bundle = drawer.transaction("drawer", "readwrite");
      bundle.oncomplete = done;
      bundle.onabort = () => fail(bundle.error); // 공간이 부족하면 여기로 온다.
      job(bundle.objectStore("drawer"));
    });
  } finally {
    drawer.close();
  }
}

async function saveWork(work) {
  const { photos, clips, ...settings } = work; // 큰 자료와 나머지로 나눈다.
  await useDrawer((box) => {
    box.get("id").onsuccess = (event) => {
      // 서랍에 다른 작업이 들어 있으면 사진까지 모두 바꾼다. 같은 작업이면 큰 자료는 다시 넣지 않는다.
      if (event.target.result !== settings.id) {
        box.put(settings.id, "id");
        box.put({ photos, clips }, "files");
      }
      box.put(settings, "settings");
    };
  });
}

// 서랍에 있는 작업을 꺼낸다. 비어 있으면 null을 돌려준다.
async function loadWork() {
  let files;
  let settings;
  await useDrawer((box) => {
    box.get("files").onsuccess = (event) => { files = event.target.result; };
    box.get("settings").onsuccess = (event) => { settings = event.target.result; };
  });
  if (files === undefined || settings === undefined) return null;
  return { ...settings, ...files };
}

// 이 번호의 작업을 지운다. 그사이 다른 창이 자기 작업을 넣었다면 그것은 지우지 않는다.
async function clearWork(id) {
  await useDrawer((box) => {
    box.get("id").onsuccess = (event) => {
      if (event.target.result === id) box.clear();
    };
  });
}
