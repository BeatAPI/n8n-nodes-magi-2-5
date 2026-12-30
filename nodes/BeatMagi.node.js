/**
 * [INPUT]: 工作流参数、凭据与本地客户端。
 * [OUTPUT]: BeatMagi 单项执行节点。
 * [POS]: 把手动审批映射到单次提交。
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
const { generate } = require("../client.cjs");
class BeatMagi {
  description = {
    displayName: "MAGI-2.5 API",
    name: "beatMagi",
    group: ["transform"],
    version: 1,
    description: "Plan or explicitly submit one MAGI-2.5 video",
    defaults: { name: "MAGI-2.5 API" },
    inputs: ["main"],
    outputs: ["main"],
    credentials: [
      {
        name: "beatMagiApi",
        required: true,
        displayOptions: { show: { confirmBetaPaid: [true] } },
      },
    ],
    properties: [
      {
        displayName: "Prompt",
        name: "prompt",
        type: "string",
        typeOptions: { rows: 3 },
        default: "",
        required: true,
      },
      {
        displayName: "Duration (Seconds)",
        name: "duration",
        type: "number",
        typeOptions: { minValue: 4, maxValue: 30 },
        default: 5,
      },
      {
        displayName: "Aspect Ratio",
        name: "aspectRatio",
        type: "options",
        default: "16:9",
        options: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"].map((value) => ({
          name: value,
          value,
        })),
      },
      {
        displayName: "References",
        name: "references",
        type: "json",
        default: "{}",
        description:
          "Optional JSON object with reference_images (1–10), reference_videos (1–5) or reference_audios (1–5). Use public HTTPS links.",
      },
      {
        displayName: "Approve One Paid MAGI-2.5 Video",
        name: "confirmBetaPaid",
        type: "boolean",
        default: false,
        noDataExpression: true,
        description:
          "Whether to spend credits on a single input. Disable retries and turn this off before sharing.",
      },
      {
        displayName: "Unique Request ID",
        name: "betaRequestId",
        type: "string",
        default: "",
        required: true,
        noDataExpression: true,
        displayOptions: { show: { confirmBetaPaid: [true] } },
        description: "Use a fresh UUID per approved task",
      },
    ],
  };
  async execute() {
    const items = this.getInputData();
    if (items.length !== 1) throw new Error("Connect exactly one item");
    const confirmBetaPaid =
      this.getNodeParameter("confirmBetaPaid", 0, false) === true;
    let refs = this.getNodeParameter("references", 0, "{}") ?? "{}";
    if (typeof refs === "string") {
      try {
        refs = JSON.parse(refs);
      } catch {
        throw new Error("Invalid references JSON");
      }
    }
    if (
      !refs ||
      typeof refs !== "object" ||
      Array.isArray(refs) ||
      Object.keys(refs).some(
        (k) =>
          ![
            "reference_images",
            "reference_videos",
            "reference_audios",
          ].includes(k),
      )
    )
      throw new Error("Invalid reference fields");
    const input = {
      prompt: this.getNodeParameter("prompt", 0),
      duration: this.getNodeParameter("duration", 0, 5),
      aspect_ratio: this.getNodeParameter("aspectRatio", 0, "16:9"),
      ...refs,
    };
    let apiKey, requestId;
    if (confirmBetaPaid) {
      if (this.getNode().retryOnFail)
        throw new Error("Disable Retry On Fail for paid submission");
      requestId = this.getNodeParameter("betaRequestId", 0, "");
      apiKey = (await this.getCredentials("beatMagiApi")).apiKey;
    }
    const json = await generate(input, { apiKey, confirmBetaPaid, requestId });
    return [[{ json, pairedItem: { item: 0 } }]];
  }
}
module.exports = { BeatMagi };
