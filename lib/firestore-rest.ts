/**
 * Minimal, zero-dependency Firestore REST API client authenticated via a
 * Google Cloud Service Account RS256 JWT (Web Crypto API).
 *
 * Works identically on Cloudflare Workers, Edge, and Node.js runtimes —
 * avoiding gRPC / protobufjs / `new Function()` incompatibilities.
 *
 * Also supports local testing via FIRESTORE_EMULATOR_HOST (no auth token required).
 */

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export interface FirestoreDocumentRaw {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export type PlainObject = Record<string, unknown>;

export interface DecodedDoc {
  id: string;
  path: string;
  data: PlainObject;
}

export interface FirestoreConfig {
  projectId: string;
  clientEmail?: string;
  privateKey?: string;
  emulatorHost?: string;
}

export const MAX_BATCH_WRITES = 400; // safely under Firestore's 500-write batch limit

const TOKEN_SCOPE = 'https://www.googleapis.com/auth/datastore';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

let cachedToken: { token: string; expiresAtSec: number; cacheKey: string } | null = null;

export function getFirestoreConfig():
  | { configured: true; config: FirestoreConfig }
  | { configured: false; reason: string } {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();

  if (!projectId) {
    return {
      configured: false,
      reason: 'Firestore is not configured (set FIREBASE_PROJECT_ID).',
    };
  }

  if (emulatorHost) {
    return { configured: true, config: { projectId, emulatorHost } };
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();

  if (!clientEmail || !privateKey) {
    return {
      configured: false,
      reason:
        'Firestore service account credentials are not configured (set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY).',
    };
  }

  return {
    configured: true,
    config: { projectId, clientEmail, privateKey },
  };
}

function base64UrlEncodeString(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return base64UrlEncodeBytes(bytes);
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function createServiceAccountJwt(
  clientEmail: string,
  privateKeyPem: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const header = base64UrlEncodeString(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncodeString(
    JSON.stringify({
      iss: clientEmail,
      scope: TOKEN_SCOPE,
      aud: TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );
  const signingInput = `${header}.${claim}`;
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sig))}`;
}

async function getAccessToken(config: FirestoreConfig): Promise<string | null> {
  if (config.emulatorHost) return null;
  if (!config.clientEmail || !config.privateKey) {
    throw new Error('Missing Firestore service account credentials');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const cacheKey = `${config.projectId}:${config.clientEmail}`;
  if (cachedToken && cachedToken.cacheKey === cacheKey && cachedToken.expiresAtSec - 120 > nowSec) {
    return cachedToken.token;
  }

  const assertion = await createServiceAccountJwt(config.clientEmail, config.privateKey, nowSec);
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to obtain GCP access token (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: json.access_token,
    expiresAtSec: nowSec + (json.expires_in ?? 3600),
    cacheKey,
  };
  return json.access_token;
}

function getBaseUrl(config: FirestoreConfig): string {
  const root = config.emulatorHost
    ? `http://${config.emulatorHost.replace(/^https?:\/\//, '')}`
    : 'https://firestore.googleapis.com';
  return `${root}/v1/projects/${config.projectId}/databases/(default)/documents`;
}

function getDocFullName(config: FirestoreConfig, relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `projects/${config.projectId}/databases/(default)/documents/${clean}`;
}

export function encodeFirestoreValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  if (typeof value === 'number') {
    if (Number.isInteger(value) && Number.isSafeInteger(value)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map(item => encodeFirestoreValue(item)),
      },
    };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function decodeFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value) return undefined;
  if ('nullValue' in value) return null;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('stringValue' in value) return value.stringValue;
  if ('arrayValue' in value) {
    return (value.arrayValue.values ?? []).map(decodeFirestoreValue);
  }
  if ('mapValue' in value) {
    const out: PlainObject = {};
    for (const [k, v] of Object.entries(value.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function encodeFields(data: PlainObject): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = encodeFirestoreValue(v);
    }
  }
  return fields;
}

export function decodeDocument(raw: FirestoreDocumentRaw): DecodedDoc {
  const segments = raw.name.split('/');
  const id = segments[segments.length - 1] || '';
  const docsIdx = raw.name.indexOf('/documents/');
  const path = docsIdx !== -1 ? raw.name.slice(docsIdx + '/documents/'.length) : raw.name;
  const data: PlainObject = {};
  for (const [k, v] of Object.entries(raw.fields ?? {})) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, path, data };
}

async function firestoreFetch(
  config: FirestoreConfig,
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAccessToken(config);
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, { ...init, headers });
}

