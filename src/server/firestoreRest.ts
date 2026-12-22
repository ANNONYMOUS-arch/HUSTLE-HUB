import type { FirebaseAppletConfig } from './firebaseAuth.ts';
import { ApiHttpError } from './app.ts';

export const FIRESTORE_MAX_COMMIT_WRITES = 500;

type FirestoreValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { referenceValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocumentResponse {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export interface FirestoreQueryFilter {
  field: string;
  op?: 'EQUAL' | 'NOT_EQUAL' | 'IN' | 'NOT_IN' | 'GREATER_THAN' | 'LESS_THAN';
  value: unknown;
}

export interface FirestoreQueryOptions {
  collectionId: string;
  filters?: FirestoreQueryFilter[];
  orderByField?: string;
  orderDirection?: 'ASCENDING' | 'DESCENDING';
  startAfter?: unknown[];
  limit?: number;
}

export interface FirestoreDocWithMeta {
  data: Record<string, unknown>;
  updateTime: string;
}

export interface FirestoreClient {
  getDoc: (docPath: string, idToken?: string) => Promise<Record<string, unknown> | null>;
  getDocWithMeta?: (docPath: string, idToken?: string) => Promise<FirestoreDocWithMeta | null>;
  createDoc: (docPath: string, data: Record<string, unknown>, idToken?: string) => Promise<void>;
  updateDocFields: (
    docPath: string,
    data: Record<string, unknown>,
    idToken?: string,
  ) => Promise<void>;
  deleteDoc: (docPath: string, idToken?: string) => Promise<void>;
  commitWrites: (writes: FirestoreCommitWrite[], idToken?: string) => Promise<void>;
  runQuery: (
    query: FirestoreQueryOptions,
    idToken?: string,
  ) => Promise<Array<{ id: string; data: Record<string, unknown> }>>;
}

export interface FirestoreCommitWrite {
  type: 'create' | 'update' | 'upsert' | 'delete';
  docPath: string;
  data?: Record<string, unknown>;
  updateFields?: string[];
  serverTimestamps?: Array<'createdAt' | 'updatedAt'>;
  expectedUpdateTime?: string;
}

function encodeValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => encodeValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('referenceValue' in val) return val.referenceValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return null;
}

function encodeFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = encodeValue(v);
    }
  }
  return fields;
}

function decodeDocument(doc: FirestoreDocumentResponse): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeValue(v);
  }
  return out;
}

