import { MAX_MESSAGE_LENGTH, validateMessageBody } from '../messages'

describe('validateMessageBody', () => {
  it('retire les espaces autour', () => {
    expect(validateMessageBody('  Salut  ')).toBe('Salut')
  })

  it('refuse un message vide', () => {
    expect(() => validateMessageBody('   ')).toThrow('vide')
  })

  it('refuse un message trop long', () => {
    expect(() => validateMessageBody('a'.repeat(MAX_MESSAGE_LENGTH + 1))).toThrow(String(MAX_MESSAGE_LENGTH))
  })
})
