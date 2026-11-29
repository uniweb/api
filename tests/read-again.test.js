// @vitest-environment jsdom
/**
 * A read asked again keeps the answer it had until the new one lands (`kept.js`), and says so:
 * `refreshing`. And an entity this page deleted reads as `absent` without asking the backend.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { createUniweb } from '@uniweb/core'
import { useEntity, useRecords } from '../src/index.js'
import { getClient } from '../src/client.js'
import { fetchStub, json, empty, route, WITH_BACKEND, ME } from './helpers.js'

afterEach(() => {
  delete globalThis.uniweb
  vi.restoreAllMocks()
})

function siteWith(handler) {
  createUniweb(WITH_BACKEND)
  const client = getClient()
  client.fetchFn = fetchStub(handler)
  return client
}

/** An answer the test lets through when it chooses. */
function held() {
  let release
  const promise = new Promise((resolve) => {
    release = resolve
  })
  return { promise, release }
}

const row = (uuid, title) => ({ model_uuid: 'm', model_name: '@acme/lesson', via: 'owner', id: 1, uuid, brief: { title } })

describe('read again', () => {
  it('useEntity keeps its answer while it reads again, and says so until the new one lands', async () => {
    let title = 'Intro'
    let gate = null
    siteWith(async (url, init) => {
      if (route(url, init) === 'GET /_api/entities/l-1') {
        if (gate) await gate.promise
        return json(200, { uuid: 'l-1', title })
      }
      return json(200, ME)
    })
    const { result } = renderHook(() => useEntity({ schema: '@acme/lesson', uuid: 'l-1' }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.refreshing).toBe(false)

    title = 'Intro, revised'
    gate = held()
    act(() => result.current.refresh())
    await waitFor(() => expect(result.current.refreshing).toBe(true))
    expect(result.current).toMatchObject({ status: 'ready', entity: { title: 'Intro' } })

    gate.release()
    await waitFor(() => expect(result.current.refreshing).toBe(false))
    expect(result.current).toMatchObject({ status: 'ready', entity: { title: 'Intro, revised' } })
  })

  it('useRecords keeps its list while it reads again, and says so until the new one lands', async () => {
    let rows = [row('l-1', 'Intro')]
    let gate = null
    siteWith(async (url, init) => {
      if (route(url, init) === 'GET /_api/entities') {
        if (gate) await gate.promise
        return json(200, { entities: rows, matched: rows.length })
      }
      return json(200, ME)
    })
    const { result } = renderHook(() => useRecords({ schema: '@acme/lesson' }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.refreshing).toBe(false)

    rows = [row('l-1', 'Intro'), row('l-2', 'Tides')]
    gate = held()
    act(() => result.current.refresh())
    await waitFor(() => expect(result.current.refreshing).toBe(true))
    expect(result.current.status).toBe('ready')
    expect(result.current.records.map((r) => r.uuid)).toEqual(['l-1'])

    gate.release()
    await waitFor(() => expect(result.current.refreshing).toBe(false))
    expect(result.current.records.map((r) => r.uuid)).toEqual(['l-1', 'l-2'])
  })

  it('is not refreshing on a first read, which is `loading`, nor where nothing is asked', async () => {
    siteWith(() => json(200, ME))
    const { result } = renderHook(() => useEntity(null))
    expect(result.current).toMatchObject({ status: 'absent', refreshing: false })
  })
})

describe('an entity this page deleted', () => {
  it('reads as `absent` without asking — a screen still showing it while its list is read again sends no 404', async () => {
    const reads = []
    const client = siteWith((url, init) => {
      const r = route(url, init)
      if (r === 'GET /_api/entities/l-1') {
        reads.push(r)
        return json(200, { uuid: 'l-1', title: 'Intro' })
      }
      if (r === 'DELETE /_api/entities/l-1') return empty()
      return json(200, ME)
    })
    const { result } = renderHook(() => useEntity({ schema: '@acme/lesson', uuid: 'l-1' }))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(reads).toHaveLength(1)

    await act(() => client.deleteEntity({ uuid: 'l-1', schema: '@acme/lesson' }))
    await waitFor(() => expect(result.current.status).toBe('absent'))
    expect(result.current.entity).toBeNull()
    expect(reads).toHaveLength(1)
    await expect(client.readEntity({ schema: '@acme/lesson', uuid: 'l-1' })).resolves.toEqual({ status: 'absent', entity: null })
    expect(reads).toHaveLength(1)
  })

  it('reads again once a create gives its uuid back', async () => {
    const uuid = '01926d5e-0000-7000-8000-000000000001'
    const client = siteWith((url, init) => {
      const r = route(url, init)
      if (r === `DELETE /_api/entities/${uuid}`) return empty()
      if (r === 'POST /_api/entities') return json(201, { uuid, brief: {} })
      if (r === `GET /_api/entities/${uuid}`) return json(200, { uuid, title: 'Again' })
      return json(200, ME)
    })
    await client.deleteEntity({ uuid, schema: '@acme/lesson' })
    await expect(client.readEntity({ schema: '@acme/lesson', uuid })).resolves.toEqual({ status: 'absent', entity: null })
    await client.createEntity({ schema: '@acme/lesson', uuid })
    await expect(client.readEntity({ schema: '@acme/lesson', uuid })).resolves.toMatchObject({ status: 'ready', entity: { title: 'Again' } })
  })
})
