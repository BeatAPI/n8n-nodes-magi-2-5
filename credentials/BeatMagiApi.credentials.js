/**
 * [INPUT]: n8n 凭据存储。
 * [OUTPUT]: BeatMagiApi 密钥字段。
 * [POS]: 隔离工作流和密钥。
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
class BeatMagiApi {
  name = "beatMagiApi";
  displayName = "MAGI-2.5 API";
  properties = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
    },
  ];
}
module.exports = { BeatMagiApi };
