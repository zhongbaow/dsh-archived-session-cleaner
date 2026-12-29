# 归档会话清理插件功能说明

[English](FUNCTIONS.en.md) | [返回中文 README](../README.zh.md)

## 1. 插件解决什么问题

DeepSeek Harness（DSH）原生提供“归档”能力。归档会把对话从侧栏的常规会话列表中隐藏，但磁盘上的会话日志和会话文件夹仍然保留，后续也没有直接永久删除会话的原生入口。

本插件在 DSH Web 客户端左侧栏增加一个全局入口 **归档清理**。用户先按原生方式归档对话，再到清理面板核对并确认删除。插件会真正删除该对话的会话文件夹及其中全部文件，而不是只删除会话列表中的一条记录或修改归档标记。

## 2. 功能清单

### 2.1 左侧栏全局入口

- 在 `sidebar.panellist` 注册一个带垃圾桶图标的 **归档清理** 入口，`order: 35`。
- 选中后打开由 `main` 插槽承载的独立管理面板，不依赖当前是否选中了某个对话。
- 同时提供中英文界面文案。

### 2.2 已归档对话列表

- 只列出同时满足以下条件的对话：
  - 会话 ID 存在于 `workspaceRegistry.archivedSessionIds`；
  - `sessionPersistence` 中仍能查到该会话；
  - 会话日志位于可验证的 JSONL 会话专属文件夹中。
- 每条记录展示：
  - 对话标题；无标题时显示“未命名对话”；
  - 所属工作区；
  - 最近更新时间；
  - 文件数量与文件夹占用大小；
  - 完整会话文件夹路径。
- 支持手动 **刷新**。
- 无法读取或未通过路径安全校验的归档项会单独出现在“无法检查的归档项”警告中，不会静默伪装成“暂无已归档对话”。

### 2.3 永久删除与二次确认

- 每条归档记录提供红色的 **永久删除** 操作。
- 点击后弹出确认对话框，展示：
  - 对话标题；
  - 所属工作区；
  - 将被删除的完整会话文件夹路径；
  - 明确说明操作不可撤销、不进入 DSH 或系统回收站。
- 取消按钮默认获得焦点；`Esc` 可关闭；`Tab` 限制在对话框内。
- 删除进行中禁用按钮，显示“正在删除…”和不确定进度条，并将焦点固定在对话框容器。
- 删除成功或失败后，将焦点移到页面通知区域，便于键盘和读屏用户获知结果。

### 2.4 删除反馈

- 成功：绿色提示，说明已永久删除的对话标题及其会话文件夹，并提示如果原生侧栏仍缓存该行，应重新打开 DSH。
- 失败：红色提示，显示本地化错误说明和错误码，并自动刷新列表以反映磁盘真实状态。
- 部分成功：若文件夹已删除但归档记录收尾清理失败，显示黄色警告而不是绿色成功。
- 读取失败或存在被跳过的归档项：显示错误/警告状态，并提供 **重试**。

## 3. 用户操作流程

```text
原生侧栏归档对话
        │
        ▼
点击左侧栏「归档清理」
        │
        ▼
核对已归档对话、路径、大小
        │
        ▼
点击「永久删除」→ 二次确认
        │
        ▼
Host 校验并递归删除会话文件夹
        │
        ▼
确认文件夹不存在并清除归档 ID
        │
        ▼
页面移除该记录 → 成功提示 → 空状态或剩余列表
```

## 4. 删除时实际发生什么

删除逻辑位于 Host 端 [`index.js`](../index.js)，并不在浏览器里模拟。

1. **请求准入**
   - 路由由 DSH WebServer 以默认 `required` 策略注册，必须携带已认证 Peer。
   - 进一步要求 `peer.principal.kind === 'owner'`。
   - 拒绝跨站 `Sec-Fetch-Site` 和非同源 `Origin`。
   - 删除接口只接受 `POST`，且 `Content-Type` 必须是 `application/json`。
   - 请求体上限 8 KiB。
2. **归档状态校验**
   - 会话 ID 必须符合安全字符集。
   - ID 必须在 `workspaceRegistry.archivedSessionIds` 中；未归档会话直接拒绝，不触碰磁盘。
