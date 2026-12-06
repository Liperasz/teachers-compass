import { parseRegistrationPeriod } from '../src/sources/registration-period';

describe('parseRegistrationPeriod', () => {

  it('lê uma data só como fim', () => {
    expect(parseRegistrationPeriod('04/01/2027')).toEqual({ start: null, end: '2027-01-04' });
  });

  it('lê período completo', () => {
    expect(parseRegistrationPeriod('16/12/2026 a 18/01/2027')).toEqual({ start: '2026-12-16', end: '2027-01-18' });
  });

  it('completa o início só com o dia', () => {
    expect(parseRegistrationPeriod('07 a 11/12/2026')).toEqual({ start: '2026-12-07', end: '2026-12-11' });
  });

  it('volta um ano quando o período passa da virada', () => {
    expect(parseRegistrationPeriod('20/12 a 10/01/2027')).toEqual({ start: '2026-12-20', end: '2027-01-10' });
  });

  it('entende prorrogação e reabertura', () => {
    expect(parseRegistrationPeriod('Prorrogado até 15/12/2026').end).toBe('2026-12-15');
    expect(parseRegistrationPeriod('Reabertura de 01/12/2026 a 09/12/2026')).toEqual({ start: '2026-12-01', end: '2026-12-09' });
  });

  it('sem data completa não inventa prazo', () => {
    expect(parseRegistrationPeriod('A definir')).toEqual({ start: null, end: null });
  });
});
