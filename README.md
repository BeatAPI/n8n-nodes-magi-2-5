# MAGI-2.5 Beta | n8n community node

[BeatAPI overview](https://beatapi.io/magi-2-5-api) · **[Beta API docs](https://beatapi.io/docs/api-reference/video-api/magi-2-5-beta)** | Earlier coverage · [GitBook](https://beatapi.gitbook.io/beatapi/model-guides/magi-2-5-api-guide) · [Spotify EP18](https://open.spotify.com/episode/4Ocvc2pnZ9D3D5NZxC58st) · [Zenodo preprint](https://zenodo.org/records/25748790)

Run **Manual → Beta Plan** to inspect one video request without a key. The 0.2.0 example starts inactive with payment approval off.

![MAGI-2.5 API for n8n](cover.png)

## Preview one item

Registry publication is pending. Use a trusted local archive built from the matching 0.2.0 checkout.

1. Use self-hosted n8n with community packages enabled and Node.js 24. From the n8n user’s `.n8n/nodes` directory, install the verified local archive with `npm install --ignore-scripts /absolute/path/to/beatapi-n8n-nodes-magi-2-5-0.2.0.tgz`. Restart n8n and its workers with the same version.
2. Import `examples/workflow.json` from the matching checkout. Keep **Approve One Paid MAGI-2.5 Beta Video** off. Execute manually with exactly one input item. The **BeatAPI MAGI-2.5 Beta** node returns `dryRun: true` and `request.model` equal to `magi-2.5-beta`. The example requests five seconds at 16:9.
3. Choose 4–30 whole seconds and an aspect ratio. Leave **References** at `{}` for text alone. Optional JSON keys `reference_images`, `reference_videos` and `reference_audios` take arrays of public HTTPS links, up to 10 images, 5 videos and 5 audio clips. Planning checks the request locally. Verify media access, duration and permissions separately.

## Migrate from 0.1.0

Deactivate the old workflow and clear saved approvals and IDs before upgrading. The node still uses `beatMagi` v1, but its output fields have changed. Start from the new example and copy only reviewed shot settings. Replace downstream reads of `target` and `baseline` with `request` for previews and `task` for paid results. Old `confirmPaid` and `requestId` fields cannot authorize Beta. Recheck the preview before approving anything.

## Approve one paid video

Check the [current price](https://api.beatapi.io/v1/pricing) and obtain explicit approval for one specific request. Keep the workflow inactive and disable **Retry On Fail**. Turn on **Approve One Paid MAGI-2.5 Beta Video** (`confirmBetaPaid`), select the **BeatAPI MAGI-2.5 Beta** credential and enter a fresh UUID in **Unique Request ID** (`betaRequestId`). Execute manually once. Clear the ID and turn off approval before saving or sharing. Never schedule an approved workflow.

The node waits for the task and returns `task.urls` on success. There is no cross-execution lock or separate resume action. With a known Beta task ID, use SDK `poll` or MCP `resume_beta` with your key. If the ID is unknown, check task history first. Never rerun the node to check a task. Restrict execution history because it can contain prompts and links.

If a submission is interrupted or times out, check task history before taking any further action. Never resubmit automatically. Polling stops after 60 reads or ten minutes, with a 20-second limit per request. A local timeout does not cancel a remote job. Keep keys, prompts, IDs and output links private. No paid generation was tested for this guide.

[Self-hosting cost study · replication files (v2026.12.1)](https://github.com/BeatAPI/open-weight-video-api-economics-benchmark/releases/tag/v2026.12.1) · [BeatAPI gallery](https://beatapi.io/magi-2-5-prompts)
