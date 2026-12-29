"use strict";
const { setTimeout: sleep } = require("node:timers/promises");
const MODEL = "magi-2";
const validId = (x) =>
  typeof x === "string" && /^task_[A-Za-z0-9_-]{1,128}$/.test(x);
const fail = (msg) => {
  throw new Error(msg);
};
function report(baseline, dryRun, brief) {
  return {
    target: {
      name: "MAGI-2.5",
      status: "coming_soon",
      verifyBeforeMigration: [
        "model ID",
        "input schema",
        "price",
        "task lifecycle",
      ],
    },
    baseline: { model: MODEL, ...baseline },
    dryRun,
    ...(brief === undefined ? {} : { brief }),
  };
}
function plan(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Object.keys(input).some((k) => !["prompt", "duration"].includes(k))
  )
    fail("Expected prompt and optional duration only");
  const { prompt, duration = 8 } = input;
  if (
    typeof prompt !== "string" ||
    !prompt.trim() ||
    [...prompt].length > 15000 ||
    !prompt.isWellFormed()
  )
    fail("Enter 1 to 15000 valid characters");
  if (!Number.isInteger(duration) || duration < 4 || duration > 30)
    fail("Use 4 to 30 whole seconds");
  return report(
    {
      request: {
        model: MODEL,
        prompt,
        duration,
        resolution: "1080p",
        aspect_ratio: "16:9",
        generate_audio: true,
      },
    },
    true,
    prompt,
  );
}
function parseTask(body, expected) {
  const t = body?.data;
  if (
    !validId(t?.id) ||
    (expected && expected !== t.id) ||
    t.task_kind !== "video" ||
    t.capability_id !== MODEL ||
    (t.model !== undefined && t.model !== MODEL)
  )
    fail("Unexpected task identity");
  const { id, status } = t;
  if (status === "failed") fail("Task failed");
  if (status === "succeeded") {
    const url = t.output?.url;
    if (
      typeof url !== "string" ||
      !/^https:\/\/[^\s\\]+$/.test(url) ||
      !URL.canParse(url) ||
      new URL(url).username ||
      new URL(url).password
    )
      fail("Missing secure video URL");
    return { id, status, url };
  }
  if (!["queued", "processing"].includes(status))
    fail("Unexpected video status");
  const delay = t.poll_after_seconds ?? 8;
  if (!Number.isSafeInteger(delay) || delay < 1 || delay > 600)
    fail("Invalid polling interval");
  return { id, status, delay };
}
async function request(key, id, payload, nonce, timeout) {
  if (typeof key !== "string" || !/^\S+$/.test(key))
    fail("Set a BeatAPI credential");
  let res, body;
  try {
    res = await fetch(
      "https://api.beatapi.io/v1/" + (id ? "tasks/" + id : "videos/tasks"),
      {
        method: id ? "GET" : "POST",
        redirect: "error",
        signal: AbortSignal.timeout(timeout),
        headers: {
          Authorization: "Bearer " + key,
          ...(id
            ? {}
            : { "Content-Type": "application/json", "Idempotency-Key": nonce }),
        },
        body: id ? undefined : JSON.stringify(payload),
      },
    );
    if (res.status === (id ? 200 : 201)) body = await res.json();
  } catch {
    fail("Transport or response error. Check task history before retrying");
  }
  if (res.status !== (id ? 200 : 201))
    fail("BeatAPI HTTP " + res.status + ". Check task history before retrying");
  return parseTask(body, id);
}
async function compare(input, options = {}) {
  const draft = plan(input);
  if (options.confirmPaid !== true) return draft;
  const payload = draft.baseline.request;
  const { apiKey, requestId } = options;
  if (
    typeof requestId !== "string" ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(requestId)
  )
    fail("Provide a unique request ID (16 to 80 letters, digits, - or _)");
  const t = await request(apiKey, null, payload, requestId, 20000);
  const task =
    t.status === "succeeded" || options.wait === false
      ? t
      : await waitForTask(t.id, apiKey, t.delay);
  return report({ task }, false, draft.brief);
}
async function poll(id, apiKey, initialDelay = 0) {
  return report({ task: await waitForTask(id, apiKey, initialDelay) }, false);
}
async function waitForTask(id, apiKey, initialDelay) {
  if (!validId(id)) fail("Invalid task ID");
  if (!Number.isInteger(initialDelay) || initialDelay < 0 || initialDelay > 600)
    fail("Invalid delay");
  let delay = initialDelay;
  const deadline = performance.now() + 600000;
  try {
    for (let i = 0; i < 60; i++) {
      if (performance.now() + delay * 1000 >= deadline) break;
      if (delay) await sleep(delay * 1000);
      const timeout = Math.floor(Math.min(20000, deadline - performance.now()));
      if (timeout < 1) break;
      const t = await request(apiKey, id, null, null, timeout);
      if (t.status === "succeeded") return t;
      delay = t.delay;
    }
    fail("Polling limit reached");
  } catch (e) {
    throw new Error(id + " — " + e.message);
  }
}
module.exports = { MODEL, plan, compare, poll };
