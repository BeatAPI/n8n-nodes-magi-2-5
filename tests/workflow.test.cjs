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
    getNodeParameter: (k) => w.parameters[k],
  };
  assert.ok((await node.execute.call(ctx))[0][0].json.dryRun);
  await assert.rejects(
    node.execute.call({ ...ctx, getInputData: () => [{}, {}] }),
    /one item/,
  );
  const params = {
    ...w.parameters,
    confirmPaid: true,
    requestId: "test-request-id-123",
  };
  global.fetch = async () => ({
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
  });
  const result = await node.execute.call({
    ...ctx,
    getCredentials: async () => ({ apiKey: "offline-marker" }),
    getNodeParameter: (k) => params[k],
  });
  assert.equal(result[0][0].json.target.status, "coming_soon");
  assert.equal(result[0][0].json.baseline.task.status, "succeeded");
});
