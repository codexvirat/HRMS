import { env } from '@/lib/env';

// Hand-written to describe exactly the three real, API-key-authenticated
// endpoints under src/app/api/v1/ — no placeholder/aspirational routes.
// Every field here should be kept in sync by hand when a route changes;
// there's no schema-generation step in this codebase to drift from.

const bearerApiKeySecurity = [{ ApiKeyAuth: [] }];

const errorResponse = {
  description: 'Error envelope',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
};

export function getOpenApiSpec() {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Platform API',
      version: '1.0.0',
      description:
        'API-key-authenticated endpoints for external integrations. Every request must carry ' +
        'an `Authorization: Bearer <key>` header using a key issued under Admin → API Keys ' +
        '(the full key is only ever shown once, at creation).',
    },
    servers: [{ url: env.NEXT_PUBLIC_APP_URL }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'hrms_live_...',
          description: 'An API key issued from Admin → API Keys, sent as a Bearer token.',
        },
      },
    },
    security: bearerApiKeySecurity,
    paths: {
      '/api/v1/ping': {
        get: {
          summary: 'Verify an API key',
          description: 'Confirms an API key is valid and returns the organization it belongs to.',
          responses: {
            '200': {
              description: 'The key is valid',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      data: {
                        type: 'object',
                        properties: {
                          pong: { type: 'boolean', example: true },
                          organization: { type: 'string' },
                          keyName: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
            '401': errorResponse,
          },
        },
      },
      '/api/v1/iot/events': {
        post: {
          summary: 'Report an IoT/device event',
          description:
            'Generic inbound webhook for hardware gateways (biometric readers, door locks, ' +
            'etc.) to log an event against your organization. `payload` is opaque JSON — no ' +
            'vendor-specific parsing is applied.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['source', 'eventType', 'payload'],
                  properties: {
                    source: { type: 'string', example: 'biometric-reader-1' },
                    eventType: { type: 'string', example: 'check_in' },
                    payload: { type: 'object', additionalProperties: true },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Event recorded',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      data: {
                        type: 'object',
                        properties: {
                          id: { type: 'string' },
                          receivedAt: { type: 'string', format: 'date-time' },
                        },
                      },
                    },
                  },
                },
              },
            },
            '400': errorResponse,
            '401': errorResponse,
          },
        },
      },
      '/api/v1/alerts/dispatch': {
        post: {
          summary: 'Send pending alert emails',
          description:
            'Emails any current low-stock/overdue-invoice alerts to the organization’s ' +
            'owner/admin members. Has no built-in schedule — call it from an external cron ' +
            '(e.g. once daily) to automate alerting.',
          responses: {
            '200': {
              description: 'Dispatch attempted (0 or more emails sent)',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      data: {
                        type: 'object',
                        properties: { sentCount: { type: 'integer', example: 2 } },
                      },
                    },
                  },
                },
              },
            },
            '400': errorResponse,
            '401': errorResponse,
            '403': errorResponse,
          },
        },
      },
    },
  };
}
