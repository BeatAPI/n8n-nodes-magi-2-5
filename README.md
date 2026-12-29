# MAGI-2.5 API preview | n8n community node

[MAGI-2.5 API](https://beatapi.io/magi-2-5-api) is coming soon on BeatAPI. Inspect migration blockers in a manual workflow before connecting credentials. The default comparison runs locally. Only the MAGI-2 side of the MAGI-2.5 vs MAGI-2 migration report can submit a paid task.

![MAGI-2.5 migration checklist for n8n community node](cover.png)

## Import the migration workflow

1. Use self-hosted n8n with community packages enabled and Node.js 24. In this source checkout, run `npm pack --ignore-scripts`.
2. In the n8n user's `.n8n/nodes` directory, install the archive with `npm install --ignore-scripts /absolute/path/to/beatapi-n8n-nodes-magi-2-5-0.1.0.tgz`. Restart n8n and workers with the same package installed.
3. Import `examples/workflow.json`. Run **Manual → Migration** with approval off. Inspect `target` and `baseline` in the same output item. The node accepts one input item and needs no credential for this step.
4. To add a paid reference to this report, keep the workflow inactive, disable retries and enable **Approve One Paid MAGI-2 Baseline**. Select the migration credential and enter a fresh UUID under **Unique Request ID**. Execute once. Clear the ID and turn off approval before saving. Never schedule a workflow with approval enabled.

The execution log can contain prompts and private URLs. Restrict access or disable history.

## Read the migration report

Use the same shot brief to decide what you can carry forward. For a paper boat passing under an arch, record whether it stays in frame and whether the rain sound matches the scene. Keep those observations with your brief for a future comparison. No MAGI-2.5 output has been measured here.

| Check on 2026-12-29 | MAGI-2.5 target | MAGI-2 baseline |
| --- | --- | --- |
| Availability on BeatAPI | Coming soon | Available for the comparison |
| Request | Wait for a published model ID and input schema | This planner uses text, 4–30 whole seconds, 16:9, 1080p and synchronized audio |
| Price | Unpublished | $0.64 for eight seconds at the listed rate |
| Result | No submission, task or video | Optional paid task with a private URL on success |

The offline report puts release status and the checks still needed in `target`. Only `baseline.request` contains a request body. For a paid comparison, `baseline.task` contains the task state instead. Never assume the target will accept the same fields. Recheck the official contract and pricing before using either side.

## Avoid duplicate charges

A paid comparison submits one baseline request. Use a fresh UUID for each separately approved job. Within 24 hours, the same idempotency key and byte-identical request can replay a successful response. On an interrupted submission or HTTP 409, check task history before doing anything else. On HTTP 401 check the credential, on 402 check the balance, and on 429 wait before checking again.

Polling follows the server delay, with an eight-second fallback, up to 60 reads or ten minutes. Each request has a 20-second limit. Failure or an unexpected response stops the client. A local timeout does not cancel a submitted job. Protect the brief, task ID, key and output URL. The client never downloads the video.
