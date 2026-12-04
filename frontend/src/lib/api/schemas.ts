import { z } from "zod";

export const ChunkingStrategySchema = z.enum(["fixed", "sentence"]);

export const IngestResponseSchema = z.object({
  document_id: z.uuid(),
  filename: z.string(),
  chunking_strategy: ChunkingStrategySchema,
  num_chunks: z.number().int(),
  num_characters: z.number().int(),
});

export const DocumentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  content_type: z.string(),
  file_size_bytes: z.number().int(),
  chunking_strategy: z.string(),
  num_chunks: z.number().int(),
  num_characters: z.number().int(),
  embedding_model: z.string(),
  created_at: z.iso.datetime({ offset: true }),
});

export const DocumentListSchema = z.object({
  items: z.array(DocumentSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});

export const SourceSchema = z.object({
  document_id: z.string(),
  filename: z.string(),
  chunk_index: z.number().int(),
  score: z.number(),
});

export const BookingStatusSchema = z.object({
  status: z.enum(["none", "collecting", "confirmed"]),
  missing_fields: z.array(z.string()),
  booking_id: z.string().nullable(),
});

export const ChatResponseSchema = z.object({
  session_id: z.string(),
  answer: z.string(),
  sources: z.array(SourceSchema),
  booking: BookingStatusSchema,
});

export const BookingSchema = z.object({
  id: z.uuid(),
  session_id: z.string(),
  name: z.string(),
  email: z.string(),
  interview_date: z.string(),
  interview_time: z.string(),
  created_at: z.iso.datetime({ offset: true }),
});

export const BookingListSchema = z.object({
  items: z.array(BookingSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});

export const HealthSchema = z.object({
  status: z.enum(["healthy", "degraded"]),
  dependencies: z.record(z.string(), z.string()),
});

export type ChunkingStrategy = z.infer<typeof ChunkingStrategySchema>;
export type IngestResponse = z.infer<typeof IngestResponseSchema>;
export type Document = z.infer<typeof DocumentSchema>;
export type DocumentList = z.infer<typeof DocumentListSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type BookingStatus = z.infer<typeof BookingStatusSchema>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
export type Booking = z.infer<typeof BookingSchema>;
export type BookingList = z.infer<typeof BookingListSchema>;
export type Health = z.infer<typeof HealthSchema>;
