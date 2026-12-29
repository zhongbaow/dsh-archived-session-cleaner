window.__ModuleLoader__.load({
  id: '@local/archived-session-cleaner',
  factory(require) {
    const React = require('react')
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const h = React.createElement
    const NS = 'archivedSessionCleaner'
    const PANEL_ID = 'archived-session-cleaner'
    const API = '/api/archived-session-cleaner'

    const zh = {
      sidebar: '归档清理',
      eyebrow: '会话管理',
      title: '归档会话清理',
      subtitle: '将已归档的对话及其会话文件夹从磁盘上永久删除。',
      refresh: '刷新',
      refreshing: '正在刷新…',
      countUnit: '个已归档对话',
      onDisk: '磁盘占用',
      loading: '正在读取已归档对话…',
      deletingProgress: '正在永久删除会话文件夹…',
      bannerNote: '这里只会列出已归档的对话。删除前需要再次确认，删除后无法恢复；普通对话请先在原生菜单中归档。',
      emptyTitle: '暂无已归档对话',
      emptyBody: '请先在左侧栏归档一个对话，再回到这里永久删除它的会话文件夹。',
      loadErrorTitle: '无法读取已归档对话',
      retry: '重试',
      untitled: '未命名对话',
      unknownWorkspace: '未知工作区',
      filesUnit: '个文件',
      updatedPrefix: '更新于',
      deleteButton: '永久删除',
      deleteAriaPrefix: '永久删除对话',
      confirmTitle: '永久删除这个对话？',
      confirmBody: '将删除该对话的整个会话文件夹及其中的所有文件。此操作不可撤销，也无法从 DSH 或回收站中恢复。',
      confirmConversation: '对话',
      confirmWorkspace: '工作区',
      confirmFolder: '会话文件夹',
      confirmCancel: '取消',
      confirmDelete: '永久删除',
      deleting: '正在删除…',
      successPrefix: '已永久删除',
      successSuffix: '及其会话文件夹。',
      successSidebarHint: '若左侧栏仍缓存该对话，请重新打开 DSH。',
      archiveWarning: '会话文件夹已永久删除，但归档记录的收尾清理未完成。重启 DSH 后该灰色条目应会消失；若仍出现，请检查。',
      skippedLabel: '无法读取或通过路径校验的归档项',
      skippedTitle: '部分归档项无法清理',
      skippedBody: '未删除这些无法检查的条目。请刷新重试；若持续出现，请检查会话存储目录。',
      dismiss: '关闭通知',
      errorPrefix: '删除失败：',
      errorNotArchived: '该对话已不在归档列表中。请刷新后再试。',
      errorNotFound: '找不到该对话的会话文件夹，列表可能已过期，请刷新。',
      errorUnsupportedBackend: '当前会话存储不是按对话分文件夹的 JSONL 后端。为避免误删，未删除任何内容。',
      errorInvalidLocation: '会话文件夹未通过路径安全校验。为避免误删，未删除任何内容。',
      errorSessionBusy: '该对话仍有写入正在收尾。请稍等片刻，刷新后再试。',
      errorForbidden: '只有本机 DSH 所有者可以删除已归档会话。',
      errorDeleteFailed: '无法删除该会话文件夹。可能有文件仍被占用，请稍后重试。',
      errorGeneric: '请求没有成功，请确认插件已启用后再试。',
      localeTag: 'zh-CN',
    }

    const en = {
      sidebar: 'Archived cleanup',
      eyebrow: 'Conversation management',
      title: 'Archived session cleanup',
      subtitle: 'Permanently remove archived conversations and their session folders from disk.',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      countUnit: 'archived conversations',
      onDisk: 'on disk',
      loading: 'Loading archived conversations…',
      deletingProgress: 'Permanently removing the session folder…',
      bannerNote: 'Only archived conversations are listed. Deletion needs a second confirmation and cannot be undone. Archive ordinary conversations from the native menu first.',
      emptyTitle: 'No archived conversations',
      emptyBody: 'Archive a conversation from the sidebar first, then return here to permanently delete its session folder.',
      loadErrorTitle: 'Could not load archived conversations',
      retry: 'Try again',
      untitled: 'Untitled conversation',
      unknownWorkspace: 'Unknown workspace',
      filesUnit: 'files',
      updatedPrefix: 'Updated',
      deleteButton: 'Delete permanently',
      deleteAriaPrefix: 'Permanently delete conversation',
      confirmTitle: 'Delete this conversation permanently?',
      confirmBody: 'This removes the entire session folder and every file inside it. It cannot be undone or recovered from DSH or the Recycle Bin.',
      confirmConversation: 'Conversation',
      confirmWorkspace: 'Workspace',
      confirmFolder: 'Session folder',
      confirmCancel: 'Cancel',
      confirmDelete: 'Delete forever',
      deleting: 'Deleting…',
      successPrefix: 'Permanently deleted',
      successSuffix: 'and its session folder.',
      successSidebarHint: 'If the sidebar still caches it, reopen DSH.',
      archiveWarning: 'The session folder was permanently deleted, but clearing the archived record did not finish. The gray entry should disappear after reopening DSH; check again if it remains.',
      skippedLabel: 'Archived entries that could not be read or pass the path check',
      skippedTitle: 'Some archived entries could not be cleaned',
      skippedBody: 'Those entries were not deleted. Refresh and try again; if this persists, inspect the session storage folder.',
      dismiss: 'Dismiss notification',
      errorPrefix: 'Deletion failed: ',
      errorNotArchived: 'This conversation is no longer archived. Refresh and try again.',
      errorNotFound: 'The session folder could not be found. The list may be stale; refresh it.',
      errorUnsupportedBackend: 'The active session store does not use one JSONL folder per conversation. Nothing was deleted.',
      errorInvalidLocation: 'The session folder failed its path safety check. Nothing was deleted.',
      errorSessionBusy: 'The conversation is still settling a write. Wait a moment, refresh, and try again.',
      errorForbidden: 'Only the local DSH owner can delete archived sessions.',
      errorDeleteFailed: 'The session folder could not be removed. A file may still be in use; try again shortly.',
      errorGeneric: 'The request did not succeed. Check that the plugin is enabled and try again.',
      localeTag: 'en-US',
    }

    const CSS = `
.asc-page {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  font-size: 14px;
  line-height: 1.6;
}
.asc-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
}
.asc-content {
  box-sizing: border-box;
  width: 100%;
  max-width: calc(920px + 2 * clamp(24px, 4vw, 48px));
  min-height: 100%;
  margin: 0 auto;
  padding: 0 clamp(24px, 4vw, 48px) 56px;
  display: flex;
  flex-direction: column;
}
.asc-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px 24px;
  padding-top: 28px;
  margin-bottom: 20px;
}
.asc-eyebrow {
  margin: 0 0 3px;
  color: var(--dsw-alias-brand-primary);
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.asc-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}
.asc-subtitle {
  max-width: 640px;
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.asc-heading-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 3px;
}
.asc-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  height: 32px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.asc-btn:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.asc-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.asc-btn-secondary {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
}
.asc-btn-secondary:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2);
}
.asc-btn-ghost {
  height: 26px;
  padding: 0 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.asc-btn-ghost:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.asc-btn-danger-outline {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 42%, transparent);
  color: var(--dsw-alias-state-error-primary);
  background: transparent;
}
.asc-btn-danger-outline:hover:not(:disabled) {
  border-color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
}
.asc-btn-danger-solid {
  border-color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}
.asc-btn-danger-solid:hover:not(:disabled) {
  filter: brightness(1.05);
}
.asc-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.asc-note-icon {
  flex: none;
  margin-top: 1px;
  color: var(--dsw-alias-brand-primary);
}
.asc-alert {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 14px;
  padding: 10px 10px 10px 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 13px;
  line-height: 20px;
}
.asc-alert-error {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-base));
}
.asc-alert-success {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 38%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 7%, var(--dsw-alias-bg-base));
}
.asc-alert-warning {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-base));
}
.asc-banner-focus {
  outline: none;
}
.asc-alert-icon {
  flex: none;
  margin-top: 2px;
}
.asc-alert-error .asc-alert-icon { color: var(--dsw-alias-state-error-primary); }
.asc-alert-success .asc-alert-icon { color: var(--dsw-alias-state-success-primary); }
.asc-alert-warning .asc-alert-icon { color: var(--dsw-alias-state-warn-primary); }
.asc-alert-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
}
.asc-alert-code {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  white-space: nowrap;
}
.asc-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-bottom: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.asc-toolbar strong {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.asc-progress {
  position: relative;
  height: 2px;
  margin: -2px 0 12px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1);
}
.asc-progress::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: -35%;
  width: 35%;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  animation: asc-indeterminate 1.2s ease-in-out infinite;
}
@keyframes asc-indeterminate {
  from { left: -35%; }
  to { left: 100%; }
}
.asc-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 46px 24px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1);
  text-align: center;
}
.asc-state-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: 5px;
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
}
.asc-state-error .asc-state-icon {
  color: var(--dsw-alias-state-error-primary);
}
.asc-state-warning .asc-state-icon {
  color: var(--dsw-alias-state-warn-primary);
}
.asc-state-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
}
.asc-state-body {
  max-width: 460px;
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.asc-state .asc-btn {
  margin-top: 9px;
}
.asc-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.asc-card {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  transition: border-color 120ms ease, background-color 120ms ease;
}
.asc-card:hover {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-2);
}
.asc-card-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
}
.asc-card-main {
  flex: 1;
  min-width: 0;
}
.asc-card-title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.asc-card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 9px;
  margin-top: 3px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.asc-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.asc-workspace-name {
  max-width: 250px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.asc-dot {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.65;
}
.asc-card-path {
  display: -webkit-box;
  margin: 4px 0 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  line-height: 17px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
.asc-card-action {
  flex: none;
}
.asc-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 24px;
  background: rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(2px);
}
.asc-modal {
  box-sizing: border-box;
  width: min(540px, 100%);
  max-height: calc(100vh - 48px);
  overflow: auto;
  padding: 24px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 16px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.26);
}
.asc-modal:focus {
  outline: none;
}
.asc-modal-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.asc-modal-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.asc-modal-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.asc-modal-body {
  margin: 7px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.asc-facts {
  display: grid;
  gap: 9px;
  margin: 18px 0 0;
  padding: 13px 14px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.asc-fact {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
}
.asc-fact dt {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.asc-fact dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 18px;
}
.asc-fact .asc-mono {
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  font-size: 11.5px;
  line-height: 17px;
}
.asc-modal-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 22px;
}
.asc-spin {
  animation: asc-spin 0.9s linear infinite;
}
@keyframes asc-spin {
  to { transform: rotate(360deg); }
}
@media (max-width: 700px) {
  .asc-content { padding-inline: 20px; }
  .asc-card { align-items: flex-start; flex-wrap: wrap; }
  .asc-card-action { width: 100%; padding-left: 52px; }
  .asc-card-action .asc-btn { width: auto; }
}
@media (max-width: 480px) {
  .asc-backdrop { align-items: flex-end; padding: 12px; }
  .asc-modal { width: 100%; max-height: calc(100vh - 24px); padding: 20px; border-radius: 16px; }
  .asc-fact { grid-template-columns: 1fr; gap: 1px; }
  .asc-modal-actions .asc-btn { flex: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .asc-btn, .asc-card { transition: none; }
  .asc-progress::after { left: 0; width: 100%; opacity: 0.55; animation: none; }
  .asc-spin { animation: none; }
}
`

    function Svg({ size = 16, children, ...props }) {
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
        ...props,
      }, children)
    }

    function TrashIcon({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7' }),
        h('path', { d: 'M6.5 7l.8 11.2A1.8 1.8 0 0 0 9.1 20h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7' }),
        h('path', { d: 'M10 11v5M14 11v5' }),
      )
    }

    function RefreshIcon({ size = 15, spinning = false }) {
      return h(Svg, { size, className: spinning ? 'asc-spin' : undefined },
        h('path', { d: 'M20 7v5h-5' }),
        h('path', { d: 'M4.7 16.5A8 8 0 0 1 6.2 7.2L10 4.5l2.4.8' }),
        h('path', { d: 'M4 17v-5h5' }),
        h('path', { d: 'M19.3 7.5A8 8 0 0 1 17.8 16.8L14 19.5l-2.4-.8' }),
      )
    }

    function ShieldIcon({ size = 17 }) {
      return h(Svg, { size },
        h('path', { d: 'M12 3.5 19 6v5.3c0 4.2-2.7 7.3-7 9.2-4.3-1.9-7-5-7-9.2V6l7-2.5Z' }),
        h('path', { d: 'm9 12 2.1 2.1L15.2 10' }),
      )
    }

    function ErrorIcon({ size = 17 }) {
      return h(Svg, { size },
        h('circle', { cx: 12, cy: 12, r: 8.5 }),
        h('path', { d: 'M12 8v4.5' }),
        h('path', { d: 'M12 16h.01' }),
      )
    }

    function CheckIcon({ size = 17 }) {
      return h(Svg, { size },
        h('circle', { cx: 12, cy: 12, r: 8.5 }),
        h('path', { d: 'm8.5 12.2 2.3 2.3 4.8-5' }),
      )
    }

    function FolderIcon({ size = 17 }) {
      return h(Svg, { size },
        h('path', { d: 'M3.5 7.5A1.5 1.5 0 0 1 5 6h4l1.7 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-10Z' }),
      )
    }

    function SidebarIcon({ size }) {
      return h(TrashIcon, { size })
    }

    function formatBytes(bytes) {
      const value = Number(bytes) || 0
      if (value < 1024) return Math.round(value) + ' B'
      const units = ['KB', 'MB', 'GB', 'TB']
      let amount = value / 1024
      let index = 0
      while (amount >= 1024 && index < units.length - 1) {
        amount /= 1024
        index += 1
      }
      return amount.toFixed(amount >= 10 ? 0 : 1) + ' ' + units[index]
    }

    function formatError(t, code) {
      const copy = {
        not_archived: 'errorNotArchived',
        not_found: 'errorNotFound',
        unsupported_backend: 'errorUnsupportedBackend',
        invalid_location: 'errorInvalidLocation',
        session_busy: 'errorSessionBusy',
        forbidden: 'errorForbidden',
        delete_failed: 'errorDeleteFailed',
      }
      const key = copy[code]
      const base = key === undefined ? t('errorGeneric') : t(key)
      return base + ' (' + (code || 'request_failed') + ')'
    }

    function Alert({ kind, text, code, onDismiss, t, action }) {
      const tone = kind === 'success' ? 'success' : kind === 'warning' ? 'warning' : 'error'
      return h('div', { className: 'asc-alert asc-alert-' + tone, role: tone === 'success' ? 'status' : 'alert' },
        h('span', { className: 'asc-alert-icon' }, tone === 'success' ? h(CheckIcon) : h(ErrorIcon)),
        h('div', { className: 'asc-alert-text' },
          text,
          code ? h('span', { className: 'asc-alert-code' }, ' (' + code + ')') : null,
        ),
        action || null,
        onDismiss ? h('button', {
          type: 'button',
          className: 'asc-btn asc-btn-ghost',
          'aria-label': t('dismiss'),
          onClick: onDismiss,
        }, h('span', { 'aria-hidden': true }, '×')) : null,
      )
    }

    function Page(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => en[key] || key
      const [sessions, setSessions] = useState([])
      const [skipped, setSkipped] = useState([])
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [banner, setBanner] = useState(null)
      const [pending, setPending] = useState(null)
      const [deletingId, setDeletingId] = useState(null)
      const alive = useRef(true)
      const loadSeq = useRef(0)
      const cancelRef = useRef(null)
      const previousFocus = useRef(null)
      const bannerRef = useRef(null)
      const focusBanner = useRef(false)

      const loadSessions = useCallback(async () => {
        const requestId = ++loadSeq.current
        setLoading(true)
        setLoadError(null)
        setSkipped([])
        try {
          const response = await fetch(API + '/sessions', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' },
          })
          let payload = null
          try { payload = await response.json() } catch {}
          if (!alive.current || requestId !== loadSeq.current) return
          if (!response.ok || !payload || payload.ok !== true) {
            setLoadError(payload && payload.error && payload.error.code ? payload.error.code : 'http_' + response.status)
            return
          }
          setSessions(Array.isArray(payload.sessions) ? payload.sessions : [])
          setSkipped(Array.isArray(payload.skipped) ? payload.skipped : [])
        } catch (error) {
          if (alive.current && requestId === loadSeq.current) setLoadError('network')
        } finally {
          if (alive.current && requestId === loadSeq.current) setLoading(false)
        }
      }, [])

      useEffect(() => {
        alive.current = true
        void loadSessions()
        return () => { alive.current = false }
      }, [loadSessions])

      useEffect(() => {
        if (!pending) return undefined
        previousFocus.current = document.activeElement
        const cancelButton = cancelRef.current
        if (cancelButton) cancelButton.focus()
        return () => {
          const previous = previousFocus.current
          previousFocus.current = null
          if (previous && typeof previous.focus === 'function') previous.focus()
        }
      }, [pending])

      useEffect(() => {
        if (!pending) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && deletingId === null) {
            event.preventDefault()
            setPending(null)
            return
          }
          if (event.key !== 'Tab') return
          const dialog = document.getElementById('asc-confirm-dialog')
          if (!dialog) return
          const focusable = Array.from(dialog.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
          if (focusable.length === 0) {
            event.preventDefault()
            dialog.focus()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        if (deletingId !== null) document.getElementById('asc-confirm-dialog')?.focus()
        return () => {
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [pending, deletingId])

      useEffect(() => {
        if (!focusBanner.current || !banner || !bannerRef.current) return
        focusBanner.current = false
        bannerRef.current.focus()
      }, [banner])

      const totalBytes = useMemo(
        () => sessions.reduce((sum, session) => sum + (Number(session.sizeBytes) || 0), 0),
        [sessions],
      )

      const refresh = useCallback(() => {
        if (deletingId !== null) return
        setBanner(null)
        void loadSessions()
      }, [deletingId, loadSessions])

      const requestDelete = useCallback(async (sessionId) => {
        setDeletingId(sessionId)
        setBanner(null)
        try {
          const response = await fetch(API + '/delete', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ sessionId }),
          })
          let payload = null
          try { payload = await response.json() } catch {}
          if (!response.ok || !payload || payload.ok !== true) {
            return { ok: false, error: (payload && payload.error) || { code: 'http_' + response.status } }
          }
          return payload
        } catch (error) {
          return { ok: false, error: { code: 'network' } }
        } finally {
          if (alive.current) setDeletingId(null)
        }
      }, [])

      const confirmDelete = useCallback(async () => {
        if (!pending || deletingId !== null) return
        const target = pending
        const outcome = await requestDelete(target.id)
        if (!alive.current) return
        if (outcome && outcome.ok === true) {
          setSessions(current => current.filter(session => session.id !== target.id))
          setPending(null)
          focusBanner.current = true
          setBanner(outcome.warning === 'archive_entry_cleanup_failed'
            ? { kind: 'warning', text: t('archiveWarning') }
            : {
                kind: 'success',
                text: t('successPrefix') + ' “' + (target.title || t('untitled')) + '” ' + t('successSuffix') + ' ' + t('successSidebarHint'),
              })
        } else {
          const code = outcome && outcome.error && outcome.error.code ? outcome.error.code : 'request_failed'
          setPending(null)
          focusBanner.current = true
          setBanner({ kind: 'error', text: t('errorPrefix') + formatError(t, code) })
          void loadSessions()
        }
      }, [deletingId, loadSessions, pending, requestDelete, t])

      const formatter = useMemo(() => {
        try {
          return new Intl.DateTimeFormat(t('localeTag'), { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        } catch {
          return null
        }
      }, [t])

      let body
      if (loading && sessions.length === 0) {
        body = h('div', { className: 'asc-state', role: 'status', 'aria-live': 'polite' },
          h('div', { className: 'asc-state-icon' }, h(Svg, { size: 24 }, h('path', { d: 'M12 3v9l5 3' }), h('circle', { cx: 12, cy: 12, r: 9 }))),
          h('h2', { className: 'asc-state-title' }, t('loading')),
          h('p', { className: 'asc-state-body' }, t('bannerNote')),
        )
      } else if (loadError && sessions.length === 0) {
        body = h('div', { className: 'asc-state asc-state-error', role: 'alert' },
          h('div', { className: 'asc-state-icon' }, h(ErrorIcon, { size: 24 })),
          h('h2', { className: 'asc-state-title' }, t('loadErrorTitle')),
          h('p', { className: 'asc-state-body' }, formatError(t, loadError)),
          h('button', { type: 'button', className: 'asc-btn asc-btn-secondary', onClick: refresh }, t('retry')),
        )
      } else if (sessions.length === 0 && skipped.length > 0) {
        body = h('div', { className: 'asc-state asc-state-warning', role: 'alert' },
          h('div', { className: 'asc-state-icon' }, h(ErrorIcon, { size: 24 })),
          h('h2', { className: 'asc-state-title' }, t('skippedTitle')),
          h('p', { className: 'asc-state-body' }, t('skippedLabel') + ': ' + skipped.length + '. ' + t('skippedBody')),
          h('button', { type: 'button', className: 'asc-btn asc-btn-secondary', onClick: refresh }, t('retry')),
        )
      } else if (sessions.length === 0) {
        body = h('div', { className: 'asc-state', role: 'status' },
          h('div', { className: 'asc-state-icon' }, h(TrashIcon, { size: 24 })),
          h('h2', { className: 'asc-state-title' }, t('emptyTitle')),
          h('p', { className: 'asc-state-body' }, t('emptyBody')),
        )
      } else {
        body = h('ul', { className: 'asc-list', 'aria-label': t('title') }, sessions.map(session => {
          const title = session.title || t('untitled')
          const workspace = session.workspaceTitle || t('unknownWorkspace')
          const updated = session.updatedAt && formatter ? formatter.format(new Date(session.updatedAt)) : '—'
          return h('li', { key: session.id, className: 'asc-card' },
            h('div', { className: 'asc-card-icon', 'aria-hidden': true }, h(TrashIcon, { size: 20 })),
            h('div', { className: 'asc-card-main' },
              h('h2', { className: 'asc-card-title', title }, title),
              h('div', { className: 'asc-card-meta' },
                h('span', { className: 'asc-meta-item' }, h(FolderIcon, { size: 13 }), h('span', { className: 'asc-workspace-name' }, workspace)),
                h('span', { className: 'asc-dot', 'aria-hidden': true }, '·'),
                h('span', { className: 'asc-meta-item' }, t('updatedPrefix') + ' ' + updated),
                h('span', { className: 'asc-dot', 'aria-hidden': true }, '·'),
                h('span', { className: 'asc-meta-item' }, session.fileCount + ' ' + t('filesUnit') + ' · ' + formatBytes(session.sizeBytes)),
              ),
              session.folderPath ? h('p', { className: 'asc-card-path', title: session.folderPath }, session.folderPath) : null,
            ),
            h('div', { className: 'asc-card-action' },
              h('button', {
                type: 'button',
                className: 'asc-btn asc-btn-danger-outline',
                'aria-label': t('deleteAriaPrefix') + ' ' + title,
                disabled: deletingId !== null,
                onClick: () => { setBanner(null); setPending(session) },
              }, h(TrashIcon, { size: 14 }), deletingId === session.id ? t('deleting') : t('deleteButton')),
            ),
          )
        }))
      }

      const busy = deletingId !== null
      return h('section', { className: 'asc-page', 'aria-label': t('title') },
        h('style', null, CSS),
        h('div', { className: 'asc-scroll' },
          h('div', { className: 'asc-content' },
            h('header', { className: 'asc-heading' },
              h('div', null,
                h('p', { className: 'asc-eyebrow' }, t('eyebrow')),
                h('h1', { className: 'asc-title' }, t('title')),
                h('p', { className: 'asc-subtitle' }, t('subtitle')),
              ),
              h('div', { className: 'asc-heading-actions' },
                h('button', {
                  type: 'button',
                  className: 'asc-btn asc-btn-secondary',
                  disabled: loading || busy,
                  onClick: refresh,
                }, h(RefreshIcon, { size: 15, spinning: loading }), loading ? t('refreshing') : t('refresh')),
              ),
            ),
            h('div', { className: 'asc-note' },
              h('span', { className: 'asc-note-icon' }, h(ShieldIcon)),
              h('span', null, t('bannerNote')),
            ),
            banner ? h('div', { ref: bannerRef, tabIndex: -1, className: 'asc-banner-focus' },
              h(Alert, {
                kind: banner.kind,
                text: banner.text,
                onDismiss: () => setBanner(null),
                t,
              }),
            ) : null,
            loadError && sessions.length > 0 ? h(Alert, {
              kind: 'error',
              text: formatError(t, loadError),
              action: h('button', { type: 'button', className: 'asc-btn asc-btn-ghost', onClick: refresh, disabled: loading || busy }, t('retry')),
              t,
            }) : null,
            skipped.length > 0 && sessions.length > 0 ? h(Alert, {
              kind: 'warning',
              text: t('skippedLabel') + ': ' + skipped.length + '. ' + t('skippedBody'),
              t,
            }) : null,
            sessions.length > 0 ? h('div', { className: 'asc-toolbar' },
              h('span', null, h('strong', null, sessions.length), ' ' + t('countUnit')),
              h('span', null, formatBytes(totalBytes) + ' ' + t('onDisk')),
            ) : null,
            (loading && sessions.length > 0) || busy ? h('div', {
              className: 'asc-progress',
              role: 'progressbar',
              'aria-label': busy ? t('deletingProgress') : t('loading'),
            }) : null,
            body,
          ),
        ),
        pending ? h('div', {
          className: 'asc-backdrop',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && !busy) setPending(null)
          },
        }, h('div', {
          id: 'asc-confirm-dialog',
          className: 'asc-modal',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-busy': busy ? 'true' : undefined,
          'aria-labelledby': 'asc-confirm-title',
          'aria-describedby': 'asc-confirm-desc',
          tabIndex: -1,
        },
          h('div', { className: 'asc-modal-head' },
            h('div', { className: 'asc-modal-icon', 'aria-hidden': true }, h(TrashIcon, { size: 21 })),
            h('div', null,
              h('h2', { id: 'asc-confirm-title', className: 'asc-modal-title' }, t('confirmTitle')),
              h('p', { id: 'asc-confirm-desc', className: 'asc-modal-body' }, t('confirmBody')),
            ),
          ),
          h('dl', { className: 'asc-facts' },
            h('div', { className: 'asc-fact' },
              h('dt', null, t('confirmConversation')),
              h('dd', null, pending.title || t('untitled')),
            ),
            h('div', { className: 'asc-fact' },
              h('dt', null, t('confirmWorkspace')),
              h('dd', null, pending.workspaceTitle || t('unknownWorkspace')),
            ),
            h('div', { className: 'asc-fact' },
              h('dt', null, t('confirmFolder')),
              h('dd', { className: 'asc-mono' }, pending.folderPath || pending.id),
            ),
          ),
          h('div', { className: 'asc-modal-actions' },
            h('button', {
              type: 'button',
              ref: cancelRef,
              className: 'asc-btn asc-btn-secondary',
              disabled: busy,
              onClick: () => { if (!busy) setPending(null) },
            }, t('confirmCancel')),
            h('button', {
              type: 'button',
              className: 'asc-btn asc-btn-danger-solid',
              disabled: busy,
              onClick: () => { void confirmDelete() },
            }, busy ? t('deleting') : t('confirmDelete')),
          ),
        )) : null,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'zh', zh), 'archived-session-cleaner: zh locale')
        ctx.effect(() => ctx.locale.register(NS, 'en', en), 'archived-session-cleaner: en locale')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, Page))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 35,
          locale: NS,
          label: () => t('sidebar'),
        }, SidebarIcon))
      },
    }
  },
})
