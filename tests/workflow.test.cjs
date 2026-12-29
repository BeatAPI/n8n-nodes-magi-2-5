const assert = require("node:assert/strict"),
  test = require("node:test");
const { BeatMagi } = require("../nodes/BeatMagi.node.js");
const template = require("../examples/workflow.json"),
  node = new BeatMagi();
test("workflow uses correct package ID, no credentials until paid, one item", async () => {
  const w = template.nodes[1];
  assert.equal(
    w.type,
    require("../package.json").name + "." + node.description.name,
  );
  const ctx = {
    getInputData: () => [{}],
    getNode: () => ({ retryOnFail: false }),
    getNodeParameter: (k) => w.parameters[k],
  };
  assert.ok((await node.execute.call(ctx))[0][0].json.dryRun);
  await assert.rejects(
    node.execute.call({ ...ctx, getInputData: () => [{}, {}] }),
    /one item/,
  );
  const params = {
    ...w.parameters,
    confirmBetaPaid: true,
    betaRequestId: "test-request-id-123",
  };
  const legacy = {
    prompt: "old",
    confirmPaid: true,
    requestId: "old-request-id-1234",
  };
  assert.ok(
    (
      await node.execute.call({ ...ctx, getNodeParameter: (k) => legacy[k] })
    )[0][0].json.dryRun,
  );
  await assert.rejects(
    node.execute.call({
      ...ctx,
      getNode: () => ({ retryOnFail: true }),
      getNodeParameter: (k) => params[k],
    }),
    /Disable Retry/,
  );
  for (const references of [
    '{"model":"magi-2"}',
    '{"images":[]}',
    "bad",
    "null",
  ]) {
    await assert.rejects(
      node.execute.call({
        ...ctx,
        getNodeParameter: (k) => ({ ...params, references })[k],
      }),
      /reference/i,
    );
  }
  params.references = JSON.stringify({
    reference_images: ["https://example.org/boat"],
  });
  let body;
  global.fetch = async (_, opts) => (
    (body = JSON.parse(opts.body)),
    {
      status: 201,
      json: async () => ({
        data: {
          task_kind: "video",
          capability_id: require("../client.cjs").MODEL,
          id: "task_demo",
          status: "succeeded",
          output: { url: "https://media.beatapi.io/demo.mp4" },
        },
      }),
    }
  );
  const result = await node.execute.call({
    ...ctx,
    getCredentials: async () => ({ apiKey: "offline-marker" }),
    getNodeParameter: (k) => params[k],
  });
  assert.equal(body.model, "magi-2.5-beta");
  assert.deepEqual(body.reference_images, ["https://example.org/boat"]);
  assert.equal(result[0][0].json.dryRun, false);
  assert.equal(result[0][0].json.task.status, "succeeded");
});
