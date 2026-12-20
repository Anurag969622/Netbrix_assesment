import { MAX_NOTE_LENGTH, validateTimesheet } from '../validation';

describe('validateTimesheet', () => {
  const validInput = {
    date: '2025-03-12',
    startTime: '09:00',
    endTime: '17:30',
    breakMinutes: '30',
    note: 'Client onboarding',
  };

  it('passes for a normal shift', () => {
    expect(validateTimesheet(validInput)).toEqual({
      valid: true,
      errors: {},
    });
  });

  it('allows 0 break minutes and omitted optional note', () => {
    expect(
      validateTimesheet({
        date: '2024-02-29', // valid leap day
        startTime: '08:00',
        endTime: '12:00',
        breakMinutes: '0',
      })
    ).toEqual({
      valid: true,
      errors: {},
    });

    expect(
      validateTimesheet({
        date: '2024-02-29',
        startTime: '08:00',
        endTime: '12:00',
        breakMinutes: 0,
      })
    ).toEqual({
      valid: true,
      errors: {},
    });
  });

  it('returns clear errors when required fields are empty', () => {
    const result = validateTimesheet({
      date: '',
      startTime: '  ',
      endTime: '',
      breakMinutes: '',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.date).toBeTruthy();
    expect(result.errors.startTime).toBeTruthy();
    expect(result.errors.endTime).toBeTruthy();
    expect(result.errors.breakMinutes).toBeTruthy();
    expect(result.errors.note).toBeUndefined();
  });

  it('rejects impossible dates and non-leap Feb 29', () => {
    const impossible = validateTimesheet({
      ...validInput,
      date: '2025-02-30',
    });
    expect(impossible.valid).toBe(false);
    expect(impossible.errors.date).toBeTruthy();

    const nonLeap = validateTimesheet({
      ...validInput,
      date: '2025-02-29',
    });
    expect(nonLeap.valid).toBe(false);
    expect(nonLeap.errors.date).toBeTruthy();
  });

  it('rejects end == start', () => {
    const result = validateTimesheet({
      ...validInput,
      startTime: '09:00',
      endTime: '09:00',
      breakMinutes: '0',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.endTime).toBeTruthy();
  });

  it('rejects end < start and explains overnight shifts are not supported', () => {
    const result = validateTimesheet({
      ...validInput,
      startTime: '22:00',
      endTime: '06:00',
      breakMinutes: '0',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.endTime?.toLowerCase()).toContain('overnight');
  });

  it('rejects negative, fractional, and non-numeric break values', () => {
    for (const badBreak of ['-5', '15.5', 'abc', -1, 12.5]) {
      const result = validateTimesheet({
        ...validInput,
        breakMinutes: badBreak,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.breakMinutes).toBeTruthy();
    }
  });

  it('rejects break equal to or greater than shift length', () => {
    const equalResult = validateTimesheet({
      ...validInput,
      startTime: '09:00',
      endTime: '10:00',
      breakMinutes: '60',
    });
    expect(equalResult.valid).toBe(false);
    expect(equalResult.errors.breakMinutes).toBeTruthy();

    const greaterResult = validateTimesheet({
      ...validInput,
      startTime: '09:00',
      endTime: '10:00',
      breakMinutes: '75',
    });
    expect(greaterResult.valid).toBe(false);
    expect(greaterResult.errors.breakMinutes).toBeTruthy();
  });

  it('enforces max 200 characters on note', () => {
    const exactMax = validateTimesheet({
      ...validInput,
      note: 'a'.repeat(MAX_NOTE_LENGTH),
    });
    expect(exactMax.valid).toBe(true);

    const tooLong = validateTimesheet({
      ...validInput,
      note: 'a'.repeat(MAX_NOTE_LENGTH + 1),
    });
    expect(tooLong.valid).toBe(false);
    expect(tooLong.errors.note).toBeTruthy();
  });
});
