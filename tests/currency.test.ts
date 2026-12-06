import { describe, it, expect } from 'vitest'
import {
  toStripeUnitAmount,
  fromStripeUnitAmount,
  getCurrencyFractionDigits,
  getCurrencyStep,
  isValidCurrencyAmount,
} from '@/lib/currency'
import { formatCurrency } from '@/lib/utils'

describe('currency helpers', () => {
  it('converts standard 2-decimal currencies to and from smallest units', () => {
    expect(toStripeUnitAmount(125.5, 'USD')).toBe(12550)
    expect(fromStripeUnitAmount(12550, 'usd')).toBe(125.5)
    expect(getCurrencyFractionDigits('EUR')).toBe(2)
    expect(getCurrencyStep('USD')).toBe('0.01')
  })

  it('handles zero-decimal currencies like JPY without multiplying by 100', () => {
    expect(toStripeUnitAmount(5000, 'JPY')).toBe(5000)
    expect(fromStripeUnitAmount(5000, 'jpy')).toBe(5000)
    expect(getCurrencyFractionDigits('JPY')).toBe(0)
    expect(getCurrencyStep('JPY')).toBe('1')
    expect(formatCurrency(5000, 'JPY')).toBe('¥5,000')
  })

  it('handles three-decimal currencies properly', () => {
    expect(toStripeUnitAmount(1.234, 'BHD')).toBe(1234)
    expect(fromStripeUnitAmount(1234, 'bhd')).toBe(1.234)
    expect(getCurrencyFractionDigits('BHD')).toBe(3)
    expect(getCurrencyStep('BHD')).toBe('0.001')
  })

  it('validates decimal precision per currency', () => {
    expect(isValidCurrencyAmount(5000, 'JPY')).toBe(true)
    expect(isValidCurrencyAmount(5000.5, 'JPY')).toBe(false)
    expect(isValidCurrencyAmount(10.25, 'USD')).toBe(true)
    expect(isValidCurrencyAmount(10.255, 'USD')).toBe(false)
    expect(isValidCurrencyAmount(1.234, 'BHD')).toBe(true)
    expect(isValidCurrencyAmount(0, 'USD')).toBe(false)
  })
})
