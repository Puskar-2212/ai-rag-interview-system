import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

interface SchemaProperty {
  type?: string;
  $ref?: string;
  items?: { type?: string; $ref?: string };
  anyOf?: Array<{ type?: string }>;
}

interface OpenApiSpec {
  components: {
    schemas: Record<string, { properties: Record<string, SchemaProperty> }>;
  };
}

const spec = JSON.parse(
  readFileSync(resolve(process.cwd(), "../docs/openapi.json"), "utf8"),
) as OpenApiSpec;
const schemas = spec.components.schemas;

function getSchema(name: string): OpenApiSpec["components"]["schemas"][string] {
  const schema = schemas[name];
  if (!schema) throw new Error(`OpenAPI schema is missing: ${name}`);
  return schema;
}

function getProperty(schemaName: string, propertyName: string): SchemaProperty {
  const property = getSchema(schemaName).properties[propertyName];
  if (!property) throw new Error(`OpenAPI property is missing: ${schemaName}.${propertyName}`);
  return property;
}

describe("frontend OpenAPI contract", () => {
  it("defines the chat response fields used by the client", () => {
    expect(getProperty("ChatResponse", "session_id").type).toBe("string");
    expect(getProperty("ChatResponse", "answer").type).toBe("string");
    expect(getProperty("ChatResponse", "sources").items?.$ref).toBe("#/components/schemas/SourceResponse");
    expect(getProperty("ChatResponse", "booking").$ref).toBe("#/components/schemas/BookingStatus");
    expect(getProperty("SourceResponse", "chunk_index").type).toBe("integer");
    expect(getProperty("BookingStatus", "status").type).toBe("string");
  });

  it("defines document list and ingest fields used by the client", () => {
    expect(getProperty("DocumentListResponse", "items").items?.$ref).toBe("#/components/schemas/DocumentResponse");
    expect(getProperty("DocumentListResponse", "total").type).toBe("integer");
    expect(getProperty("DocumentResponse", "filename").type).toBe("string");
    expect(getProperty("DocumentResponse", "num_chunks").type).toBe("integer");
    expect(getProperty("IngestResponse", "document_id").type).toBe("string");
    expect(getProperty("IngestResponse", "chunking_strategy").type).toBe("string");
  });

  it("defines booking list fields used by the client", () => {
    expect(getProperty("BookingListResponse", "items").items?.$ref).toBe("#/components/schemas/BookingResponse");
    expect(getProperty("BookingResponse", "email").type).toBe("string");
    expect(getProperty("BookingResponse", "interview_date").type).toBe("string");
    expect(getProperty("BookingResponse", "interview_time").type).toBe("string");
  });
});
