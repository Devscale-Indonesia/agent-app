import { useNavigate, useRouter } from "@tanstack/react-router";

import { deleteSession } from "../lib/api";

type UseSessionActionsOptions = {
	currentSessionId?: string;
	onNavigate?: () => void;
};

export function useSessionActions({
	currentSessionId,
	onNavigate,
}: UseSessionActionsOptions) {
	const navigate = useNavigate();
	const router = useRouter();

	async function selectSession(sessionId: string) {
		onNavigate?.();
		await navigate({
			to: "/$id",
			params: { id: sessionId },
			search: { prompt: undefined },
		});
	}

	async function startNewChat() {
		onNavigate?.();
		await navigate({ to: "/" });
	}

	async function removeSession(sessionId: string) {
		await deleteSession(sessionId);
		if (sessionId === currentSessionId) {
			onNavigate?.();
			await navigate({ to: "/" });
		}
		await router.invalidate();
	}

	return {
		removeSession,
		selectSession,
		startNewChat,
	};
}
