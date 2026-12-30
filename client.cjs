/**
 * [INPUT]: Node.js 定时器与 HTTPS 请求。
 * [OUTPUT]: plan、generate 和 poll。
 * [POS]: 封装离线校验与单次提交，轮询只读任务。
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
"use strict";
const { setTimeout: sleep } = require("node:timers/promises");
const MODEL = "magi-2.5-beta";
const validId = (x) =>
  typeof x === "string" && /^task_[A-Za-z0-9_-]{1,128}$/.test(x);
const fail = (msg) => {
  throw new Error(msg);
};
const ratios = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const caps = { reference_images: 10, reference_videos: 5, reference_audios: 5 };
function httpsUrl(x) {
  if (
    typeof x !== "string" ||
    !x.isWellFormed() ||
    !/^https:\/\/[^\s\\/?#@]+(?:[/?#][^\s\\]*)?$/u.test(x) ||
    /[\x00-\x1f\x7f]/.test(x)
  )
    return false;
  try {
    const u = new URL(x);
    return !!u.hostname && !u.username && !u.password && u.port !== "0";
  } catch {
    return false;
  }
}
function plan(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some(
      (k) =>
        ![
          "prompt",
          "duration",
          "aspect_ratio",
          "resolution",
          "generate_audio",
          ...Object.keys(caps),
        ].includes(k),
    )
  )
    fail("Unsupported MAGI-2.5 parameters");
  const {
    prompt,
    duration = 5,
    aspect_ratio = "16:9",
    resolution = "1080p",
    generate_audio = true,
  } = input;
  if (
    typeof prompt !== "string" ||
    !prompt.trim() ||
    [...prompt].length > 15000 ||
    !prompt.isWellFormed()
  )
    fail("Enter 1 to 15000 valid characters");
  if (!Number.isInteger(duration) || duration < 4 || duration > 30)
    fail("Use 4 to 30 whole seconds");
  if (
    !ratios.includes(aspect_ratio) ||
    resolution !== "1080p" ||
    generate_audio !== true
  )
    fail("Invalid MAGI-2.5 video settings");
  const request = {
    model: MODEL,
    prompt,
    duration,
    aspect_ratio,
    resolution,
    generate_audio,
  };
  for (const [field, max] of Object.entries(caps)) {
    if (!Object.hasOwn(input, field)) continue;
    const items = input[field];
    if (
      !Array.isArray(items) ||
      !items.length ||
      items.length > max ||
      ![...items].every(httpsUrl)
    )
      fail("Invalid " + field);
    request[field] = [...items];
  }
  return { dryRun: true, request };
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
    const media = t.output?.media;
    const urls =
      media === undefined
        ? [t.output?.url]
        : Array.isArray(media)
          ? media.filter((x) => x?.type === "video").map((x) => x.url)
          : [];
    if (!urls.length || !urls.every(httpsUrl)) fail("Missing secure video URL");
    return { id, status, url: urls[0], urls };
  }
  if (!["queued", "processing"].includes(status))
    fail("Unexpected video status");
  const delay = Object.hasOwn(t, "poll_after_seconds")
    ? t.poll_after_seconds
    : 8;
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
async function generate(input, options = {}) {
  const draft = plan(input);
  if (options.confirmBetaPaid !== true) return draft;
  const payload = draft.request;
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
  return { dryRun: false, task };
}
async function poll(id, apiKey, initialDelay = 0) {
  return { dryRun: false, task: await waitForTask(id, apiKey, initialDelay) };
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
    throw new Error(id + ": " + e.message);
  }
}
module.exports = { MODEL, plan, generate, poll };
