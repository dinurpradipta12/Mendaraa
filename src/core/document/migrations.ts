import {
  CURRENT_SCHEMA_VERSION,
  InvitationDocumentSchema,
  type InvitationDocument,
} from './schema';

export function migrateDocument(raw: unknown): InvitationDocument {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid document payload: expected an object');
  }

  const candidate = { ...(raw as Record<string, unknown>) };
  const version = typeof candidate.schemaVersion === 'number' ? candidate.schemaVersion : 1;

  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported document schema version ${version}. Current supported version is ${CURRENT_SCHEMA_VERSION}.`
    );
  }

  // Future sequential migrations (v1 -> v2 -> ...) hook in here cleanly.
  candidate.schemaVersion = CURRENT_SCHEMA_VERSION;
  return InvitationDocumentSchema.parse(candidate);
}
