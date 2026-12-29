/**
 * Live Chat activity readers for the rainbow halo.
 *
 * Harness 0.4.0 removed the compatibility `ChatSnapshot.legacy` projection
 * (`partial` / `runningCalls`). The same facts now come from the keyed Chat
 * nodes: the latest visible running assistant step carries the streaming
 * blocks, and every visible root `tool-call` node whose root has not settled
 * carries its call id. Both readers select a primitive number, so the
 * `useChat` selector hooks only re-render when the value actually changes.
 *
 * @module @dsh-plugins/client-ui-rainbow-flow/client/chat-activity
 */

import type { ChatNode, ChatSnapshot, ToolCallBlock } from '@deepseek-ai/dsh-client-ui-chat/client'

/** Latest visible running assistant step's streaming text length. */
export function streamingTextLength(snapshot: ChatSnapshot): number {
  let anchor = -Infinity
  let length = 0
  for (const key of snapshot.order) {
    const node = snapshot.nodes.get(key)
    if (node === undefined || node.visibility !== 'visible' || node.kind !== 'assistant-step') continue
    const data = (node as ChatNode<'assistant-step'>).data
    if (data.status !== 'running' || node.anchorSeq < anchor) continue
    anchor = node.anchorSeq
    let sum = 0
    for (const block of data.blocks) {
      if (typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string') {
        sum += block.text.length
      }
    }
    length = sum
  }
  return length
}

/** Visible root tool calls that have not settled yet (the old `runningCalls` set). */
export function runningToolCallCount(snapshot: ChatSnapshot): number {
  let count = 0
  for (const key of snapshot.order) {
    const node = snapshot.nodes.get(key)
    if (node === undefined || node.visibility !== 'visible' || node.kind !== 'tool-call') continue
    const root = (node as ChatNode<'tool-call'>).data.root
    if (!isSettledToolRoot(root)) count++
  }
  return count
}

/** Mirrors ui-chat's `isSettledTool` without importing its runtime module. */
function isSettledToolRoot(root: ToolCallBlock): boolean {
  return typeof root === 'object' && root !== null && 'kind' in root
}
