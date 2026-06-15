export const API_BASE_URL = (
	import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export type SessionSummary = {
	session_id: string;
	created_at: string;
	updated_at: string;
	message_count: number;
};

export type SessionDetail = {
	session_id: string;
	messages: Array<{
		role: string | null;
		content: string | null;
		item: Record<string, unknown>;
	}>;
};

export async function listSessions(): Promise<SessionSummary[]> {
	const response = await fetch(`${API_BASE_URL}/api/sessions`);
	if (!response.ok) {
		throw new Error("Failed to load sessions");
	}

	return (await response.json()) as SessionSummary[];
}

export async function createSession(): Promise<SessionSummary> {
	const response = await fetch(`${API_BASE_URL}/api/sessions`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({}),
	});

	if (!response.ok) {
		throw new Error("Failed to create session");
	}

	return (await response.json()) as SessionSummary;
}

export async function deleteSession(sessionId: string): Promise<void> {
	const response = await fetch(
		`${API_BASE_URL}/api/sessions/${encodeURIComponent(sessionId)}`,
		{ method: "DELETE" },
	);

	if (!response.ok) {
		throw new Error("Failed to delete session");
	}
}

export async function getChat(sessionId: string): Promise<SessionDetail> {
	const response = await fetch(
		`${API_BASE_URL}/chat?session_id=${encodeURIComponent(sessionId)}`,
	);
	if (!response.ok) {
		throw new Error("Failed to load chat");
	}

	return (await response.json()) as SessionDetail;
}
