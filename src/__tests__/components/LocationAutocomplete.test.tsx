import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocationAutocomplete } from '@/components/form/LocationAutocomplete'
import { TripContextSection } from '@/components/form/TripContextSection'
import type { CalculatorInputs } from '@/types/calculator'

// Mock the maps modules
vi.mock('@/lib/maps/autocomplete', () => ({
  getPlacePredictions: vi.fn(() => Promise.resolve([])),
  createSessionToken: vi.fn(() => ({})),
}))
vi.mock('@/lib/maps/loader', () => ({
  loadMapsApi: vi.fn(() => Promise.resolve({})),
}))

const BASE_INPUTS: CalculatorInputs = {
  pickupLocation: '',
  dropoffLocation: '',
  isGrabSaver: false,
  saverDate: '',
  saverTime: '',
  grabFare: 0,
  partySize: 1,
  grabDistanceKm: 0,
  grabEtaMins: 0,
  transitTimeMins: 0,
  transitWalkingMetres: 0,
  transitWaitingMins: 0,
  transitTransfers: 0,
}

function setupUser() {
  return userEvent.setup({ advanceTimers: delay => vi.advanceTimersByTime(delay) })
}

describe('LocationAutocomplete', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the box empty when all text of a chosen place is deleted', async () => {
    const user = setupUser()
    const onClear = vi.fn()
    const Holder = () => {
      const [value, setValue] = useState('Orchard MRT')
      return (
        <LocationAutocomplete
          id="pickup"
          label="Pickup location"
          placeholder="e.g. Orchard MRT"
          value={value}
          onConfirm={setValue}
          onClear={() => {
            onClear()
            setValue('')
          }}
        />
      )
    }
    render(<Holder />)

    const input = screen.getByLabelText('Pickup location')
    expect(input).toHaveValue('Orchard MRT')

    await user.clear(input)

    expect(input).toHaveValue('')
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('does not clear the chosen place while the text is edited but non-empty', async () => {
    const user = setupUser()
    const onClear = vi.fn()
    const Holder = () => {
      const [value, setValue] = useState('Orchard MRT')
      return (
        <LocationAutocomplete
          id="pickup"
          label="Pickup location"
          placeholder="e.g. Orchard MRT"
          value={value}
          onConfirm={setValue}
          onClear={() => {
            onClear()
            setValue('')
          }}
        />
      )
    }
    render(<Holder />)

    const input = screen.getByLabelText('Pickup location')
    await user.type(input, 'x')

    expect(input).toHaveValue('Orchard MRTx')
    expect(onClear).not.toHaveBeenCalled()
  })

  it('resets the box when the parent clears the value externally', async () => {
    const user = setupUser()
    const Holder = () => {
      const [value, setValue] = useState('Orchard MRT')
      return (
        <div>
          <LocationAutocomplete
            id="pickup"
            label="Pickup location"
            placeholder="e.g. Orchard MRT"
            value={value}
            onConfirm={setValue}
            onClear={() => setValue('')}
          />
          <button type="button" onClick={() => setValue('')}>
            parent-clear
          </button>
        </div>
      )
    }
    render(<Holder />)

    const input = screen.getByLabelText('Pickup location')
    await user.type(input, 'x')
    expect(input).toHaveValue('Orchard MRTx')

    await user.click(screen.getByRole('button', { name: 'parent-clear' }))

    expect(input).toHaveValue('')
  })
})

describe('TripContextSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function renderSection(initial: Pick<CalculatorInputs, 'pickupLocation' | 'dropoffLocation'>) {
    const setField = vi.fn()
    const onRouteReady = vi.fn()
    let latestInputs!: CalculatorInputs
    const Holder = () => {
      const [inputs, setInputs] = useState<CalculatorInputs>({ ...BASE_INPUTS, ...initial })
      latestInputs = inputs
      const handleSetField = (field: keyof CalculatorInputs, value: string | number | boolean) => {
        setField(field, value)
        setInputs(prev => ({ ...prev, [field]: value }))
      }
      return (
        <TripContextSection
          inputs={inputs}
          setField={handleSetField}
          onRouteReady={onRouteReady}
          routeStatus="idle"
        />
      )
    }
    render(<Holder />)
    return {
      setField,
      onRouteReady,
      getLatestInputs: () => latestInputs,
    }
  }

  it('clearing the pickup text empties only the pickup in calculator state', async () => {
    const user = setupUser()
    const { setField, onRouteReady, getLatestInputs } = renderSection({
      pickupLocation: 'Orchard MRT',
      dropoffLocation: 'Marina Bay Sands',
    })
    const pickup = screen.getByLabelText('Pickup location')
    const dropoff = screen.getByLabelText('Dropoff location')
    expect(pickup).toHaveValue('Orchard MRT')
    expect(dropoff).toHaveValue('Marina Bay Sands')

    await user.clear(pickup)

    expect(pickup).toHaveValue('')
    expect(setField).toHaveBeenCalledWith('pickupLocation', '')
    expect(getLatestInputs().pickupLocation).toBe('')
    expect(getLatestInputs().dropoffLocation).toBe('Marina Bay Sands')
    expect(dropoff).toHaveValue('Marina Bay Sands')
    expect(onRouteReady).not.toHaveBeenCalled()
  })

  it('clearing the dropoff text empties only the dropoff in calculator state', async () => {
    const user = setupUser()
    const { setField, onRouteReady, getLatestInputs } = renderSection({
      pickupLocation: 'Orchard MRT',
      dropoffLocation: 'Marina Bay Sands',
    })
    const pickup = screen.getByLabelText('Pickup location')
    const dropoff = screen.getByLabelText('Dropoff location')

    await user.clear(dropoff)

    expect(dropoff).toHaveValue('')
    expect(setField).toHaveBeenCalledWith('dropoffLocation', '')
    expect(getLatestInputs().dropoffLocation).toBe('')
    expect(getLatestInputs().pickupLocation).toBe('Orchard MRT')
    expect(pickup).toHaveValue('Orchard MRT')
    expect(onRouteReady).not.toHaveBeenCalled()
  })
})
