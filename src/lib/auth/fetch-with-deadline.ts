const DEADLINE_MS = 20_000;

/**
 * 最多等 20 秒，時間到就取消，之後才到的回應不會再有作用。
 * 同一個動作要分好幾次送時共用一個 signal，全部加起來算 20 秒。
 */
export async function withDeadline<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  // 不用 AbortSignal.timeout：較舊的手機瀏覽器沒有。
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEADLINE_MS);

  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** 換到下一頁，換成了就不會回來。等 20 秒還沒換成就停下來，留在原頁由呼叫的畫面說明。 */
export async function leaveFor(url: string) {
  window.location.assign(url);
  await new Promise((resolve) => setTimeout(resolve, DEADLINE_MS));
  window.stop();
}

/** 送出 JSON。連不上或等太久回 null，由呼叫的畫面說明。 */
export async function postJson(path: string, body: unknown) {
  try {
    return await withDeadline(async (signal) => {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
      return { status: response.status, error: readErrorCode(await response.text()) };
    });
  } catch {
    return null;
  }
}

function readErrorCode(text: string) {
  try {
    return (JSON.parse(text) as { error?: string } | null)?.error;
  } catch {
    return undefined;
  }
}
