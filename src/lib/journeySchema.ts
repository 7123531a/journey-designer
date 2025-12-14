import { z } from "zod";

const position = z.object({ x: z.number(), y: z.number() });

const entryData = z.object({ segmentId: z.string().min(1) });
const conditionData = z.object({ expression: z.string().min(1) });
const waitData = z.object({ durationMs: z.number().positive() });

const emailConfig = z.object({
  to: z.string().min(1),
  subject: z.string().min(1),
  template: z.string().min(1),
  variables: z.record(z.string()).optional(),
});

const webhookConfig = z.object({
  url: z.string().url(),
  method: z.enum(["POST", "PUT"]).default("POST"),
  headers: z.record(z.string()).optional(),
  body: z.string().min(1),
});

const actionData = z.discriminatedUnion("channel", [
  z.object({ channel: z.literal("email"), config: emailConfig }),
  z.object({ channel: z.literal("webhook"), config: webhookConfig }),
]);

const exitData = z.object({ reason: z.string().optional() });

const nodeBase = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  position,
});

const node = z.discriminatedUnion("type", [
  nodeBase.extend({ type: z.literal("entry"), data: entryData }),
  nodeBase.extend({ type: z.literal("condition"), data: conditionData }),
  nodeBase.extend({ type: z.literal("wait"), data: waitData }),
  nodeBase.extend({ type: z.literal("action"), data: actionData }),
  nodeBase.extend({ type: z.literal("exit"), data: exitData }),
]);

const edge = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  label: z.string().optional(),
});

export const journeySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.number().int().nonnegative(),
  status: z.enum(["draft", "published"]),
  nodes: z.array(node),
  edges: z.array(edge),
  metadata: z.record(z.any()).optional(),
});

export type Journey = z.infer<typeof journeySchema>;
export type JourneyNode = Journey["nodes"][number];
export type JourneyEdge = Journey["edges"][number];

