const test = require("node:test"),
  assert = require("node:assert/strict");
const timers = require("node:timers/promises"),
  delays = [];
timers.setTimeout = async (ms) => delays.push(ms);
const { plan, compare, poll, MODEL } = require("../client.cjs");
const input = { prompt: "boat" },
  opt = {
    apiKey: "offline-marker",
    requestId: "offline-test-request-123",
    confirmPaid: true,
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
  for (const confirmPaid of [false, null, 1, "true"])
    assert.ok((await compare(input, { ...opt, confirmPaid })).dryRun);
  for (const x of [
    { prompt: " " },
    { ...input, duration: 31 },
    { ...input, duration: 3 },
    { ...input, duration: 4.5 },
    { ...input, model: "other" },
  ])
    assert.throws(() => plan(x));
  for (const x of [{ apiKey: "" }, { requestId: "tiny" }])
    await assert.rejects(compare(input, { ...opt, ...x }));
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
  assert.equal(
    (await compare(input, opt)).baseline.task.url,
    done.data.output.url,
  );
  assert.deepEqual(delays, [3000, 8000]);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].headers["Idempotency-Key"], opt.requestId);
  assert.equal(calls[0].url, "https://api.beatapi.io/v1/videos/tasks");
  assert.equal(calls[0].redirect, "error");
  assert.deepEqual(JSON.parse(calls[0].body), plan(input).baseline.request);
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
      compare(input, opt),
      (e) =>
        e.message.includes(String(status)) && !e.message.includes(opt.apiKey),
    );
    assert.equal(count, 1);
  }
  global.fetch = async () => {
    throw Error(opt.apiKey);
  };
  await assert.rejects(compare(input, opt), /Transport/);
});
test("migration target stays blocked in preview, creation and resumption", async () => {
  mock(() => done);
  const draft = plan(input);
  assert.equal(draft.brief, input.prompt);
  assert.equal(draft.baseline.request.prompt, input.prompt);
  assert.equal(calls.length, 0);
  const paid = await compare(input, opt);
  const resumed = await poll("task_demo", opt.apiKey);
  for (const result of [draft, paid, resumed]) {
    assert.deepEqual(Object.keys(result.target).sort(), [
      "name",
      "status",
      "verifyBeforeMigration",
    ]);
    assert.equal(result.target.name, "MAGI-2.5");
    assert.equal(result.target.status, "coming_soon");
    assert.equal(result.baseline.model, MODEL);
  }
  assert.deepEqual(
    calls.map((x) => x.method),
    ["POST", "GET"],
  );
  assert.equal(JSON.parse(calls[0].body).model, MODEL);
  assert.equal(JSON.parse(calls[0].body).target, undefined);
});
