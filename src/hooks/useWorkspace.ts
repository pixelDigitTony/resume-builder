import { useCallback, useEffect, useRef, useState } from 'react'
import { downloadFile } from '../utils/download'
import {
  WORKSPACE_KEY,
  emptyWorkspace,
  readWorkspace,
  serializeWorkspace,
  type Workspace,
} from '../utils/storageMigrations'

function initialState() {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY)
    return { workspace: readWorkspace(window.localStorage), raw, blocked: false }
  } catch {
    return { workspace: emptyWorkspace, raw: null, blocked: true }
  }
}
type SaveStatus = 'saving' | 'saved' | 'failed' | 'blocked' | 'conflict'
interface History {
  past: Workspace[]
  present: Workspace
  future: Workspace[]
  target: Element | null
  time: number
}
export function useWorkspace() {
  const [initial] = useState(initialState)
  const [history, setHistory] = useState<History>({
    past: [],
    present: initial.workspace,
    future: [],
    target: null,
    time: 0,
  })
  const workspace = history.present
  const [status, setStatus] = useState<SaveStatus>(initial.blocked ? 'blocked' : 'saving')
  const [attempt, retry] = useState(0)
  const previous = useRef(initial.raw)
  const blocked = useRef(initial.blocked)
  const change = useCallback((fn: (w: Workspace) => Workspace) => {
    const now = Date.now()
    const field = document.activeElement?.matches('input,textarea') ? document.activeElement : null
    setHistory((h) => {
      const present = fn(h.present)
      if (present === h.present) return h
      const coalesce =
        field && field === h.target && now - h.time < 800 && h.present.activeId === present.activeId
      return {
        present,
        past: coalesce ? h.past : [...h.past.slice(-39), h.present],
        future: [],
        time: now,
        target: field,
      }
    })
  }, [])
  const undo = () =>
    setHistory((h) =>
      !h.past.length
        ? h
        : {
            past: h.past.slice(0, -1),
            present: h.past[h.past.length - 1],
            future: [h.present, ...h.future],
            time: 0,
            target: null,
          },
    )
  const redo = () =>
    setHistory((h) =>
      !h.future.length
        ? h
        : {
            past: [...h.past, h.present],
            present: h.future[0],
            future: h.future.slice(1),
            time: 0,
            target: null,
          },
    )
  useEffect(() => {
    if (blocked.current) return
    try {
      if (localStorage.getItem(WORKSPACE_KEY) !== previous.current) {
        setStatus('conflict')
        return
      }
      const next = serializeWorkspace(workspace)
      if (next !== previous.current) localStorage.setItem(WORKSPACE_KEY, next)
      previous.current = next
      setStatus('saved')
    } catch {
      setStatus('failed')
    }
  }, [workspace, attempt])
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if ((e.key === WORKSPACE_KEY || e.key === null) && e.newValue !== previous.current)
        setStatus('conflict')
    }
    const leave = (e: BeforeUnloadEvent) => {
      if (status !== 'saved') {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('storage', changed)
    window.addEventListener('beforeunload', leave)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener('beforeunload', leave)
    }
  }, [status])
  function backup(photos = true) {
    downloadFile(
      new Blob([serializeWorkspace(workspace, photos)], { type: 'application/json' }),
      'resume-workspace.json',
    )
  }
  function retrySave() {
    try {
      if (blocked.current || status === 'conflict') {
        const raw = localStorage.getItem(WORKSPACE_KEY)
        if (raw !== null) {
          if (
            !confirm(
              'Download the previous browser data for recovery and replace it with this workspace?',
            )
          )
            return
          downloadFile(
            new Blob([raw], { type: 'application/json' }),
            'previous-resume-workspace.json',
          )
        }
        previous.current = raw
        blocked.current = false
      }
      retry((n) => n + 1)
    } catch {
      setStatus('failed')
    }
  }
  return {
    workspace,
    change,
    undo,
    redo,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
    status,
    backup,
    retrySave,
  }
}
