// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { createUniweb } from '@uniweb/core'
import { useMayCreate, useNotifications, useStore, useUnitStaff, useUnitEntryGrants, useUpload } from '../src/index.js'
import { getClient } from '../src/client.js'
import { fetchStub, json, WITHOUT_BACKEND } from './helpers.js'

afterEach(() => {
  delete globalThis.uniweb
  vi.restoreAllMocks()
})

// A hook that takes an options object reads `null` as no options, as it reads `undefined`:
// `useMayCreate(null)` once threw ("reading 'schemas'"), and a section that throws replaces its page.
describe('hooks taking options accept null', () => {
  const hooks = { useMayCreate, useNotifications, useStore, useUnitStaff, useUnitEntryGrants, useUpload }
  for (const [name, hook] of Object.entries(hooks)) {
    it(name, () => {
      createUniweb(WITHOUT_BACKEND)
      getClient().fetchFn = fetchStub(() => json(200, {}))
      expect(() => renderHook(() => hook(null))).not.toThrow()
    })
  }
})
