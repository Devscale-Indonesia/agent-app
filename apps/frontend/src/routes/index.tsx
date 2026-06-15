import { createFileRoute } from "@tanstack/react-router";

import { ChatScreen } from "../components/chat-screen";
import { listSessions } from "../lib/api";

export const Route = createFileRoute("/")({
	loader: async () => ({
		sessions: await listSessions(),
	}),
	component: NewChat,
});

function NewChat() {
	const { sessions } = Route.useLoaderData();

	return <ChatScreen sessions={sessions} />;
}
