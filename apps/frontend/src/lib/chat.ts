import type { UIMessage } from "ai";

import type { SessionDetail } from "./api";

type ReplayToolPart = {
	type: "dynamic-tool";
	toolCallId: string;
	toolName: string;
	state: "input-available" | "output-available";
	input: unknown;
	output?: unknown;
};

export function toUiMessages(session: SessionDetail): UIMessage[] {
	const messages: UIMessage[] = [];
	let assistantMessage: UIMessage | null = null;
	const toolParts = new Map<string, ReplayToolPart>();

	for (const [index, row] of session.messages.entries()) {
		const item = row.item;

		if (row.role === "user") {
			assistantMessage = null;
			messages.push({
				id: `${session.session_id}-user-${index}`,
				role: "user",
				parts: [{ type: "text", text: row.content ?? "" }],
			});
			continue;
		}

		if (item.type === "function_call") {
			assistantMessage = getAssistantMessage(messages, session.session_id);
			const toolCallId = stringValue(item.call_id, `tool-${index}`);
			const toolPart: ReplayToolPart = {
				type: "dynamic-tool",
				toolCallId,
				toolName: stringValue(item.name, "tool"),
				state: "input-available",
				input: parseToolArguments(item.arguments),
			};

			toolParts.set(toolCallId, toolPart);
			assistantMessage.parts.push(toolPart as UIMessage["parts"][number]);
			continue;
		}

		if (item.type === "function_call_output") {
			assistantMessage = getAssistantMessage(messages, session.session_id);
			const toolCallId = stringValue(item.call_id, `tool-${index}`);
			const output = normalizeToolOutput(item.output);
			const toolPart = toolParts.get(toolCallId);

			if (toolPart) {
				toolPart.state = "output-available";
				toolPart.output = output;
			} else {
				const fallbackToolPart: ReplayToolPart = {
					type: "dynamic-tool",
					toolCallId,
					toolName: "tool",
					state: "output-available",
					input: {},
					output,
				};

				toolParts.set(toolCallId, fallbackToolPart);
				assistantMessage.parts.push(
					fallbackToolPart as UIMessage["parts"][number],
				);
			}
			continue;
		}

		if (row.role === "assistant") {
			assistantMessage = getAssistantMessage(messages, session.session_id);
			const text = row.content ?? contentFromAssistantItem(item);
			if (text) {
				assistantMessage.parts.push({ type: "text", text });
			}
		}
	}

	return messages;
}

export function textFromMessage(message: UIMessage): string {
	return message.parts
		.filter((part) => part.type === "text")
		.map((part) => part.text)
		.join("");
}

function getAssistantMessage(
	messages: UIMessage[],
	sessionId: string,
): UIMessage {
	const latest = messages.at(-1);
	if (latest?.role === "assistant") {
		return latest;
	}

	const message: UIMessage = {
		id: `${sessionId}-assistant-${messages.length}`,
		role: "assistant",
		parts: [],
	};
	messages.push(message);

	return message;
}

function stringValue(value: unknown, fallback: string): string {
	return typeof value === "string" ? value : fallback;
}

function parseToolArguments(value: unknown): unknown {
	if (typeof value !== "string") {
		return value ?? {};
	}

	try {
		return JSON.parse(value);
	} catch {
		return { arguments: value };
	}
}

function normalizeToolOutput(value: unknown): unknown {
	if (typeof value !== "string") {
		return value;
	}

	try {
		return JSON.parse(value);
	} catch {
		return value;
	}
}

function contentFromAssistantItem(item: Record<string, unknown>): string {
	const content = item.content;
	if (!Array.isArray(content)) {
		return "";
	}

	return content
		.map((part) => {
			if (
				part &&
				typeof part === "object" &&
				"text" in part &&
				typeof part.text === "string"
			) {
				return part.text;
			}

			return "";
		})
		.join("");
}
