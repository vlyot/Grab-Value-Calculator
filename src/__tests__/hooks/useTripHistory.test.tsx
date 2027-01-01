import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTripHistory } from '@/hooks/useTripHistory'
import { saveHistory } from '@/lib/history'
import type { CalculatorInputs, ScoreResult } from '@/types/calculator'

const inputs: CalculatorInputs = {
  pickupLocation: 'A',
  dropoffLocation: 'B',
  isGrabSaver: false,
  saverDate: '',
  saverTime: '',
  grabFare: 10,
  partySize: 1,
  grabDistanceKm: 4,
  grabEtaMins: 12,
  transitTimeMins: 25,
  transitWalkingMetres: 300,
  transitWaitingMins: 5,
  transitTransfers: 1,
}

const scoreResult: ScoreResult = {
  finalScore: 72.5,
  band: { label: 'Good value', variant: 'good' },
  effort: { score: 80, subScores: {} },
  cost: { score: 65, subScores: {} },
  time: { score: 70, subScores: {} },
  derived: { farePerKm: 2.5, perPersonCost: 10, farePerMinute: 0.83, timeSavedMins: 13 },
}

describe('useTripHistory', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('treats a null stored history as empty', () => {
    localStorage.setItem('grab-history', 'null')
    const { result } = renderHook(() => useTripHistory())
    expect(result.current.history).toEqual([])
  })

  it('treats a non-list stored history as empty', () => {
    localStorage.setItem('grab-history', JSON.stringify({ foo: 'bar' }))
    const { result } = renderHook(() => useTripHistory())
    expect(result.current.history).toEqual([])
  })

  it('loads valid stored history', () => {
    const entry = { id: '1', timestamp: 1000, inputs, finalScore: 72.5, bandLabel: 'Good value' }
    saveHistory([entry])
    const { result } = renderHook(() => useTripHistory())
    expect(result.current.history).toEqual([entry])
  })

  it('adds an entry even when stored history is null', () => {
    localStorage.setItem('grab-history', 'null')
    const { result } = renderHook(() => useTripHistory())
    act(() => {
      result.current.addEntry(inputs, scoreResult)
    })
    expect(result.current.history).toHaveLength(1)
  })
})
