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

/**
 * 換到下一頁。回傳 "timeout"：20 秒還沒換成，已經停下來，由呼叫的畫面說明。
 * 回傳 "returned"：換過去之後按上一頁，手機瀏覽器直接拿回這一頁，畫面恢復可以按就好。
 */
export async function leaveFor(url: string) {
  const outcome = new Promise<"timeout" | "returned">((resolve) => {
    const timer = setTimeout(() => finish("timeout"), DEADLINE_MS);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) finish("returned");
    };

    function finish(result: "timeout" | "returned") {
      clearTimeout(timer);
      window.removeEventListener("pageshow", onPageShow);
      resolve(result);
    }

    window.addEventListener("pageshow", onPageShow);
  });

  window.location.assign(url);
  const result = await outcome;
  if (result === "timeout") window.stop();
  return result;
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
