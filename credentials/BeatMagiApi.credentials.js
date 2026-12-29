class BeatMagiApi {
  name = "beatMagiApi";
  displayName = "BeatAPI MAGI-2.5 migration baseline";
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
