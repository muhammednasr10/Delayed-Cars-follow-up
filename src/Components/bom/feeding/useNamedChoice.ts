import { useState } from 'react'

export function useNamedChoice(load: () => string[], remember: (name: string) => string[]) {
  const [options, setOptions] = useState(load)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')

  function commit(pick: (typed: string) => string | null) {
    const typed = draft.trim()
    if (!typed) return null
    const picked = pick(typed)
    if (!picked) return null
    setDraft('')
    setAdding(false)
    return picked
  }

  function store(name: string) {
    setOptions(remember(name))
  }

  return { options, adding, setAdding, draft, setDraft, commit, store }
}
