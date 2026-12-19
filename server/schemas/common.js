export const uuidPattern =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

export const hexColorPattern = '^#[0-9a-fA-F]{6}$';
export const timePattern = '^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$';

export const idParamSchema = {
  type: 'object',
  required: ['id'],
  properties: {
    id: { type: 'string', pattern: uuidPattern },
  },
  additionalProperties: false,
};

export const eventIdParamSchema = {
  type: 'object',
  required: ['eventId'],
  properties: {
    eventId: { type: 'string', pattern: uuidPattern },
  },
  additionalProperties: false,
};
