// 보관함 직원: 하던 작업을 브라우저 안의 서랍(IndexedDB)에 넣어 두었다가 다시 꺼낸다.
// 서랍은 이 기기의 이 브라우저 안에만 있다. 인터넷으로 나가지 않는다.
//
// 서랍에는 작업을 하나만 넣고, 세 가지로 나눠 둔다.
//   id       작업 번호. 창을 여러 개 열었을 때 누구의 작업인지 구별한다.
//   files    큰 자료: 사진과 녹화 영상 (약 20MB)
//   settings 작은 자료: 고른 순서, 배치, 색, 필터, 스티커, 보던 화면, 마지막 조작 시각

const KEEP_TIME = 20 * 60 * 1000; // 마지막 조작 후 보관하는 시간: 20분 (1000이 1초)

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

// 이 시각 뒤로 20분이 지났는지. 시각이 적혀 있지 않은 예전 보관본도 오래된 것으로 보고 지우려고 "안 지났다"를 뒤집어 묻는다.
function isExpired(touchedAt) {
  return !(Date.now() - touchedAt < KEEP_TIME);
}

// 서랍에 있는 작업이 20분이 지났으면 지운다.
// 내 화면이 아니라 서랍에 적힌 시각을 본다. 다른 창에서 아직 쓰고 있는 작업을 지우지 않기 위해서다.
async function clearExpired() {
  await useDrawer((box) => {
    box.get("settings").onsuccess = (event) => {
      const settings = event.target.result;
      if (settings !== undefined && isExpired(settings.touchedAt)) box.clear();
    };
  });
}

// 서랍에 있는 작업을 꺼낸다. 비어 있거나 20분이 지났으면 null을 돌려준다.
async function loadWork() {
  await clearExpired(); // 꺼내기 전에 먼저 지우므로, 오래된 사진은 화면에 한순간도 나오지 않는다.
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
