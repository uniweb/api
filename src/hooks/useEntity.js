import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useKept } from './kept.js'
import { getClient } from '../client.js'
import { hookTypeName } from '../types.js'

const noSubscribe = () => () => {}
const noSnapshot = () => null
const DISABLED = Object.freeze({ status: 'absent', entity: null, error: null, refreshing: false })

/**
 * One entity by id — through a container the viewer holds an entitlement on,
 * when `via` names one.
 *
 * ```jsx
 * const { status, entity } = useEntity({ schema: '@/lesson', uuid, via: course.uuid })
 * // status: 'loading' | 'ready' | 'absent' | 'error'
 * if (status === 'absent') return <EnrolWall />   // not found OR not permitted — one word, by design
 * ```
 *
 * The entity is the backend's answer: `entity.hydrated.items` is its content —
 * `{ id, section, section_id, data, … }` each, `section` being the section's NAME
 * (the word a write takes; this package's label, see `readEntity`) —
 * `entity.hydrated.entity.brief` its summary, and `entity.can_edit` whether this
 * viewer may write to it.
 *
 * Cached in the site's data store under a key scoped to the viewer, so a
 * sign-in or sign-out changes the key and the record is read again for who
 * is now looking. On a site with no backend, or with nobody signed in, the
 * answer is `absent`: there is nothing this viewer can read.
 *
 * `schema` is a Model's name — `@/lesson` for one of this foundation's own (named in full
 * by this foundation's copy of the package: `types.js`), any other in full.
 *
 * Read again — the session elevated or lowered, a write changed the entity or its Model, or
 * `refresh()` — the answer it had stays until the new one lands, never `loading`, and
 * `refreshing` is true meanwhile. Wait for it to turn false before acting on what the backend
 * holds now, as a form does when the member loads the latest version after a conflict.
 *
 * An entity this page deleted (`deleteEntity`) is `absent` from then on, without a request.
 *
 * A translated field comes back in the page's language. An editor reads every language —
 * `languages: 'all'` — and saves one with `update(id, data, { language })` (`useEntityWriter`)
 * or `withLanguage`. The two reads are kept apart: each is its own cache entry.
 *
 * @param {{ schema: string, uuid: string, via?: string, languages?: 'all' } | null} ref - pass null to skip
 * @returns {{ status: string, entity: object|null, error: Error|null, refreshing: boolean, refresh: Function }}
 */
export function useEntity(ref) {
  const client = getClient()
  const website = client?.website ?? null
  const store = website?.dataStore ?? null

  // Re-key on a viewer change: the session is part of the key.
  const session = useSyncExternalStore(
    client ? client.subscribe : noSubscribe,
    client ? () => client.session : noSnapshot,
    client ? () => client.session : noSnapshot,
  )

  // Signed out, the backend reads nothing to this viewer (`401`) — absent, unasked.
  const { schema, refused } = hookTypeName(ref?.schema, 'useEntity')
  const wanted = !!(client && client.enabled && store && ref && ref.uuid && session?.status !== 'anonymous')
  const active = wanted && !refused
  const key = active
    ? client.cacheKey({ endpoint: `/entities/${ref.uuid}`, schema, via: ref.via, languages: ref.languages ?? undefined })
    : null

  const subscribe = useCallback((fn) => (key ? store.subscribe(key, fn) : noSubscribe()), [store, key])
  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? store.get(key) : null),
    () => (key ? store.get(key) : null),
  )

  // Read again (the session elevated, or `refresh()`), the last answer stays until the new one lands.
  const kept = useKept(key, entry)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!key || entry) return undefined
    let live = true
    setError(null)
    client.load(key, () => client.readEntity({ ...ref, schema }), { schema, uuid: ref.uuid }).catch((err) => {
      if (live) setError(err)
    })
    return () => {
      live = false
    }
    // `ref` is read through `key`, which already encodes schema, uuid, via and languages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key, entry, attempt])

  const refresh = useCallback(() => {
    if (key && store) store.delete(key)
    setAttempt((n) => n + 1)
  }, [store, key])

  if (wanted && refused) return { status: 'error', entity: null, error: refused, refreshing: false, refresh }
  if (!active) return { ...DISABLED, refresh }
  if (entry) return { status: entry.data.status, entity: entry.data.entity, error: null, refreshing: false, refresh }
  if (error) return { status: 'error', entity: null, error, refreshing: false, refresh }
  if (kept) return { status: kept.data.status, entity: kept.data.entity, error: null, refreshing: true, refresh }
  return { status: 'loading', entity: null, error: null, refreshing: false, refresh }
}

export default useEntity
