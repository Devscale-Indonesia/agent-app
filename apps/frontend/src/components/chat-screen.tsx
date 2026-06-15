import type { UIMessage } from "ai";
import { Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { useChatStream } from "../hooks/use-chat-stream";
import { useSessionActions } from "../hooks/use-session-actions";
import { useStickyScroll } from "../hooks/use-sticky-scroll";
import type { SessionDetail, SessionSummary } from "../lib/api";

type ChatScreenProps = {
	sessionId?: string;
	sessions: SessionSummary[];
	chat?: SessionDetail;
	initialPrompt?: string;
};

export function ChatScreen({
	sessionId,
	sessions,
	chat,
	initialPrompt,
}: ChatScreenProps) {
	const { endRef, handleScroll, scrollRef, stickToBottom } = useStickyScroll();
	const { removeSession, selectSession, startNewChat } = useSessionActions({
		currentSessionId: sessionId,
		onNavigate: stickToBottom,
	});
	const {
		agentTurnLabel,
		input,
		isAgentWorking,
		messages,
		sendCurrentMessage,
		setInput,
		status,
	} = useChatStream({
		chat,
		initialPrompt,
		onConversationChange: stickToBottom,
		sessionId,
	});

	return (
		<main className="h-screen overflow-hidden bg-zinc-900 text-zinc-100">
			<div className="grid h-full min-h-0 grid-cols-[260px_1fr]">
				<aside className="flex h-full min-h-0 flex-col border-zinc-700/70 border-r bg-zinc-900 p-3">
					<div className="mb-3 flex items-center justify-between gap-3">
						<h1 className="px-2 font-medium text-[13px] text-zinc-300">
							Agent App
						</h1>
						<button
							type="button"
							onClick={() => void startNewChat()}
							className="rounded-md bg-white px-2.5 py-1.5 font-medium text-[13px] text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.98]"
						>
							New chat
						</button>
					</div>
					<nav className="min-h-0 flex-1 space-y-1 overflow-y-auto">
						{sessions.map((session) => {
							const isActive = session.session_id === sessionId;

							return (
								<div
									key={session.session_id}
									className={`group/session flex items-center gap-1 rounded-lg pr-1 transition ${
										isActive
											? "bg-zinc-800 text-zinc-50"
											: "text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100"
									}`}
								>
									<button
										type="button"
										onClick={() => void selectSession(session.session_id)}
										className="min-w-0 flex-1 px-3 py-2 text-left text-[13px]"
									>
										<div className="truncate font-medium">
											{session.session_id}
										</div>
										<div className="mt-0.5 text-zinc-600 text-xs">
											{session.message_count} messages
										</div>
									</button>
									<button
										type="button"
										aria-label="Delete session"
										onClick={() => void removeSession(session.session_id)}
										className="grid size-7 shrink-0 place-items-center rounded-md text-zinc-500 opacity-0 transition hover:bg-zinc-800 hover:text-zinc-100 group-hover/session:opacity-100 focus:opacity-100"
									>
										<Trash2 className="size-4" />
									</button>
								</div>
							);
						})}
					</nav>
				</aside>

				<section className="flex h-full min-h-0 flex-col bg-zinc-900">
					<div
						ref={scrollRef}
						onScroll={handleScroll}
						className="min-h-0 flex-1 overflow-y-auto px-6 py-10"
					>
						<div className="mx-auto flex w-full max-w-3xl flex-col gap-7 pb-2">
							{messages.length === 0 ? (
								<div className="flex min-h-[52vh] items-center justify-center text-center">
									<div>
										<div className="mb-3 font-medium text-xl text-zinc-100">
											What are we building today?
										</div>
										<p className="mx-auto max-w-md text-[13px] text-zinc-500 leading-6">
											Start a message or choose a previous session from the
											sidebar.
										</p>
									</div>
								</div>
							) : (
								messages.map((message) => (
									<article
										key={message.id}
										className={`flex ${
											message.role === "user" ? "justify-end" : "justify-start"
										}`}
									>
										<div
											className={`max-w-[78%] text-[13px] leading-6 ${
												message.role === "user"
													? "rounded-3xl bg-zinc-800 px-5 py-3 text-zinc-100"
													: "text-zinc-100"
											}`}
										>
											<MessageContent message={message} />
										</div>
									</article>
								))
							)}
							{isAgentWorking ? <AgentWorking label={agentTurnLabel} /> : null}
							<div ref={endRef} />
						</div>
					</div>

					<form
						onSubmit={(event) => {
							event.preventDefault();
							void sendCurrentMessage();
						}}
						className="shrink-0 px-6 pb-6"
					>
						<div className="mx-auto flex w-full max-w-3xl items-center gap-3 rounded-3xl border border-zinc-700 bg-zinc-800 p-2 shadow-2xl shadow-zinc-950/30">
							<input
								value={input}
								onChange={(event) => setInput(event.target.value)}
								placeholder="Message Agent App"
								className="min-h-11 flex-1 bg-transparent px-4 text-[13px] text-zinc-100 outline-none placeholder:text-zinc-500"
							/>
							<button
								type="submit"
								aria-label="Send message"
								disabled={status === "submitted" || status === "streaming"}
								className="grid size-9 place-items-center rounded-full bg-zinc-100 font-semibold text-zinc-950 transition hover:bg-zinc-200 active:scale-95 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-500"
							>
								↑
							</button>
						</div>
					</form>
				</section>
			</div>
		</main>
	);
}

function MessageContent({ message }: { message: UIMessage }) {
	return (
		<div className="space-y-3">
			{message.parts.map((part) => {
				if (part.type === "text") {
					return (
						<Markdown key={`${message.id}-text-${part.text.slice(0, 32)}`}>
							{part.text}
						</Markdown>
					);
				}

				if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
					const toolKey =
						"toolCallId" in part && typeof part.toolCallId === "string"
							? part.toolCallId
							: `${message.id}-tool-${part.type}`;

					return <ToolCall key={toolKey} part={part} />;
				}

				return null;
			})}
		</div>
	);
}