3. **定位并校验会话文件夹**
   - `sessionPersistence.stat(sessionId)` 必须能查到记录，且 `location.kind === 'jsonl'`。
   - 日志文件名必须匹配 `session.v<数字>.jsonl` 或对应 `.zstd`。
   - 取 `sessionPersistence.config.root` 的真实路径作为允许删除的根目录。
   - 使用 `realpath` 解析日志、文件夹和根目录，要求会话文件夹相对根目录恰好两层：`<project>/<sessionId>`。
   - 文件夹基名必须严格等于会话 ID，日志文件必须直接位于该文件夹内。
   - 再用 `lstat` 确认目标是普通目录而不是符号链接。
4. **等待写入收尾**
   - 如果会话仍有活动 Agent，等待其 `whenIdle()`（最多 1.5 秒）；超时返回 `session_busy`。
   - 如果 Session 仍在内存中，调用 `sessions.flush(session)` 刷新持久化写入。
5. **递归删除**
   - 对已通过校验的会话文件夹执行 `fs.rm(dir, { recursive: true, force: false, maxRetries: 8, retryDelay: 120 })`。
   - 删除后再次 `lstat`，只有确认返回 `ENOENT` 才算成功。
6. **清理归档 ID**
   - 调用 `workspaceRegistry.unarchiveSession(sessionId)` 将 ID 从全局归档集合移除。
   - 如果这一步失败，接口返回 `warning: "archive_entry_cleanup_failed"`，页面使用黄色警告明确告知“文件夹已删除、归档记录未完全收尾”。
7. **返回结果**
   - 返回 `sessionId`、`deletedPath`、`freedBytes`、`removedFiles` 和可选 `warning`。

## 5. Host HTTP 接口

插件注册两个仅限本机所有者使用的路由：

### `GET /api/archived-session-cleaner/sessions`

响应示例：

```json
{
  "ok": true,
  "sessions": [
    {
      "id": "session-11111111-1111-4111-8111-111111111111",
      "title": "示例对话",
      "workspaceTitle": "default-workspace",
      "workspacePath": "C:\\Users\\demo\\Documents\\deepseek-harness\\default-workspace",
      "updatedAt": 1798450215001,
      "sizeBytes": 41230,
      "fileCount": 1,
      "folderPath": "C:\\Users\\demo\\.dsh\\sessions\\--project--\\session-11111111-1111-4111-8111-111111111111"
    }
  ],
  "skipped": [],
  "totalBytes": 41230,
  "totalFiles": 1,
  "generatedAt": 1798450300000
}
```

`skipped` 中每项为 `{ "sessionId": "...", "code": "invalid_location" }`，表示无法读取或未通过校验、因此未展示删除按钮的归档项。

### `POST /api/archived-session-cleaner/delete`

请求头：`Content-Type: application/json`

```json
{ "sessionId": "session-11111111-1111-4111-8111-111111111111" }
```

成功响应：

```json
{
  "ok": true,
  "sessionId": "session-11111111-1111-4111-8111-111111111111",
  "deletedPath": "C:\\Users\\demo\\.dsh\\sessions\\--project--\\session-11111111-1111-4111-8111-111111111111",
  "freedBytes": 41230,
  "removedFiles": 1
}
```

失败响应：

```json
{
  "ok": false,
  "error": { "code": "not_archived", "message": "only archived sessions can be deleted" }
}
```

| 错误码 | HTTP 状态 | 含义 |
| --- | ---: | --- |
| `forbidden` | 403 | 非本机所有者或跨源请求 |
| `invalid_request` | 400 | 请求体不是合法 JSON，或会话 ID 不合法 |
| `not_archived` | 409 | 会话不在归档集合中 |
| `not_found` | 404 | 会话或会话文件夹不存在 |
| `unsupported_backend` | 409 | 当前不是按会话分文件夹的 JSONL 存储后端 |
| `invalid_location` | 409 | 路径、文件夹名或符号链接安全校验失败 |
| `session_busy` | 409 | 会话写入尚未收尾 |
| `delete_failed` | 500 | 操作系统无法移除文件夹，可能仍有文件被占用 |
| `unsupported_media_type` | 415 | 删除请求不是 JSON Content-Type |
| `payload_too_large` | 413 | 请求体超过 8 KiB |
| `method_not_allowed` | 405 | HTTP 方法错误，响应带 `Allow` 头 |
| `internal_error` | 500 | 未预期的内部错误 |

## 6. 安全边界

