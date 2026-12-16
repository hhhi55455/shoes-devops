const { calcReadyHours, validate } = require('../../src/rules');

test.each([['standard', 72], ['urgent', 24], ['express', 1]])('срочность %s = %i ч', (level, hours) => {
  expect(calcReadyHours(level)).toBe(hours);
});
test('неизвестную срочность отклоняет', () => {
  expect(() => calcReadyHours('other')).toThrow('неизвестное значение');
});
test('отдаёт все ошибки валидации вместе', () => {
  expect(validate({ client: ' ', item: 'x', pairs: 0, urgency: 'bad' })).toHaveLength(4);
});
test('принимает корректную заявку', () => {
  expect(validate({ client: 'Анна', item: 'Набойки', pairs: 1, urgency: 'express' })).toEqual([]);
});