function AgentWorking({ label }: { label: string }) {
	return (
		<article className="flex justify-start">
			<div className="flex items-center gap-2 text-[13px] text-zinc-500">
				<span className="size-4 animate-spin rounded-full border border-zinc-700 border-t-zinc-300" />
				<span>{label}</span>
			</div>
		</article>
	);
}

function ToolCall({ part }: { part: Record<string, unknown> }) {
	const toolName =
		typeof part.toolName === "string"
			? part.toolName
			: typeof part.type === "string"
				? part.type.replace(/^tool-/, "")
				: "tool";
	const state = typeof part.state === "string" ? part.state : "running";
	const input = "input" in part ? part.input : undefined;
	const output = "output" in part ? part.output : undefined;
	const errorText =
		typeof part.errorText === "string" ? part.errorText : undefined;
	const summary = summarizeToolInput(input);

	return (
		<details className="group rounded-xl border border-zinc-800 bg-zinc-950/60 text-xs leading-5">
			<summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-zinc-300 marker:hidden">
				<span className="min-w-0 flex-1 truncate">
					<span className="font-medium text-zinc-200">{toolName}</span>
					{summary ? <span className="text-zinc-500"> · {summary}</span> : null}
				</span>
				<span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-zinc-500">
					{state.replaceAll("-", " ")}
				</span>
			</summary>
			<div className="border-zinc-800 border-t px-3 py-3">
				{output !== undefined ? (
					<pre className="max-h-64 overflow-auto rounded bg-zinc-900 p-2 text-zinc-300">
						{formatToolValue(output)}
					</pre>
				) : (
					<div className="text-zinc-500">Waiting for tool result...</div>
				)}
				{errorText ? (
					<div className="mt-2 text-zinc-400">{errorText}</div>
				) : null}
			</div>
		</details>
	);
}

function summarizeToolInput(input: unknown): string {
	if (!input || typeof input !== "object" || Array.isArray(input)) {
		return truncateToolText(formatToolValue(input));
	}

	const values = input as Record<string, unknown>;
	const fields = [
		summarizeField("query", values.query),
		summarizeField("url", values.url),
		summarizeUrls(values.urls),
		summarizeField("instructions", values.instructions),
		summarizeField("limit", values.limit),
	].filter(Boolean);

	return fields.slice(0, 2).join(" · ");
}