- **仅本机所有者**：虽然路由由 DSH 认证层保护，但插件仍显式检查 `peer.principal.kind === 'owner'`，其他已连接 Peer 不能删除。
- **同源限制**：拒绝 `sec-fetch-site: cross-site` 以及 `Origin` 不为当前 WebServer 或请求 Host 的请求；删除使用 JSON POST，跨站表单无法直接触发。
- **仅归档可删**：未归档、未知会话和路径异常的请求均被拒绝。
- **最小删除范围**：只删除经过验证的会话专属文件夹 `<root>/<project>/<sessionId>`，不会删除项目工作目录、工作区目录、父级项目目录、附件存储或其他会话。
- **不跟随符号链接**：通过 `realpath` 校验真实路径，并拒绝作为符号链接的会话目录。
- **不暴露 Agent 工具**：Host 端只注册用户驱动的 HTTP 路由，不向模型注册删除工具，避免模型自行批量删除。
- **不提供撤销**：没有回收站或备份副本；不可恢复是产品设计的一部分，并在确认框中明确告知。

## 7. 兼容性

- 运行版本：DeepSeek Harness `0.3.0-rc.4`，`engines.dsh` 声明为 `^0.3.0-rc.4`。
- 客户端平台：`web`，适用于 DSH Web GUI 与 Desktop 内嵌 Web 界面。
- 存储后端：仅支持每会话独立文件夹的 JSONL 持久化后端（当前 Desktop 默认布局）。
- 如果 DSH 更换存储后端，列表会返回 `unsupported_backend` 并且不会删除任何内容。
- 若 DSH 未来调整会话格式化文件名、客户端插槽或内部服务接口，需要按新版本适配。

## 8. 安装与验证

### 8.1 从本地目录安装

在 DSH 中选择 **插件 → 添加插件**，选择本仓库目录；或让已授权 Agent 调用：

```text
plugin_manager install_bundle target=<本仓库绝对路径>
```

安装后打开左侧栏 **归档清理** 即可使用。

### 8.2 自动测试

```powershell
node --test test/cleaner.test.mjs
```

当前共 6 项测试：

1. 只列出仍拥有会话文件夹的已归档对话；
2. 未归档会话拒绝删除且文件夹保持不变；
3. 文件夹名与会话 ID 不一致时拒绝；
4. 递归删除会话文件夹、保留父目录并清除归档 ID；
5. 非 JSONL 后端在删除前拒绝；
6. HTTP 路由验证所有者、同源、方法、Content-Type 和归档状态。

### 8.3 已完成的真实界面验证

在 Windows Desktop 版 DSH 中，用临时对话完成：

1. 新建临时对话并收到模型回复；
2. 用原生归档快捷键归档；
3. 打开 **归档清理**，确认列表出现 1 项、显示 1 个文件、约 40 KB 和完整路径；
4. 点击 **永久删除**，确认对话框显示正确的对话、工作区和文件夹；
5. 确认后界面提示成功并显示空状态；
6. 在磁盘上确认对应 `session-...` 文件夹不再存在、归档 ID 已清除、其他会话目录保持不变。

## 9. 已知限制与注意事项

- 原生侧栏可能仍缓存灰色归档行，直到重新打开 DSH 才消失；此时文件夹与归档 ID 已经删除。
- Windows 上如有其他进程占用会话日志，删除可能失败并返回 `delete_failed`；请关闭占用程序后重试。
- 不批量删除整个工作区的归档会话，每次只处理用户确认的一条。
- 不删除附件对象、投影缓存等共享或派生数据；它们可能仍留在 DSH 数据目录中，但不属于该会话的磁盘文件夹。
- 工作区注册表中的历史记账槽位可能暂时保留已删除的会话 ID，DSH 下次启动会按真实存储自动过滤。

## 10. 目录结构

```text
archived-session-cleaner/
├── index.js                 # Host：HTTP 路由与真实文件夹删除
├── client.js                # Client：左侧栏入口、列表与确认界面
├── cordis.patch.yml         # DSH bundle 插入 Host 行
├── package.json             # bundle 清单、engines、exports
├── icon.svg                 # 插件管理器图标
├── locale/
│   ├── en.json              # 插件管理器英文元数据
│   └── zh.json              # 插件管理器中文元数据
├── docs/
│   ├── FUNCTIONS.zh.md      # 本功能文档
│   └── FUNCTIONS.en.md      # 英文功能文档
├── test/
│   └── cleaner.test.mjs     # 6 项自动测试
├── README.md                # 英文说明
└── README.zh.md             # 中文说明
```
