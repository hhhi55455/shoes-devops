const LEVELS = Object.freeze({ standard: 72, urgent: 24, express: 1 });

function calcReadyHours(level) {
  if (typeof level !== 'string' || !Object.hasOwn(LEVELS, level)) {
    throw new Error('неизвестное значение urgency: ' + String(level));
  }
  return LEVELS[level];
}

function validate(body = {}) {
  const errors = [];
  if (typeof body.client !== 'string' || body.client.trim().length < 2) {
    errors.push('client: клиент, не меньше 2 символов');
  }
  if (typeof body.item !== 'string' || body.item.trim().length < 2) {
    errors.push('item: работа, не меньше 2 символов');
  }
  if (!Number.isInteger(body.pairs) || body.pairs <= 0 || body.pairs > 2147483647) {
    errors.push('pairs: целое положительное число (до 2147483647)');
  }
  if (typeof body.urgency !== 'string' || !Object.hasOwn(LEVELS, body.urgency)) {
    errors.push('urgency: одно из ' + Object.keys(LEVELS).join(', '));
  }
  return errors;
}

module.exports = { LEVELS, calcReadyHours, validate };
