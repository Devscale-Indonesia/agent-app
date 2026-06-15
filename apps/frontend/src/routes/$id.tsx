import { createFileRoute } from "@tanstack/react-router";

import { ChatScreen } from "../components/chat-screen";
import { getChat, listSessions } from "../lib/api";

export const Route = createFileRoute("/$id")({
	validateSearch: (search) => ({
		prompt: typeof search.prompt === "string" ? search.prompt : undefined,
	}),
	loader: async ({ params }) => ({
		chat: await getChat(params.id),
		sessions: await listSessions(),
	}),
	component: Chat,
});

function Chat() {
	const { id } = Route.useParams();
	const { chat, sessions } = Route.useLoaderData();
	const { prompt } = Route.useSearch();

	return (
		<ChatScreen
			sessionId={id}
			sessions={sessions}
			chat={chat}
			initialPrompt={prompt}
		/>
	);
}
