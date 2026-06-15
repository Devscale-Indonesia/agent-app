import type { UIEvent } from "react";
import { useCallback, useEffect, useRef } from "react";

export function useStickyScroll() {
	const scrollRef = useRef<HTMLDivElement | null>(null);
	const endRef = useRef<HTMLDivElement | null>(null);
	const shouldAutoScrollRef = useRef(true);

	const stickToBottom = useCallback(() => {
		shouldAutoScrollRef.current = true;
	}, []);

	const handleScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
		const element = event.currentTarget;
		const distanceFromBottom =
			element.scrollHeight - element.scrollTop - element.clientHeight;

		shouldAutoScrollRef.current = distanceFromBottom < 120;
	}, []);

	useEffect(() => {
		if (!shouldAutoScrollRef.current) {
			return;
		}

		const frame = window.requestAnimationFrame(() => {
			endRef.current?.scrollIntoView({ block: "end" });
		});

		return () => window.cancelAnimationFrame(frame);
	});

	return {
		endRef,
		handleScroll,
		scrollRef,
		stickToBottom,
	};
}