export function createFirestoreRestClient(config: FirebaseAppletConfig): FirestoreClient {
  const dbRoot = `projects/${config.projectId}/databases/${config.firestoreDatabaseId}/documents`;
  const baseUrl = `https://firestore.googleapis.com/v1/${dbRoot}`;

  const buildHeaders = (idToken?: string): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    return headers;
  };

  const parseError = async (res: Response): Promise<never> => {
    let detail = `Firestore request failed (${res.status})`;
    let rpcStatus = '';
    try {
      const json = (await res.json()) as { error?: { message?: string; status?: string } };
      if (json.error?.message) {
        detail = json.error.message;
      }
      if (json.error?.status) {
        rpcStatus = json.error.status;
      }
    } catch {
      // ignore parse failure
    }
    if (res.status === 403) {
      throw new ApiHttpError(403, 'FIRESTORE_PERMISSION_DENIED', detail);
    }
    if (
      res.status === 409 ||
      rpcStatus === 'ABORTED' ||
      rpcStatus === 'FAILED_PRECONDITION' ||
      rpcStatus === 'ALREADY_EXISTS'
    ) {
      throw new ApiHttpError(409, 'FIRESTORE_CONFLICT', detail);
    }
    if (
      res.status === 429 ||
      rpcStatus === 'RESOURCE_EXHAUSTED'
    ) {
      throw new ApiHttpError(429, 'FIRESTORE_RATE_LIMITED', detail);
    }
    if (
      res.status === 503 ||
      res.status === 504 ||
      rpcStatus === 'UNAVAILABLE' ||
      rpcStatus === 'DEADLINE_EXCEEDED'
    ) {
      throw new ApiHttpError(503, 'FIRESTORE_UNAVAILABLE', detail);
    }
    throw new ApiHttpError(res.status >= 500 ? 502 : 400, 'FIRESTORE_ERROR', detail);
  };

  const commitWrites = async (writes: FirestoreCommitWrite[], idToken?: string): Promise<void> => {
    if (writes.length === 0) {
      return;
    }
    if (writes.length > FIRESTORE_MAX_COMMIT_WRITES) {
      throw new ApiHttpError(
        400,
        'FIRESTORE_BATCH_LIMIT_EXCEEDED',
        `Firestore commit exceeds maximum of ${FIRESTORE_MAX_COMMIT_WRITES} writes (got ${writes.length}). Chunk writes before committing.`,
      );
    }
    const formattedWrites = writes.map((w) => {
      const fullName = `${dbRoot}/${w.docPath}`;
      if (w.type === 'delete') {
        const delObj: Record<string, unknown> = { delete: fullName };
        if (w.expectedUpdateTime) {
          delObj.currentDocument = { updateTime: w.expectedUpdateTime };
        }
        return delObj;
      }

      const writeObj: Record<string, unknown> = {
        update: {
          name: fullName,
          fields: encodeFields(w.data ?? {}),
        },
      };

      if (w.expectedUpdateTime) {
        writeObj.currentDocument = { updateTime: w.expectedUpdateTime };
      } else if (w.type === 'create') {
        writeObj.currentDocument = { exists: false };
      } else if (w.type === 'update') {
        writeObj.currentDocument = { exists: true };
      }

      if (w.updateFields && w.updateFields.length > 0) {
        writeObj.updateMask = { fieldPaths: w.updateFields };
      }

      if (w.serverTimestamps && w.serverTimestamps.length > 0) {
        writeObj.updateTransforms = w.serverTimestamps.map((fieldPath) => ({
          fieldPath,
          setToServerValue: 'REQUEST_TIME',
        }));
      }

      return writeObj;
    });

    const res = await fetch(`https://firestore.googleapis.com/v1/${dbRoot}:commit`, {
      method: 'POST',
      headers: buildHeaders(idToken),
      body: JSON.stringify({ writes: formattedWrites }),
    });

    if (!res.ok) {
      await parseError(res);
    }
  };

  const getDocWithMeta = async (
    docPath: string,
    idToken?: string,
  ): Promise<FirestoreDocWithMeta | null> => {
    const headers: Record<string, string> = idToken ? { Authorization: `Bearer ${idToken}` } : {};
    const res = await fetch(`${baseUrl}/${docPath}`, {
      method: 'GET',
      headers,
    });
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      await parseError(res);
    }
    const doc = (await res.json()) as FirestoreDocumentResponse;
    return {
      data: decodeDocument(doc),
      updateTime: doc.updateTime || '',
    };
  };

  return {
    async getDoc(docPath: string, idToken?: string): Promise<Record<string, unknown> | null> {
      const result = await getDocWithMeta(docPath, idToken);
      return result ? result.data : null;
    },
    getDocWithMeta,

    async createDoc(
      docPath: string,
      data: Record<string, unknown>,
      idToken?: string,
    ): Promise<void> {
      await commitWrites(
        [
          {
            type: 'create',
            docPath,
            data,
            serverTimestamps: ['createdAt', 'updatedAt'],
          },
        ],
        idToken,
      );
    },

    async updateDocFields(
      docPath: string,
      data: Record<string, unknown>,
      idToken?: string,
    ): Promise<void> {
      await commitWrites(
        [
          {
            type: 'update',
            docPath,
            data,
            updateFields: Object.keys(data),
            serverTimestamps: ['updatedAt'],
          },
        ],
        idToken,
      );
    },

    async deleteDoc(docPath: string, idToken?: string): Promise<void> {
      await commitWrites([{ type: 'delete', docPath }], idToken);
    },

    commitWrites,

    async runQuery(
      query: FirestoreQueryOptions,
      idToken?: string,
    ): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
      const structuredQuery: Record<string, unknown> = {
        from: [{ collectionId: query.collectionId }],
      };

      if (query.filters && query.filters.length > 0) {
        const fieldFilters = query.filters.map((f) => ({
          fieldFilter: {
            field: { fieldPath: f.field },
            op: f.op ?? 'EQUAL',
            value: encodeValue(f.value),
          },
        }));
        structuredQuery.where =
          fieldFilters.length === 1
            ? fieldFilters[0]
            : { compositeFilter: { op: 'AND', filters: fieldFilters } };
      }

      if (query.orderByField) {
        structuredQuery.orderBy = [
          {
            field: { fieldPath: query.orderByField },
            direction: query.orderDirection ?? 'DESCENDING',
          },
        ];
      }

      if (query.startAfter && query.startAfter.length > 0) {
        const cursorValues = query.startAfter.map((cursorVal, idx) => {
          if (idx === 0 && query.orderByField === '__name__' && typeof cursorVal === 'string') {
            const fullRef = cursorVal.includes('/')
              ? cursorVal
              : `${dbRoot}/${query.collectionId}/${cursorVal}`;
            return { referenceValue: fullRef };
          }
          return encodeValue(cursorVal);
        });
        structuredQuery.startAt = {
          before: false,
          values: cursorValues,
        };
      }

      if (query.limit && query.limit > 0) {
        structuredQuery.limit = query.limit;
      }

      const res = await fetch(`https://firestore.googleapis.com/v1/${dbRoot}:runQuery`, {
        method: 'POST',
        headers: buildHeaders(idToken),
        body: JSON.stringify({ structuredQuery }),
      });

      if (!res.ok) {
        await parseError(res);
      }

      const rows = (await res.json()) as Array<{ document?: FirestoreDocumentResponse }>;
      const results: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const row of rows) {
        if (row.document && row.document.name) {
          const id = row.document.name.split('/').pop() || '';
          results.push({ id, data: decodeDocument(row.document) });
        }
      }
      return results;
    },
  };
}
