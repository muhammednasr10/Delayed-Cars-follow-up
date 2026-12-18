import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LanguageProvider } from '../../i18n/LanguageContext'
import type { VehicleModel } from '../../Types/settings'
import { DefectTypeSearch, FollowUpVinField, ModelSearchSelect, assemblyStationForPart, followUpModelTree } from './followUpFormFields'
import { followUpVehicleCount, followUpVinSlots } from '../../Utils/qualityFollowUpSheet'

function model(
  overrides: Partial<VehicleModel> & Pick<VehicleModel, 'id' | 'name' | 'model_kind'>
): VehicleModel {
  return {
    is_active: true,
    parent_model_id: null,
    parent_company: null,
    agency: null,
    ...overrides
  }
}

const catalog = [
  model({ id: 'f-t4', name: 'T4', model_kind: 'family' }),
  model({ id: 'l', name: 'T4-PRO L', model_kind: 'variant', parent_model_id: 'f-t4' }),
  model({ id: 'c', name: 'T4-PRO C', model_kind: 'variant', parent_model_id: 'f-t4' }),
  model({ id: 'off', name: 'T4-OLD', model_kind: 'variant', parent_model_id: 'f-t4', is_active: false }),
  model({ id: 'ks', name: 'KS1', model_kind: 'variant' })
]

function Harness() {
  const [value, setValue] = useState('')
  return (
    <LanguageProvider>
      <ModelSearchSelect models={catalog} allLabel="كل الموديلات" emptyLabel="فاضي" value={value} onChange={setValue} />
    </LanguageProvider>
  )
}

describe('assemblyStationForPart', () => {
  it('matches the assembly list from the part station code', () => {
    const label = assemblyStationForPart(['PBS-01 · قفل رنك', 'PBS-02 · جوانات الأبواب'], {
      stationNumber: 'PBS01',
      stationName: 'قفل رنك',
      stationCodeText: ''
    })
    expect(label).toBe('PBS-01 · قفل رنك')
  })
})

describe('followUpModelTree', () => {
  it('nests active branches under the parent and keeps orphans at the top level', () => {
    expect(followUpModelTree(catalog)).toEqual([
      { id: 'ks', name: 'KS1', children: [] },
      {
        id: 'f-t4',
        name: 'T4',
        children: [
          { id: 'c', name: 'T4-PRO C' },
          { id: 'l', name: 'T4-PRO L' }
        ]
      }
    ])
  })
})

describe('ModelSearchSelect', () => {
  it('selects a branch, selects the whole parent, then clears back to all models', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: /الموديلات الفرعية/ }))
    await user.click(screen.getByRole('button', { name: 'T4-PRO L' }))
    expect(screen.getByRole('button', { name: 'T4-PRO L' })).toHaveClass('text-cyan-200')
    expect(screen.getByRole('button', { name: 'T4-PRO C' })).not.toHaveClass('text-cyan-200')
    expect(screen.getByRole('button', { name: 'T41/2' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'T41/2' }))
    expect(screen.getByRole('button', { name: 'T4-PRO C' })).toHaveClass('text-cyan-200')
    expect(screen.getByRole('button', { name: 'T42/2' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'T4-PRO L' }))
    expect(screen.getByRole('button', { name: 'T4-PRO L' })).not.toHaveClass('text-cyan-200')
    expect(screen.getByRole('button', { name: 'T4-PRO C' })).toHaveClass('text-cyan-200')

    await user.click(screen.getByRole('button', { name: 'كل الموديلات' }))
    expect(screen.getByRole('button', { name: 'T4-PRO C' })).not.toHaveClass('text-cyan-200')
    expect(screen.getByRole('button', { name: 'كل الموديلات' })).toHaveClass('text-cyan-200')
  })
})

function DefectHarness() {
  const [types, setTypes] = useState(['خدش'])
  const [value, setValue] = useState('')
  return (
    <LanguageProvider>
      <DefectTypeSearch
        types={types}
        value={value}
        onChange={setValue}
        onAdd={name => setTypes(current => (current.some(type => type.toLowerCase() === name.toLowerCase()) ? current : [...current, name]))}
        onRemove={name => setTypes(current => current.filter(type => type.toLowerCase() !== name.toLowerCase()))}
      />
      <p>المختار: {value}</p>
    </LanguageProvider>
  )
}

describe('follow-up chassis count', () => {
  it('keeps the car count when a chassis box is still empty, and reads older comma text', () => {
    expect(followUpVinSlots({ vinList: ['2563', '', '2564'], vehicleCount: 3 })).toEqual(['2563', '', '2564'])
    expect(followUpVehicleCount({ vinList: ['2563', '', '2564'], vehicleCount: 3 })).toBe(3)
    expect(followUpVehicleCount({ vins: '2563، 2564' })).toBe(2)
  })

  it('opens one chassis box per car from the count', async () => {
    const user = userEvent.setup()
    const seen: string[][] = []
    function Harness() {
      const [vins, setVins] = useState<string[]>([])
      return (
        <LanguageProvider>
          <FollowUpVinField
            vins={vins}
            onChange={next => {
              seen.push(next)
              setVins(next)
            }}
          />
        </LanguageProvider>
      )
    }
    render(<Harness />)
    await user.type(screen.getByPlaceholderText('4 أرقام'), '2563')
    expect(seen[seen.length - 1]).toEqual(['2563'])
    await user.click(screen.getByRole('button', { name: 'أرقام الشاسيه' }))
    const count = screen.getByLabelText('عدد السيارات')
    await user.clear(count)
    await user.type(count, '2')
    expect(screen.getByLabelText('شاسيه 1')).toHaveValue('2563')
    expect(screen.getByLabelText('شاسيه 2')).toHaveValue('')
    expect(seen[seen.length - 1]).toEqual(['2563', ''])
    expect(screen.getByDisplayValue('عدد السيارات 2')).toBeInTheDocument()
  })
})

describe('DefectTypeSearch', () => {
  it('opens a catalog from + and only selects types that are in that list', async () => {
    const user = userEvent.setup()
    render(<DefectHarness />)

    await user.type(screen.getByPlaceholderText('ابحث عن نوع العيب'), 'ضبط يدوي')
    expect(screen.getByText('المختار:')).toBeInTheDocument()
    expect(screen.queryByText('المختار: ضبط يدوي')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'أضف نوع عيب' }))
    expect(screen.getByRole('heading', { name: 'أنواع العيوب' })).toBeInTheDocument()
    expect(screen.getByText('خدش')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('أضف نوع عيب')).toHaveValue('ضبط يدوي')

    await user.click(screen.getByRole('button', { name: 'إضافة' }))
    expect(screen.getByRole('button', { name: 'حذف ضبط يدوي' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'إغلاق' }))
    const search = screen.getByPlaceholderText('ابحث عن نوع العيب')
    await user.clear(search)
    await user.type(search, 'ضبط')
    await user.click(screen.getByRole('button', { name: 'ضبط يدوي' }))
    expect(screen.getByText('المختار: ضبط يدوي')).toBeInTheDocument()
  })
})
