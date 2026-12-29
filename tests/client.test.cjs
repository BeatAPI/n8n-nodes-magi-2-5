const test = require("node:test"),
  assert = require("node:assert/strict");
const timers = require("node:timers/promises"),
  delays = [];
timers.setTimeout = async (ms) => delays.push(ms);
const { plan, generate, poll, MODEL } = require("../client.cjs");
const input = { prompt: "boat" },
  opt = {
    apiKey: "offline-marker",
    requestId: "offline-test-request-123",
    confirmBetaPaid: true,
  };
const task = (status, extra = {}) => ({
  data: {
    id: "task_demo",
    task_kind: "video",
    capability_id: MODEL,
    status,
    ...extra,
  },
});
const done = task("succeeded", {
  output: { url: "https://media.beatapi.io/demo.mp4" },
});
let calls = [];
function mock(fn) {
  calls = [];
  global.fetch = async (url, obj) => {
    calls.push({ url, ...obj });
    return {
      status: obj.method === "POST" ? 201 : 200,
      json: async () => fn(calls.length),
    };
  };
}
test("no accidental charges or extra fields", async () => {
  mock(() => done);
  for (const confirmBetaPaid of [false, null, 1, "true"])
    assert.ok((await generate(input, { ...opt, confirmBetaPaid })).dryRun);
  for (const x of [
    { prompt: " " },
    { ...input, duration: 31 },
    { ...input, duration: 3 },
    { ...input, duration: 4.5 },
    { ...input, model: "other" },
  ])
    assert.throws(() => plan(x));
  for (const x of [{ apiKey: "" }, { requestId: "tiny" }])
    await assert.rejects(generate(input, { ...opt, ...x }));
  await assert.rejects(poll("task_../bad", opt.apiKey));
  assert.equal(calls.length, 0);
});
test("one creation and bounded GETs following server delay", async () => {
  mock((i) =>
    i === 1
      ? task("queued", { poll_after_seconds: 3 })
      : i === 2
        ? task("processing")
        : done,
  );
  assert.equal((await generate(input, opt)).task.url, done.data.output.url);
  assert.deepEqual(delays, [3000, 8000]);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].headers["Idempotency-Key"], opt.requestId);
  assert.equal(calls[0].url, "https://api.beatapi.io/v1/videos/tasks");
  assert.equal(calls[0].redirect, "error");
  assert.deepEqual(JSON.parse(calls[0].body), plan(input).request);
  assert.equal(calls[1].url, "https://api.beatapi.io/v1/tasks/task_demo");
  assert.equal(calls[2].method, "GET");
});
test("terminal failures, mismatches, unsafe URLs and timeouts stop", async () => {
  for (const t of [
    null,
    {},
    task("failed", { error_message: opt.apiKey }),
    task("editing"),
    task("succeeded"),
    task("succeeded", { output: { url: "http://bad" } }),
    task("queued", { id: "task_other" }),
    task("queued", { poll_after_seconds: -1 }),
    task("queued", { capability_id: "other" }),
  ]) {
    mock(() => t);
    await assert.rejects(
      poll("task_demo", opt.apiKey),
      (e) => !e.message.includes(opt.apiKey),
    );
    assert.equal(calls.length, 1);
  }
  mock(() => task("processing"));
  await assert.rejects(poll("task_demo", opt.apiKey), /limit/);
  assert.equal(calls.length, 60);
});
test("no POST retry and no raw errors", async () => {
  for (const status of [302, 401, 402, 409, 429, 503]) {
    let count = 0;
    global.fetch = async () => {
      count++;
      return {
        status,
        json: () => {
          throw Error(opt.apiKey);
        },
      };
    };
    await assert.rejects(
      generate(input, opt),
      (e) =>
        e.message.includes(String(status)) && !e.message.includes(opt.apiKey),
    );
    assert.equal(count, 1);
  }
  global.fetch = async () => {
    throw Error(opt.apiKey);
  };
  await assert.rejects(generate(input, opt), /Transport/);
});

test("Beta contract, legacy flags never dispatch, references are copied", async () => {
  mock(() => done);
  assert.equal(MODEL, "magi-2.5-beta");
  assert.deepEqual(plan(input).request, {
    model: MODEL,
    prompt: "boat",
    duration: 5,
    aspect_ratio: "16:9",
    generate_audio: true,
    resolution: "1080p",
  });
  assert.equal(require("../client.cjs").compare, undefined);
  assert.ok(
    (
      await generate(input, {
        ...opt,
        confirmBetaPaid: undefined,
        confirmPaid: true,
      })
    ).dryRun,
  );
  const media = {};
  for (const [k, v] of Object.entries({
    reference_images: 10,
    reference_videos: 5,
    reference_audios: 5,
  })) {
    media[k] = Array(v).fill("https://media.example.org/path?q=1");
    for (const value of [
      null,
      [],
      new Array(2),
      [...media[k], media[k][0]],
      ["https://user:pw@host.test"],
      ["http://host.test"],
      ["https:///bad"],
    ])
      assert.throws(() => plan({ ...input, [k]: value }));
  }
  for (const x of [
    { seed: 0 },
    { images: [] },
    { first_frame: "x" },
    { last_frame: "x" },
    { resolution: "720p" },
    { aspect_ratio: "2:1" },
    { generate_audio: false },
    { model: "magi-2" },
    { prompt: "🌸".repeat(15001) },
  ])
    await assert.rejects(generate({ ...input, ...x }, opt));
  assert.equal(calls.length, 0);
  const req = {
    prompt: "🌸".repeat(15000),
    duration: 30,
    aspect_ratio: "21:9",
    ...media,
  };
  await generate(req, opt);
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(calls[0].body), {
    ...req,
    model: "magi-2.5-beta",
    resolution: "1080p",
    generate_audio: true,
  });
  mock(() =>
    task("succeeded", {
      output: {
        media: [
          { type: "video", url: "https://example.org/1" },
          { type: "video", url: "https://example.org/2" },
        ],
      },
    }),
  );
  assert.equal((await poll("task_demo", opt.apiKey)).task.urls.length, 2);
  mock(() =>
    task("succeeded", { capability_id: "magi-2", output: done.data.output }),
  );
  await assert.rejects(poll("task_demo", opt.apiKey));
});

test("only a missing poll interval defaults to eight seconds", async () => {
  const submit = () => generate(input, { ...opt, wait: false });
  mock(() => task("queued"));
  assert.equal((await submit()).task.delay, 8);
  for (const value of [1, 8, 600]) {
    mock(() => task("processing", { poll_after_seconds: value }));
    assert.equal((await submit()).task.delay, value);
  }
  for (const value of [null, 0, -1, 1.5, 601, false, "8"]) {
    mock(() => task("queued", { poll_after_seconds: value }));
    await assert.rejects(generate(input, opt), /Invalid polling interval/);
    assert.deepEqual(calls.map((c) => c.method), ["POST"]);
  }
});
