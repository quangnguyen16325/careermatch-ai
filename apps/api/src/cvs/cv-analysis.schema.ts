import type { SchemaObject } from '@nestjs/swagger';
const skill: SchemaObject = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    evidence: { type: 'string' },
  },
  required: ['name', 'confidence', 'evidence'],
};
const strings: SchemaObject = {
  type: 'array',
  items: { type: 'string' },
  maxItems: 20,
};
const nullableString: SchemaObject = { type: 'string', nullable: true };
export const analysisResponseSchema: SchemaObject = {
  type: 'object',
  required: [
    'id',
    'cvId',
    'status',
    'provider',
    'model',
    'modelVersion',
    'promptVersion',
    'parserVersion',
    'result',
    'catalogSkills',
    'errorCode',
    'createdAt',
    'startedAt',
    'completedAt',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    cvId: { type: 'string', format: 'uuid' },
    status: {
      type: 'string',
      enum: ['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED'],
    },
    provider: { type: 'string', enum: ['mock', 'gemini', 'groq'] },
    model: { type: 'string' },
    modelVersion: nullableString,
    promptVersion: nullableString,
    parserVersion: nullableString,
    result: {
      type: 'object',
      nullable: true,
      properties: {
        skills: { type: 'array', maxItems: 100, items: skill },
        education: strings,
        experience: strings,
        projects: strings,
        certificates: strings,
        careerGoal: nullableString,
      },
    },
    catalogSkills: {
      type: 'array',
      items: {
        ...skill,
        properties: {
          ...skill.properties,
          skillId: { type: 'string', format: 'uuid' },
        },
      },
    },
    errorCode: nullableString,
    createdAt: { type: 'string', format: 'date-time' },
    startedAt: { type: 'string', format: 'date-time', nullable: true },
    completedAt: { type: 'string', format: 'date-time', nullable: true },
  },
};
