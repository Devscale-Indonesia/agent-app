import { useChat } from "@ai-sdk/react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";

import { API_BASE_URL, createSession, type SessionDetail } from "../lib/api";
import { textFromMessage, toUiMessages } from "../lib/chat";

type UseChatStreamOptions = {
	chat?: SessionDetail;
	initialPrompt?: string;
	onConversationChange?: () => void;
	sessionId?: string;
};

export function useChatStream({
	chat,
	initialPrompt,
	onConversationChange,
	sessionId,
}: UseChatStreamOptions) {
	const navigate = useNavigate();
	const router = useRouter();
	const [input, setInput] = useState("");
	const [agentTurnLabel, setAgentTurnLabel] = useState("Thinking");
	const sentInitialPrompt = useRef<string | null>(null);
	const initialMessages = useMemo(
		() => (chat ? toUiMessages(chat) : []),
		[chat],
	);

	const { sendMessage, messages, setMessages, status } = useChat({
		id: sessionId,
		messages: initialMessages,
		transport: new DefaultChatTransport({
			api: `${API_BASE_URL}/chat`,
			prepareSendMessagesRequest({ body, messages }) {
				const requestBody = body as { session_id?: string } | undefined;
				const latestMessage = messages.at(-1);

				return {
					body: {
						session_id: requestBody?.session_id,
						message: latestMessage ? textFromMessage(latestMessage) : "",
					},
				};
			},
		}),
		onData(dataPart) {
			if (dataPart.type !== "data-agent-turn") {
				return;
			}

			const data = dataPart.data;
			if (!data || typeof data !== "object" || !("label" in data)) {
				return;
			}

			if (data.label === "Done") {
				setAgentTurnLabel("Thinking");
				return;
			}

			setAgentTurnLabel(String(data.label));
		},
		onFinish() {
			setAgentTurnLabel("Thinking");
			void router.invalidate();
		},
	});

	const isAgentWorking = status === "submitted" || status === "streaming";

	useEffect(() => {
		setMessages(initialMessages);
		onConversationChange?.();
	}, [initialMessages, onConversationChange, setMessages]);

	useEffect(() => {
		if (!sessionId || !initialPrompt) {
			return;
		}

		const promptKey = `${sessionId}:${initialPrompt}`;
		if (sentInitialPrompt.current === promptKey) {
			return;
		}

		sentInitialPrompt.current = promptKey;
		setInput("");
		onConversationChange?.();
		void sendMessage(
			{ text: initialPrompt },
			{ body: { session_id: sessionId } },
		).then(() =>
			navigate({
				to: "/$id",
				params: { id: sessionId },
				search: { prompt: undefined },
				replace: true,
			}),
		);
	}, [initialPrompt, navigate, onConversationChange, sendMessage, sessionId]);

	async function sendCurrentMessage() {
		const message = input.trim();
		if (!message || status === "submitted" || status === "streaming") {
			return;
		}

		if (!sessionId) {
			const nextSessionId = (await createSession()).session_id;
			setInput("");
			onConversationChange?.();
			await navigate({
				to: "/$id",
				params: { id: nextSessionId },
				search: { prompt: message },
			});
			return;
		}

		setInput("");
		onConversationChange?.();
		await sendMessage({ text: message }, { body: { session_id: sessionId } });
	}

	return {
		agentTurnLabel,
		input,
		isAgentWorking,
		messages,
		sendCurrentMessage,
		setInput,
		status,
	};
}
