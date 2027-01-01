import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePlacesAutocomplete } from '@/hooks/usePlacesAutocomplete'
import type { PlaceSuggestion } from '@/lib/maps/autocomplete'

// Mock the maps modules
vi.mock('@/lib/maps/autocomplete', () => ({
  getPlacePredictions: vi.fn(),
  createSessionToken: vi.fn(() => ({})),
}))
vi.mock('@/lib/maps/loader', () => ({
  loadMapsApi: vi.fn(() => Promise.resolve({})),
}))

import { getPlacePredictions } from '@/lib/maps/autocomplete'

const mockGetPlacePredictions = vi.mocked(getPlacePredictions)

const DEBOUNCE_MS = 300

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => {
    resolve = res
  })
  return { promise, resolve }
}

function suggestion(placeId: string, description: string): PlaceSuggestion {
  return { placeId, description }
}

describe('usePlacesAutocomplete', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  async function renderReady() {
    const utils = renderHook(() => usePlacesAutocomplete())
    // Flush the maps-loading effect so the session token exists
    await act(async () => {})
    return utils
  }

  it('shows suggestions for the latest query', async () => {
    mockGetPlacePredictions.mockResolvedValueOnce([suggestion('p1', 'Oasis')])

    const { result } = await renderReady()

    await act(async () => {
      result.current.handleInputChange('Oa')
      vi.advanceTimersByTime(DEBOUNCE_MS)
    })

    expect(result.current.suggestions).toEqual([suggestion('p1', 'Oasis')])
    expect(result.current.isOpen).toBe(true)
  })

  it('ignores a late reply from an earlier query', async () => {
    // "Oa" resolves last and must not clobber the "Orchard" suggestions
    const firstReply = deferred<PlaceSuggestion[]>()
    const secondReply = deferred<PlaceSuggestion[]>()
    mockGetPlacePredictions.mockReturnValueOnce(firstReply.promise)
    mockGetPlacePredictions.mockReturnValueOnce(secondReply.promise)

    const { result } = await renderReady()

    await act(async () => {
      result.current.handleInputChange('Oa')
      vi.advanceTimersByTime(DEBOUNCE_MS)
    })
    await act(async () => {
      result.current.handleInputChange('Orchard')
      vi.advanceTimersByTime(DEBOUNCE_MS)
    })

    await act(async () => {
      secondReply.resolve([suggestion('orchard', 'Orchard MRT')])
    })
    expect(result.current.suggestions).toEqual([suggestion('orchard', 'Orchard MRT')])

    await act(async () => {
      firstReply.resolve([suggestion('oasis', 'Oasis')])
    })
    expect(result.current.suggestions).toEqual([suggestion('orchard', 'Orchard MRT')])
    expect(result.current.isOpen).toBe(true)
  })

  it('clearing the input ignores a reply still on the way', async () => {
    const pendingReply = deferred<PlaceSuggestion[]>()
    mockGetPlacePredictions.mockReturnValueOnce(pendingReply.promise)

    const { result } = await renderReady()

    await act(async () => {
      result.current.handleInputChange('Oa')
      vi.advanceTimersByTime(DEBOUNCE_MS)
    })

    await act(async () => {
      result.current.handleInputChange('')
    })
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)

    await act(async () => {
      pendingReply.resolve([suggestion('oasis', 'Oasis')])
    })
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)
  })

  it('selecting a suggestion ignores a reply still on the way', async () => {
    const pendingReply = deferred<PlaceSuggestion[]>()
    mockGetPlacePredictions.mockReturnValueOnce(pendingReply.promise)

    const { result } = await renderReady()

    await act(async () => {
      result.current.handleInputChange('Oa')
      vi.advanceTimersByTime(DEBOUNCE_MS)
    })

    await act(async () => {
      result.current.handleSelect(suggestion('picked', 'Orchard MRT'))
    })
    expect(result.current.query).toBe('Orchard MRT')
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)

    await act(async () => {
      pendingReply.resolve([suggestion('oasis', 'Oasis')])
    })
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)
  })
})
