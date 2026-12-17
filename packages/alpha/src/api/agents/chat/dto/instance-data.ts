/**
 * CDM base views used when interpreting instance data in agent responses.
 * Values match CDF / Core Data Model view external IDs.
 */
export const CDM_BASE_VIEW = {
  COGNITE_TIME_SERIES: 'CogniteTimeSeries',
  COGNITE_ASSET: 'CogniteAsset',
  COGNITE_FILE: 'CogniteFile',
  COGNITE_ACTIVITY: 'CogniteActivity',
  COGNITE_EQUIPMENT: 'CogniteEquipment',
  COGNITE_MAINTENANCE_ORDER: 'CogniteMaintenanceOrder',
  COGNITE_NOTIFICATION: 'CogniteNotification',
  COGNITE_OPERATION: 'CogniteOperation',
} as const;

export type CdmBaseView = (typeof CDM_BASE_VIEW)[keyof typeof CDM_BASE_VIEW];

export type ViewReferenceDTO = {
  space: string;
  externalId: string;
  version: string;
};

export type InstanceIdDTO = {
  space: string;
  externalId: string;
};

export type BaseInstanceDataDTO = {
  view: ViewReferenceDTO;
  instanceId: InstanceIdDTO;
  properties: Record<string, unknown>;
  cdmBaseView?: CdmBaseView;
};

export type InstanceDataDTO = BaseInstanceDataDTO & {
  type: 'instance';
};

export type TimeseriesInstanceDataDTO = BaseInstanceDataDTO & {
  type: 'timeseries';
  /** ISO 8601 */
  startTime?: string;
  /** ISO 8601 */
  endTime?: string;
};

export type PageReferenceDTO = {
  type: 'page';
  page: number;
};

export type FileInstanceDataDTO = BaseInstanceDataDTO & {
  type: 'file';
  references?: PageReferenceDTO[];
};

export type ImageDataDTO = {
  type: 'image-base64';
  title: string;
  description: string;
  /** Base64-encoded image */
  data: string;
};

export type CSVDataDTO = {
  type: 'csv';
  title: string;
  description: string;
  /** Comma-separated values */
  data: string;
};

export type CodeDataDTO = {
  type: 'code';
  language: 'Python';
  /** Code block */
  code: string;
};

export type SandboxFileDataDTO = {
  type: 'sandbox-file';
  fileUri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
};

/**
 * Opaque data a client tool returns alongside its result.
 * The agent never reads `payload`; it is attached to the agent message's `data` in the order the tools ran, with no link back to the tool call.
 */
export type ClientDataDTO = {
  type: 'client';
  payload: unknown;
};

/**
 * Structured data attached to agent messages (instances, files, images, etc.).
 */
export type DataDTO =
  | InstanceDataDTO
  | TimeseriesInstanceDataDTO
  | FileInstanceDataDTO
  | ImageDataDTO
  | CSVDataDTO
  | CodeDataDTO
  | SandboxFileDataDTO
  | ClientDataDTO;