function summarizeField(label: string, value: unknown): string {
	if (value === undefined || value === null || value === "") {
		return "";
	}

	return `${label}: ${truncateToolText(String(value))}`;
}

function summarizeUrls(value: unknown): string {
	if (!Array.isArray(value) || value.length === 0) {
		return "";
	}

	const first = truncateToolText(String(value[0]));
	return value.length === 1
		? `url: ${first}`
		: `urls: ${first} +${value.length - 1}`;
}

function truncateToolText(value: string): string {
	return value.length > 90 ? `${value.slice(0, 87)}...` : value;
}

function formatToolValue(value: unknown): string {
	if (typeof value === "string") {
		return value;
	}

	if (value === undefined) {
		return "";
	}

	return JSON.stringify(value, null, 2);
}

function Markdown({ children }: { children: string }) {
	return (
		<div className="prose prose-invert prose-sm prose-zinc max-w-none text-zinc-100 prose-a:text-zinc-100 prose-code:text-zinc-200 prose-pre:bg-zinc-950">
			<ReactMarkdown
				remarkPlugins={[remarkGfm, remarkMath]}
				rehypePlugins={[rehypeKatex]}
				components={{
					p: ({ children }) => <p className="mb-4 last:mb-0">{children}</p>,
					ul: ({ children }) => (
						<ul className="mb-4 list-disc space-y-1 pl-5 last:mb-0">
							{children}
						</ul>
					),
					ol: ({ children }) => (
						<ol className="mb-4 list-decimal space-y-1 pl-5 last:mb-0">
							{children}
						</ol>
					),
					li: ({ children }) => <li className="pl-1">{children}</li>,
					a: ({ children, href }) => (
						<a
							href={href}
							className="underline decoration-zinc-500 underline-offset-4 hover:text-zinc-300"
							target="_blank"
							rel="noreferrer"
						>
							{children}
						</a>
					),
					code: ({ children }) => (
						<code className="rounded bg-zinc-950 px-1.5 py-0.5 text-zinc-200 text-xs">
							{children}
						</code>
					),
					pre: ({ children }) => (
						<pre className="mb-4 overflow-x-auto rounded-lg bg-zinc-950 p-4 text-zinc-200 text-xs leading-6 last:mb-0">
							{children}
						</pre>
					),
					blockquote: ({ children }) => (
						<blockquote className="mb-4 border-zinc-700 border-l-2 pl-4 text-zinc-400 last:mb-0">
							{children}
						</blockquote>
					),
					table: ({ children }) => (
						<div className="mb-4 overflow-x-auto last:mb-0">
							<table className="min-w-full border-collapse text-left text-sm">
								{children}
							</table>
						</div>
					),
					thead: ({ children }) => (
						<thead className="border-zinc-700 border-b text-zinc-300">
							{children}
						</thead>
					),
					tbody: ({ children }) => (
						<tbody className="divide-y divide-zinc-800">{children}</tbody>
					),
					th: ({ children }) => (
						<th className="px-3 py-2 font-medium text-zinc-200">{children}</th>
					),
					td: ({ children }) => (
						<td className="px-3 py-2 align-top text-zinc-300">{children}</td>
					),
					hr: () => null,
				}}
			>
				{normalizeMathDelimiters(children)}
			</ReactMarkdown>
		</div>
	);
}

function normalizeMathDelimiters(value: string): string {
	return value
		.replace(/\\\[((?:.|\n)*?)\\\]/g, (_match, expression: string) =>
			blockMath(expression),
		)
		.replace(/\\\((.*?)\\\)/g, (_match, expression: string) =>
			inlineMath(expression),
		)
		.replace(
			/^\s*\[\s*([^\]\n]*(?:\\[a-zA-Z]+|\^|_|=|sqrt|frac|softmax)[^\]\n]*)\s*\]\s*$/gm,
			(_match, expression: string) => blockMath(expression),
		);
}

function blockMath(expression: string): string {
	return `\n$$\n${expression.trim()}\n$$\n`;
}

function inlineMath(expression: string): string {
	return `$${expression.trim()}$`;
}
