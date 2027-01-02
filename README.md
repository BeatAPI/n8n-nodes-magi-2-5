# MAGI-2.5 n8n Community Node

MAGI-2.5 is Sand.ai's 1080p synced-audio video generation model (released December 28, 2026) for 4–30 second clips, `@video1` remakes, and shot extensions.
The n8n community node adds a manual, single-item video workflow for the [MAGI-2.5 API](https://beatapi.io/magi-2-5-api), following the [MAGI-2.5 API documentation](https://beatapi.io/docs/api-reference/video-api/magi-2-5).

[MAGI-2.5 video examples and prompts](https://beatapi.io/magi-2-5-prompts) · [API pricing](https://beatapi.io/pricing) · [Video walkthrough](#video-walkthrough)

![MAGI-2.5 n8n Community Node](cover.png)

## MAGI-2.5 API specs

| Setting | Value |
| --- | --- |
| Model ID | `magi-2.5-beta` |
| Duration | 4–30 whole seconds (default 5) |
| Resolution | 1080p |
| Aspect ratios | 16:9 (default), 9:16, 1:1, 4:3, 3:4, 21:9 |
| Synced audio | Always on, included at no extra cost |
| Multimodal references | Up to 10 images, 5 videos and 5 audio clips at no extra cost |
| Pricing | $1.20 per clip for any supported duration (December 2026) |
| Failed-job refund | Automatic 100% refund for failed or moderation-blocked jobs |

The `magi-2.5-beta` model accepts 1–15,000 prompt characters. Setting `generate_audio: false` returns HTTP 400. Use the [MAGI-2 API](https://beatapi.io/magi-2-api) for silent clips or fixed start and end frames.

## Video walkthrough

[![MAGI-2.5 API Beta | $1.20 per 1080p Video with Sound, Pricing & Python Guide](https://i.ytimg.com/vi/uOxIEkwsLIw/maxresdefault.jpg)](https://www.youtube.com/watch?v=uOxIEkwsLIw)

Watch the 3m25s English walkthrough on YouTube: [MAGI-2.5 API Beta | $1.20 per 1080p Video with Sound, Pricing & Python Guide](https://www.youtube.com/watch?v=uOxIEkwsLIw)

- `00:00` MAGI-2.5 API Live Overview
- `00:35` MAGI-2.5 vs MAGI-2 (482B Open Weights)
- `01:20` Real Pricing & Multi-Model Routing Math
- `02:10` MAGI-2.5 Beta API Request & Limits
- `02:50` Quick Start & Migration Links

Russian version (3m24s): [MAGI-2.5 API Beta | 120 ₽/видео в 1080p со звуком, цены и пример на Python](https://www.youtube.com/watch?v=UN4KIm1tjnQ)

## Install and preview one item

1. In a trusted 0.2.1 checkout on Node.js 24, run `npm ci --ignore-scripts` and `npm pack --ignore-scripts`.
2. Enable community packages on self-hosted n8n. From the n8n user's `.n8n/nodes` directory, run `npm install --ignore-scripts /absolute/path/to/beatapi-n8n-nodes-magi-2-5-0.2.1.tgz`. Restart n8n and its workers.
3. Import [examples/workflow.json](examples/workflow.json). Keep the workflow inactive and **Approve One Paid MAGI-2.5 Video** off. Run **Manual → MAGI-2.5 Plan** with exactly one item. Expect `dryRun: true`, `request.model: "magi-2.5-beta"`, five seconds and 16:9 without a credential.

## References JSON

Use `{}` for text alone. For a remake, try “Keep the camera movement from @video1, match the lighting in @image1 and time the cut to @audio1.” Replace the sample URLs with public HTTPS files you have permission to use.

```json
{
  "reference_images": ["https://media.example.com/light.webp"],
  "reference_videos": ["https://media.example.com/motion.mp4"],
  "reference_audios": ["https://media.example.com/cue.wav"]
}
```

Reference numbers start at 1 within each array. Each video or audio file must last 2–30 seconds, with separate 30-second totals for video and audio. Offline planning cannot verify file access or runtime.

## Approve one paid execution

Review the preview and current [API pricing](https://beatapi.io/pricing). After explicit approval, disable **Retry On Fail**, turn on **Approve One Paid MAGI-2.5 Video** (`confirmBetaPaid`), select a **MAGI-2.5 API** credential and enter a fresh UUID in **Unique Request ID** (`betaRequestId`). Execute manually once. Clear the ID and approval before saving. Never schedule an approved workflow.

The n8n node waits for `task.urls` and has no cross-execution lock. Use SDK `poll` or MCP `resume_beta` with a known task ID instead of rerunning the workflow. Restrict access to execution history.

After HTTP 409, timeout or uncertain delivery, check task history. Never resubmit automatically. A local timeout does not cancel a remote task. Polling uses `GET /v1/tasks/{task_id}` with an eight-second default interval for pending jobs, at most 60 reads in ten minutes and a 20-second request limit.

Keep keys, prompts, IDs and media links private. Generated URLs last at least 72 hours. Save the MP4 to your own storage.

## Upgrade from 0.1.0 to 0.2.0

Deactivate the old workflow and start from the new example. The `beatMagi` type stays at v1. Replace downstream reads of `target` and `baseline` with `request` for previews and `task` for paid results. Discard old `confirmPaid` and `requestId` values.

## Companion MAGI-2.5 repositories

| Repository | Use |
| --- | --- |
| [magi-2-5-api](https://github.com/BeatAPI/magi-2-5-api) | Python and TypeScript SDK |
| [magi-2-5-mcp](https://github.com/BeatAPI/magi-2-5-mcp) | MCP tools over stdio |
| [n8n-nodes-magi-2-5](https://github.com/BeatAPI/n8n-nodes-magi-2-5) | Manual n8n workflow |
| [comfyui-magi-2-5](https://github.com/BeatAPI/comfyui-magi-2-5) | ComfyUI workflow node |
| [awesome-magi-2-5-prompts](https://github.com/BeatAPI/awesome-magi-2-5-prompts) | 1080p examples and bilingual prompts |
| [open-weight video API economics benchmark](https://github.com/BeatAPI/open-weight-video-api-economics-benchmark) | Self-hosting cost comparisons |
