const { compare } = require("../client.cjs");
class BeatMagi {
  description = {
    displayName: "BeatAPI MAGI-2.5 Migration",
    name: "beatMagi",
    group: ["transform"],
    version: 1,
    description: "Compare MAGI-2.5 readiness with a MAGI-2 video baseline",
    defaults: { name: "BeatAPI MAGI-2.5 Migration" },
    inputs: ["main"],
    outputs: ["main"],
    credentials: [
      {
        name: "beatMagiApi",
        required: true,
        displayOptions: { show: { confirmPaid: [true] } },
      },
    ],
    properties: [
      {
        displayName: "Shared Brief",
        name: "prompt",
        type: "string",
        typeOptions: { rows: 3 },
        default: "",
        required: true,
      },
      {
        displayName: "Baseline Duration (Seconds)",
        name: "duration",
        type: "number",
        typeOptions: { minValue: 4, maxValue: 30 },
        default: 8,
      },
      {
        displayName: "Approve One Paid MAGI-2 Baseline",
        name: "confirmPaid",
        type: "boolean",
        default: false,
        noDataExpression: true,
        description:
          "Whether to spend credits on a single input. Disable retries and turn this off before sharing.",
      },
      {
        displayName: "Unique Request ID",
        name: "requestId",
        type: "string",
        default: "",
        required: true,
        noDataExpression: true,
        displayOptions: { show: { confirmPaid: [true] } },
        description: "Use a fresh UUID per approved task",
      },
    ],
  };
  async execute() {
    const items = this.getInputData();
    if (items.length !== 1) throw new Error("Connect exactly one item");
    const confirmPaid = this.getNodeParameter("confirmPaid", 0, false) === true;
    let apiKey, requestId;
    if (confirmPaid) {
      apiKey = (await this.getCredentials("beatMagiApi")).apiKey;
      requestId = this.getNodeParameter("requestId", 0, "");
    }
    const json = await compare(
      {
        prompt: this.getNodeParameter("prompt", 0),
        duration: this.getNodeParameter("duration", 0, 8),
      },
      { apiKey, confirmPaid, requestId },
    );
    return [[{ json, pairedItem: { item: 0 } }]];
  }
}
module.exports = { BeatMagi };
