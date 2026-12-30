# n8n-nodes-magi-2-5 - MAGI-2.5 API 集成
Node.js 22.14+ + n8n

nodes/ - 单项执行与付款审批
credentials/ - 宿主密钥字段
examples/ - 默认关闭付款的工作流
client.cjs - 视频请求校验、提交与只读查询
package.json - 包元数据与离线检查命令
tests/ - 离线契约测试
README.md - 安装、预览和付费操作边界
.github/workflows/ - 提交与拉取请求的离线验证

默认只预览。付费提交需要明确审批与新许可。
超时或冲突时先查历史，不自动重提。
[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
