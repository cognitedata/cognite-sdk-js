import type { InstanceIdDTO } from './instance-data';

export type QueryKnowledgeGraphToolResult = {
  query_generation_response?: {
    dataModelView?: {
      externalId: string;
      space: string;
      version: string;
      view: string;
    };
    filter?: unknown;
    limit?: number;
    operation?: string;
    properties?: string[];
    search?: string;
    sort?: string[];
  };
  query_execution_response?: unknown[];
  aggregate_query_response?: {
    count: {
      externalId: number;
    };
  }[];
};

export type AskDocumentToolReference = {
  fileId: string;
  instanceId: InstanceIdDTO;
  fileName: string;
  locations: Array<{
    pageNumber: number;
  }>;
};

export type AskDocumentToolResult = {
  content: {
    references: AskDocumentToolReference[];
    text: string;
  }[];
};

export type DocumentSummarizationToolResult = {
  document_summary_response: {
    document_error: string;
    response: string;
    instance_id: InstanceIdDTO;
  }[];
};

export type ExamineDataSemanticallyToolResult = {
  summary: string;
  relevant_instances: unknown[];
};

export type ToolCallDetailDTO = {
  id: string;
  toolType: string;
  name: string;
  input: Record<string, unknown>;
  result: {
    error?: string | null;
    result?:
      | QueryKnowledgeGraphToolResult
      | DocumentSummarizationToolResult
      | AskDocumentToolResult
      | unknown;
  };
};