export async function getDocument(
  config: FirestoreConfig,
  relativePath: string,
): Promise<DecodedDoc | null> {
  const url = `${getBaseUrl(config)}/${relativePath.replace(/^\/+/, '')}`;
  const res = await firestoreFetch(config, url, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Firestore GET failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  const raw = (await res.json()) as FirestoreDocumentRaw;
  return decodeDocument(raw);
}

export async function listCollection(
  config: FirestoreConfig,
  collectionPath: string,
  options: { pageSize?: number; pageToken?: string; orderBy?: string } = {},
): Promise<{ docs: DecodedDoc[]; nextPageToken?: string }> {
  const params = new URLSearchParams();
  if (options.pageSize) params.set('pageSize', String(options.pageSize));
  if (options.pageToken) params.set('pageToken', options.pageToken);
  if (options.orderBy) params.set('orderBy', options.orderBy);

  const queryStr = params.toString();
  const url = `${getBaseUrl(config)}/${collectionPath.replace(/^\/+/, '')}${queryStr ? `?${queryStr}` : ''}`;
  const res = await firestoreFetch(config, url, { method: 'GET' });
  if (res.status === 404) return { docs: [] };
  if (!res.ok) {
    throw new Error(`Firestore LIST failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as {
    documents?: FirestoreDocumentRaw[];
    nextPageToken?: string;
  };
  return {
    docs: (json.documents ?? []).map(decodeDocument),
    nextPageToken: json.nextPageToken,
  };
}

export async function listAllInCollection(
  config: FirestoreConfig,
  collectionPath: string,
  options: { pageSize?: number; orderBy?: string; maxDocs?: number } = {},
): Promise<DecodedDoc[]> {
  const all: DecodedDoc[] = [];
  let pageToken: string | undefined;
  const pageSize = options.pageSize ?? 200;
  const maxDocs = options.maxDocs ?? 5000;

  do {
    const res = await listCollection(config, collectionPath, {
      pageSize,
      pageToken,
      orderBy: options.orderBy,
    });
    all.push(...res.docs);
    pageToken = res.nextPageToken;
    if (all.length >= maxDocs) break;
  } while (pageToken);

  return all.slice(0, maxDocs);
}

export async function createDocument(
  config: FirestoreConfig,
  collectionPath: string,
  data: PlainObject,
  documentId?: string,
): Promise<DecodedDoc> {
  const params = new URLSearchParams();
  if (documentId) params.set('documentId', documentId);
  const queryStr = params.toString();
  const url = `${getBaseUrl(config)}/${collectionPath.replace(/^\/+/, '')}${queryStr ? `?${queryStr}` : ''}`;

  const res = await firestoreFetch(config, url, {
    method: 'POST',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) {
    throw new Error(`Firestore CREATE failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  return decodeDocument((await res.json()) as FirestoreDocumentRaw);
}

export async function setDocument(
  config: FirestoreConfig,
  relativePath: string,
  data: PlainObject,
): Promise<DecodedDoc> {
  const url = `${getBaseUrl(config)}/${relativePath.replace(/^\/+/, '')}`;
  const res = await firestoreFetch(config, url, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) {
    throw new Error(`Firestore SET failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  return decodeDocument((await res.json()) as FirestoreDocumentRaw);
}

export async function patchDocument(
  config: FirestoreConfig,
  relativePath: string,
  fieldsToUpdate: PlainObject,
): Promise<DecodedDoc> {
  const keys = Object.keys(fieldsToUpdate).filter(k => fieldsToUpdate[k] !== undefined);
  const params = new URLSearchParams();
  for (const key of keys) {
    params.append('updateMask.fieldPaths', key);
  }
  const url = `${getBaseUrl(config)}/${relativePath.replace(/^\/+/, '')}?${params.toString()}`;
  const res = await firestoreFetch(config, url, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(fieldsToUpdate) }),
  });
  if (!res.ok) {
    throw new Error(`Firestore PATCH failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  return decodeDocument((await res.json()) as FirestoreDocumentRaw);
}

export async function deleteDocument(
  config: FirestoreConfig,
  relativePath: string,
): Promise<void> {
  const url = `${getBaseUrl(config)}/${relativePath.replace(/^\/+/, '')}`;
  const res = await firestoreFetch(config, url, { method: 'DELETE' });
  if (res.status === 404) return;
  if (!res.ok) {
    throw new Error(`Firestore DELETE failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
}

export interface QueryFilter {
  field: string;
  op: 'EQUAL' | 'NOT_EQUAL' | 'LESS_THAN' | 'GREATER_THAN' | 'ARRAY_CONTAINS';
  value: unknown;
}

export async function runQuery(
  config: FirestoreConfig,
  parentPath: string,
  spec: {
    collectionId: string;
    filters?: QueryFilter[];
    orderBy?: { field: string; direction: 'ASCENDING' | 'DESCENDING' };
    limit?: number;
    selectFields?: string[];
  },
): Promise<DecodedDoc[]> {
  const cleanParent = parentPath.replace(/^\/+|\/+$/g, '');
  const base = getBaseUrl(config);
  const url = `${base}${cleanParent ? `/${cleanParent}` : ''}:runQuery`;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: spec.collectionId }],
  };

  if (spec.selectFields?.length) {
    structuredQuery.select = {
      fields: spec.selectFields.map(fieldPath => ({ fieldPath })),
    };
  }

  if (spec.filters?.length) {
    const fieldFilters = spec.filters.map(f => ({
      fieldFilter: {
        field: { fieldPath: f.field },
        op: f.op,
        value: encodeFirestoreValue(f.value),
      },
    }));
    structuredQuery.where =
      fieldFilters.length === 1
        ? fieldFilters[0]
        : { compositeFilter: { op: 'AND', filters: fieldFilters } };
  }

  if (spec.orderBy) {
    structuredQuery.orderBy = [
      {
        field: { fieldPath: spec.orderBy.field },
        direction: spec.orderBy.direction,
      },
    ];
  }

  if (spec.limit !== undefined) {
    structuredQuery.limit = spec.limit;
  }

  const res = await firestoreFetch(config, url, {
    method: 'POST',
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    throw new Error(`Firestore QUERY failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }

  const rows = (await res.json()) as Array<{ document?: FirestoreDocumentRaw }>;
  return rows.filter(r => r.document).map(r => decodeDocument(r.document!));
}

export type BatchWriteOp =
  | { type: 'set'; path: string; data: PlainObject }
  | { type: 'patch'; path: string; data: PlainObject }
  | { type: 'delete'; path: string };

export function chunkBatchOps<T>(items: T[], size: number = MAX_BATCH_WRITES): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function commitBatch(
  config: FirestoreConfig,
  operations: BatchWriteOp[],
): Promise<void> {
  if (operations.length === 0) return;
  const commitUrl = `${getBaseUrl(config)}:commit`;

  for (const chunk of chunkBatchOps(operations, MAX_BATCH_WRITES)) {
    const writes = chunk.map(op => {
      const fullName = getDocFullName(config, op.path);
      if (op.type === 'delete') {
        return { delete: fullName };
      }
      if (op.type === 'patch') {
        const fieldPaths = Object.keys(op.data).filter(k => op.data[k] !== undefined);
        return {
          update: { name: fullName, fields: encodeFields(op.data) },
          updateMask: { fieldPaths },
        };
      }
      return {
        update: { name: fullName, fields: encodeFields(op.data) },
      };
    });

    const res = await firestoreFetch(config, commitUrl, {
      method: 'POST',
      body: JSON.stringify({ writes }),
    });
    if (!res.ok) {
      throw new Error(`Firestore COMMIT failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }
  }
}

export function generateDocId(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < bytes.length; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}
